import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest'

import type { OfferEmail } from '@/lib/offerEmail'
import { sendEmail } from '@/lib/sendEmail'

const email: OfferEmail = {
  subject: 'Offer or question: Georgian silver tea caddy',
  text: 'An offer or question about Georgian silver tea caddy',
  replyTo: 'ada@example.com',
}

// Stands in for Resend's API, answering with the given status and body.
function resendAnswers(status: number, body: object) {
  const fetch = vi.fn(async () => Response.json(body, { status }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

// Stands in for Resend not answering: the request ends only if it's called
// off.
function resendNeverAnswers() {
  const fetch = vi.fn(
    (_url: string, request: RequestInit) =>
      new Promise<Response>((_answer, fail) => {
        request.signal?.addEventListener('abort', () =>
          fail(request.signal?.reason),
        )
      }),
  )
  vi.stubGlobal('fetch', fetch)
}

// Stands in for Resend refusing the email, with a reason that never finishes
// arriving: like a real response's body, it ends only if the request is
// called off.
function resendRefusesSlowly() {
  const fetch = vi.fn(
    async (_url: string, request: RequestInit) =>
      new Response(
        new ReadableStream({
          start(body) {
            request.signal?.addEventListener('abort', () =>
              body.error(request.signal?.reason),
            )
          },
        }),
        { status: 500 },
      ),
  )
  vi.stubGlobal('fetch', fetch)
}

// What the one call to fetch sent: the address, and the request with its
// JSON body read back.
function sent(fetch: ReturnType<typeof resendAnswers>) {
  expect(fetch).toHaveBeenCalledOnce()
  const [url, request] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  return { url, request, body: JSON.parse(String(request.body)) }
}

// The settings come from Vercel's environment variables, so each test sets
// its own.
beforeEach(() => {
  vi.stubEnv('RESEND_API_KEY', 're_test_key')
  vi.stubEnv('OFFER_INBOX', 'inbox@example.com')
  vi.stubEnv('RESEND_API_URL', undefined)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('sendEmail', () => {
  it("posts the email to Resend's API with the key", async () => {
    const fetch = resendAnswers(200, { id: 'email-1' })

    await sendEmail(email)

    const { url, request } = sent(fetch)
    expect(url).toBe('https://api.resend.com/emails')
    expect(request.method).toBe('POST')
    expect(request.headers).toEqual({
      Authorization: 'Bearer re_test_key',
      'Content-Type': 'application/json',
    })
  })

  // Replies go to the visitor, not back to the site's own address.
  it("sends it from the site's address to the inbox, with replies going to the visitor", async () => {
    const fetch = resendAnswers(200, { id: 'email-1' })

    await sendEmail(email)

    expect(sent(fetch).body).toEqual({
      from: 'Barn Owl Antiques <offers@barnowlantiques.com>',
      to: ['inbox@example.com'],
      reply_to: 'ada@example.com',
      subject: 'Offer or question: Georgian silver tea caddy',
      text: 'An offer or question about Georgian silver tea caddy',
    })
  })

  // Another key and inbox, so neither can be written into the code.
  // Only the smoke build sets it, to send to a stand-in for Resend rather
  // than the real thing.
  describe('with RESEND_API_URL set', () => {
    it('posts the email there instead', async () => {
      vi.stubEnv('RESEND_API_URL', 'http://localhost:3101')
      const fetch = resendAnswers(200, { id: 'email-1' })

      await sendEmail(email)

      expect(sent(fetch).url).toBe('http://localhost:3101/emails')
    })

    // As with the other settings, an empty one counts as not set.
    it("posts to Resend's own address when it's empty", async () => {
      vi.stubEnv('RESEND_API_URL', '')
      const fetch = resendAnswers(200, { id: 'email-1' })

      await sendEmail(email)

      expect(sent(fetch).url).toBe('https://api.resend.com/emails')
    })
  })

  describe('with another key and inbox', () => {
    it('uses those', async () => {
      vi.stubEnv('RESEND_API_KEY', 're_other_key')
      vi.stubEnv('OFFER_INBOX', 'curator@example.org')
      const fetch = resendAnswers(200, { id: 'email-1' })

      await sendEmail(email)

      const { request, body } = sent(fetch)
      expect(request.headers).toMatchObject({
        Authorization: 'Bearer re_other_key',
      })
      expect(body.to).toEqual(['curator@example.org'])
    })
  })

  // So the offer form can tell the visitor it wasn't sent.
  describe('when Resend refuses the email', () => {
    it('fails, giving the status and reason', async () => {
      resendAnswers(422, { message: 'Invalid `to` field.' })

      await expect(sendEmail(email)).rejects.toThrow(
        'Resend refused the email (422): Invalid `to` field.',
      )
    })

    // Another status, so the error can't name 422 whatever Resend said. 429
    // is Resend's rate limit.
    it('gives whichever status and reason Resend sent', async () => {
      resendAnswers(429, { message: 'Too many requests.' })

      await expect(sendEmail(email)).rejects.toThrow(
        'Resend refused the email (429): Too many requests.',
      )
    })
  })

  // Otherwise Vercel could end the offer form's action before it catches the
  // error, and the visitor would lose the form instead of being told the
  // message wasn't sent.
  describe("when Resend doesn't answer", () => {
    it('gives up after 10 seconds', async () => {
      vi.useFakeTimers()
      onTestFinished(() => {
        vi.useRealTimers()
      })
      resendNeverAnswers()
      let outcome: unknown = 'still waiting'
      sendEmail(email).catch((error) => {
        outcome = error
      })

      await vi.advanceTimersByTimeAsync(9_999)
      const justBefore = outcome
      await vi.advanceTimersByTimeAsync(1)

      expect(justBefore).toBe('still waiting')
      expect(outcome).toEqual(
        new Error("Resend didn't answer within 10 seconds"),
      )
    })
  })

  // Resend answers as soon as it starts sending its reply, so the reason for
  // refusing can still be on its way after that.
  describe("when Resend's reason for refusing doesn't arrive", () => {
    it('gives up after 10 seconds', async () => {
      vi.useFakeTimers()
      onTestFinished(() => {
        vi.useRealTimers()
      })
      resendRefusesSlowly()
      let outcome: unknown = 'still waiting'
      sendEmail(email).catch((error) => {
        outcome = error
      })

      await vi.advanceTimersByTimeAsync(9_999)
      const justBefore = outcome
      await vi.advanceTimersByTimeAsync(1)

      expect(justBefore).toBe('still waiting')
      expect(outcome).toEqual(
        new Error("Resend didn't answer within 10 seconds"),
      )
    })
  })

  // A timer left running would keep the function going for up to 10
  // seconds after the email has gone.
  describe('when Resend answers', () => {
    it('leaves no timer running', async () => {
      vi.useFakeTimers()
      onTestFinished(() => {
        vi.useRealTimers()
      })
      resendAnswers(200, { id: 'email-1' })

      await sendEmail(email)

      expect(vi.getTimerCount()).toBe(0)
    })
  })

  // As when the network is down: fetch fails before Resend can answer.
  describe("when Resend can't be reached", () => {
    it('fails, leaving no timer running', async () => {
      vi.useFakeTimers()
      onTestFinished(() => {
        vi.useRealTimers()
      })
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('fetch failed')
        }),
      )

      await expect(sendEmail(email)).rejects.toThrow('fetch failed')

      expect(vi.getTimerCount()).toBe(0)
    })
  })

  // An empty setting counts as not set, as Vercel can leave one empty.
  describe.each(['RESEND_API_KEY', 'OFFER_INBOX'])(
    'when %s is not set',
    (setting) => {
      it.each([undefined, ''])(
        'fails without sending anything (%j)',
        async (value) => {
          vi.stubEnv(setting, value)
          const fetch = resendAnswers(200, { id: 'email-1' })

          await expect(sendEmail(email)).rejects.toThrow(
            `${setting} is not set`,
          )
          expect(fetch).not.toHaveBeenCalled()
        },
      )
    },
  )
})
