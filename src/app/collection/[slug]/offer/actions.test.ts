import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'

import { sendOffer } from '@/app/collection/[slug]/offer/actions'
import { nothingSent } from '@/lib/offer'
import type { OfferEmail } from '@/lib/offerEmail'
import type { Piece } from '@/lib/piece'

const { checkRateLimit, getPiece, notFound, redirect, sendEmail } = vi.hoisted(
  () => ({
    // Stands in for Vercel's rate limit, which lets the visitor through unless
    // a test says otherwise.
    checkRateLimit: vi.fn(async (_rateLimitId: string, _options?: object) => ({
      rateLimited: false,
    })),
    getPiece: vi.fn(),
    sendEmail: vi.fn(async () => {}),
    // Next's notFound() and redirect() throw to stop the action.
    notFound: vi.fn(() => {
      throw new Error('notFound')
    }),
    redirect: vi.fn(() => {
      throw new Error('redirect')
    }),
  }),
)
vi.mock('@vercel/firewall', () => ({ checkRateLimit }))
vi.mock('@/lib/pieces', () => ({ getPiece }))
vi.mock('next/navigation', () => ({ notFound, redirect }))
vi.mock('@/lib/sendEmail', () => ({ sendEmail }))

const teaCaddy: Piece = {
  slug: 'georgian-tea-caddy',
  title: 'Georgian silver tea caddy',
  summary: 'An oval silver tea caddy with a domed lid.',
  made: 'c. 1780',
  images: [
    {
      src: { src: '/hero.jpg', width: 100, height: 100 },
      alt: 'Oval silver tea caddy with a domed lid, on a linen backdrop',
    },
  ],
  openToOffers: true,
  featured: false,
  addedOn: '2026-11-10',
  sources: [],
  Body: () => null,
}

function formData(fields: Record<string, string>) {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.append(name, value)
  return data
}

// An offer that checks out.
function filledIn() {
  return formData({
    name: 'Ada',
    email: 'ada@example.com',
    message: 'Is it still for sale?',
  })
}

// The checks themselves are tested with checkOffer. These test what the form
// gets back from the server.
describe('sendOffer', () => {
  // Whichever slug is asked for, a piece open to offers with that slug.
  beforeEach(() => {
    getPiece.mockImplementation(async (slug: string) => ({
      ...teaCaddy,
      slug,
    }))
  })

  describe('when the offer checks out', () => {
    it("goes to the piece's confirmation page", async () => {
      const sending = sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData({
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Is the caddy still for sale?',
        }),
      )

      await expect(sending).rejects.toThrow('redirect')
      expect(redirect).toHaveBeenCalledWith(
        '/collection/georgian-tea-caddy/offer/sent',
      )
    })

    // A second piece, so the way to the confirmation page can't be written
    // for the tea caddy alone.
    it('goes to the confirmation page of whichever piece it was given', async () => {
      const sending = sendOffer(
        'pocket-watch',
        nothingSent,
        formData({
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Does the watch still keep time?',
        }),
      )

      await expect(sending).rejects.toThrow('redirect')
      expect(redirect).toHaveBeenCalledWith(
        '/collection/pocket-watch/offer/sent',
      )
    })
  })

  describe('when the offer checks out', () => {
    // Sent first, so the visitor only reaches the confirmation page once the
    // offer is on its way. The email uses the checked offer, spaces trimmed.
    it('emails the offer, naming the piece, before going to the confirmation page', async () => {
      const sending = sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData({
          name: ' Ada ',
          email: 'ada@example.com',
          message: 'Is the caddy still for sale?',
        }),
      )

      await expect(sending).rejects.toThrow('redirect')
      expect(sendEmail).toHaveBeenCalledOnce()
      const [email] = sendEmail.mock.calls[0] as unknown as [OfferEmail]
      expect(email.subject).toBe('Offer or question: Georgian silver tea caddy')
      expect(email.replyTo).toBe('ada@example.com')
      expect(email.text).toContain('From: Ada <ada@example.com>')
      expect(email.text).toContain('Is the caddy still for sale?')
      expect(sendEmail.mock.invocationCallOrder[0]).toBeLessThan(
        redirect.mock.invocationCallOrder[0],
      )
    })

    // A second piece, so the email can't name the tea caddy whatever was
    // looked up.
    it('names whichever piece was looked up', async () => {
      getPiece.mockResolvedValue({
        ...teaCaddy,
        slug: 'pocket-watch',
        title: 'Silver pocket watch',
      })

      const sending = sendOffer('pocket-watch', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('redirect')
      expect(sendEmail).toHaveBeenCalledOnce()
      const [email] = sendEmail.mock.calls[0] as unknown as [OfferEmail]
      expect(email.subject).toBe('Offer or question: Silver pocket watch')
    })
  })

  // So the visitor knows to try again, with nothing lost. The error goes to
  // the server's log, where Vercel keeps it, to find out what went wrong.
  describe("when the offer can't be sent", () => {
    it('returns what the visitor typed with a message, and stays on the form', async () => {
      const failure = new Error(
        'Resend refused the email (500): Internal error',
      )
      sendEmail.mockRejectedValueOnce(failure)
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => log.mockRestore())

      const sending = sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData({
          name: ' Ada ',
          email: 'ada@example.com',
          message: 'Is the caddy still for sale?',
        }),
      )

      await expect(sending).resolves.toEqual({
        values: {
          name: ' Ada ',
          email: 'ada@example.com',
          message: 'Is the caddy still for sale?',
        },
        errors: {},
        notSent:
          "Sorry, your message couldn't be sent. Please try again in a few minutes.",
      })
      expect(redirect).not.toHaveBeenCalled()
      expect(log).toHaveBeenCalledWith(
        "The offer couldn't be emailed:",
        failure,
      )
    })
  })

  // Vercel's rate limit counts each offer that's checked against it, and says
  // when one visitor has sent too many in a short time.
  describe('when the visitor has sent too many offers', () => {
    it('emails no one, and returns what the visitor typed with a message', async () => {
      checkRateLimit.mockResolvedValueOnce({ rateLimited: true })
      const typed = {
        name: 'Ada',
        email: 'ada@example.com',
        message: 'Is it still for sale?',
      }

      const sending = sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData(typed),
      )

      await expect(sending).resolves.toEqual({
        values: typed,
        errors: {},
        notSent:
          "Sorry, you've sent several messages in a short time. Please try again in 10 minutes.",
      })
      expect(sendEmail).not.toHaveBeenCalled()
      // The rule in Vercel's dashboard is set up under this ID.
      expect(checkRateLimit.mock.calls[0]?.[0]).toBe('offers')
    })
  })

  // A problem with the rate limit mustn't stop genuine offers. Away from
  // Vercel, as in the smoke build, the check always fails.
  describe("when the rate limit can't be checked", () => {
    it('emails the offer anyway, and logs why', async () => {
      const failure = new Error('`headers` or `request` options are required')
      checkRateLimit.mockRejectedValueOnce(failure)
      const log = vi.spyOn(console, 'error').mockImplementation(() => {})
      onTestFinished(() => log.mockRestore())

      const sending = sendOffer('georgian-tea-caddy', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('redirect')
      expect(sendEmail).toHaveBeenCalledOnce()
      expect(log).toHaveBeenCalledWith(
        "The rate limit couldn't be checked:",
        failure,
      )
    })
  })

  // The check has no time limit of its own, so a slow one could hold the
  // offer up until Vercel ends the action. With a limit, the check fails when
  // time runs out, and the offer goes through as above.
  describe('when checking the rate limit', () => {
    it('gives up after 2 seconds', async () => {
      const sending = sendOffer('georgian-tea-caddy', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('redirect')
      expect(checkRateLimit).toHaveBeenCalledWith('offers', { timeout: 2_000 })
    })
  })

  // The slug comes from the offer page, but a visitor could change it. Only a
  // piece open to offers can have an offer sent about it.
  describe('when no piece has that slug', () => {
    it('shows the not-found page, sending nothing and going nowhere', async () => {
      getPiece.mockResolvedValue(undefined)

      const sending = sendOffer('no-such-piece', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('notFound')
      expect(getPiece).toHaveBeenCalledWith('no-such-piece')
      expect(redirect).not.toHaveBeenCalled()
      expect(sendEmail).not.toHaveBeenCalled()
    })
  })

  describe("when the piece isn't open to offers", () => {
    it('shows the not-found page, sending nothing and going nowhere', async () => {
      getPiece.mockResolvedValue({
        ...teaCaddy,
        slug: 'connie',
        openToOffers: false,
      })

      const sending = sendOffer('connie', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('notFound')
      expect(getPiece).toHaveBeenCalledWith('connie')
      expect(redirect).not.toHaveBeenCalled()
      expect(sendEmail).not.toHaveBeenCalled()
    })
  })

  // The trap field is hidden from people, so only a bot fills it in. The bot
  // goes where a sent offer would, so it can't tell it was caught.
  describe('with the trap field filled in', () => {
    it('goes to the confirmation page, emailing no one', async () => {
      const trapped = filledIn()
      trapped.append('leave_blank', 'https://spam.example.com')

      const sending = sendOffer('georgian-tea-caddy', nothingSent, trapped)

      await expect(sending).rejects.toThrow('redirect')
      expect(redirect).toHaveBeenCalledWith(
        '/collection/georgian-tea-caddy/offer/sent',
      )
      expect(sendEmail).not.toHaveBeenCalled()
    })

    // A bot's offers are never emailed, so they don't use up the limit of
    // the address they came from.
    it("doesn't count against the rate limit", async () => {
      const trapped = filledIn()
      trapped.append('leave_blank', 'https://spam.example.com')

      const sending = sendOffer('georgian-tea-caddy', nothingSent, trapped)

      await expect(sending).rejects.toThrow('redirect')
      expect(checkRateLimit).not.toHaveBeenCalled()
    })

    // A second piece, so the way to the confirmation page can't be written
    // for the tea caddy alone.
    it('goes to the confirmation page of whichever piece it was given', async () => {
      const trapped = filledIn()
      trapped.append('leave_blank', 'https://spam.example.com')

      const sending = sendOffer('pocket-watch', nothingSent, trapped)

      await expect(sending).rejects.toThrow('redirect')
      expect(redirect).toHaveBeenCalledWith(
        '/collection/pocket-watch/offer/sent',
      )
      expect(sendEmail).not.toHaveBeenCalled()
    })
  })

  // The form sends the trap field empty with every offer, so an empty one
  // mustn't count as caught.
  describe('with the trap field sent empty', () => {
    it('emails the offer', async () => {
      const offer = filledIn()
      offer.append('leave_blank', '')

      const sending = sendOffer('georgian-tea-caddy', nothingSent, offer)

      await expect(sending).rejects.toThrow('redirect')
      expect(sendEmail).toHaveBeenCalledOnce()
    })
  })

  describe('when something needs putting right', () => {
    // What the visitor typed goes back as it was, spaces and all, so the form
    // shows it unchanged.
    it('returns a message for each field, with what the visitor typed', async () => {
      const state = await sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData({ name: ' Ada ', email: 'ada@', message: '' }),
      )

      expect(state).toEqual({
        values: { name: ' Ada ', email: 'ada@', message: '' },
        errors: {
          email: 'Enter an email address like name@example.com',
          message: 'Write your message',
        },
      })
      expect(sendEmail).not.toHaveBeenCalled()
    })

    // Only offers that would be emailed count against the rate limit, so a
    // visitor putting a mistake right isn't held back.
    it("doesn't count against the rate limit", async () => {
      await sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        formData({ name: 'Ada', email: 'ada@', message: 'Hello' }),
      )

      expect(checkRateLimit).not.toHaveBeenCalled()
    })

    // Only something other than the form, such as a bot, sends no fields.
    it('returns empty values for fields that were never sent', async () => {
      const state = await sendOffer(
        'georgian-tea-caddy',
        nothingSent,
        new FormData(),
      )

      expect(state).toEqual({
        values: { name: '', email: '', message: '' },
        errors: {
          name: 'Enter your name',
          email: 'Enter your email address',
          message: 'Write your message',
        },
      })
      expect(sendEmail).not.toHaveBeenCalled()
    })

    // So the form doesn't show "[object File]" in the fields.
    it('returns empty values for files sent instead of text', async () => {
      const data = formData({ email: 'ada@example.com' })
      data.append('name', new File([], 'name.txt'))
      data.append('message', new File([], 'message.txt'))

      const state = await sendOffer('georgian-tea-caddy', nothingSent, data)

      expect(state.values).toEqual({
        name: '',
        email: 'ada@example.com',
        message: '',
      })
    })
  })
})
