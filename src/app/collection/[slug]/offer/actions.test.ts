import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendOffer } from '@/app/collection/[slug]/offer/actions'
import { nothingSent } from '@/lib/offer'
import type { Piece } from '@/lib/piece'

const { getPiece, notFound, redirect } = vi.hoisted(() => ({
  getPiece: vi.fn(),
  // Next's notFound() and redirect() throw to stop the action.
  notFound: vi.fn(() => {
    throw new Error('notFound')
  }),
  redirect: vi.fn(() => {
    throw new Error('redirect')
  }),
}))
vi.mock('@/lib/pieces', () => ({ getPiece }))
vi.mock('next/navigation', () => ({ notFound, redirect }))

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

  // The slug comes from the offer page, but a visitor could change it. Only a
  // piece open to offers can have an offer sent about it.
  describe('when no piece has that slug', () => {
    it("shows the not-found page, and doesn't go to a confirmation page", async () => {
      getPiece.mockResolvedValue(undefined)

      const sending = sendOffer('no-such-piece', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('notFound')
      expect(getPiece).toHaveBeenCalledWith('no-such-piece')
      expect(redirect).not.toHaveBeenCalled()
    })
  })

  describe("when the piece isn't open to offers", () => {
    it("shows the not-found page, and doesn't go to a confirmation page", async () => {
      getPiece.mockResolvedValue({
        ...teaCaddy,
        slug: 'connie',
        openToOffers: false,
      })

      const sending = sendOffer('connie', nothingSent, filledIn())

      await expect(sending).rejects.toThrow('notFound')
      expect(getPiece).toHaveBeenCalledWith('connie')
      expect(redirect).not.toHaveBeenCalled()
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
