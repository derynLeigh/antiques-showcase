import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Offer } from '@/lib/offer'
import { offerEmail } from '@/lib/offerEmail'

const ada: Offer = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  message: 'Is the caddy still for sale?\nWould you take £400?',
}

const teaCaddy = {
  slug: 'georgian-tea-caddy',
  title: 'Georgian silver tea caddy',
}

// CI sets NEXT_PUBLIC_SITE_URL for every test, so these tests set their own.
beforeEach(() => {
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://barnowlantiques.com')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('offerEmail', () => {
  // So the inbox shows which piece each offer is about.
  it('names the piece in the subject', () => {
    const email = offerEmail(ada, teaCaddy)

    expect(email.subject).toBe('Offer or question: Georgian silver tea caddy')
  })

  // So pressing Reply in the inbox answers the visitor.
  it("sets reply-to to the visitor's email address", () => {
    const email = offerEmail(ada, teaCaddy)

    expect(email.replyTo).toBe('ada@example.com')
  })

  // A full address, so the link works from the inbox.
  it('names the piece and links to its page', () => {
    const email = offerEmail(ada, teaCaddy)

    expect(email.text).toContain('Georgian silver tea caddy')
    expect(email.text).toContain(
      'https://barnowlantiques.com/collection/georgian-tea-caddy',
    )
  })

  it("gives the visitor's name, email address and message, line breaks and all", () => {
    const email = offerEmail(ada, teaCaddy)

    expect(email.text).toContain('Ada Lovelace')
    expect(email.text).toContain('ada@example.com')
    expect(email.text).toContain(
      'Is the caddy still for sale?\nWould you take £400?',
    )
  })

  // One item to a line, so the email is easy to read and the link stands on
  // its own.
  it('lays the piece, the visitor and the message out on their own lines', () => {
    const email = offerEmail(ada, teaCaddy)

    expect(email.text).toBe(
      [
        'An offer or question about Georgian silver tea caddy',
        'https://barnowlantiques.com/collection/georgian-tea-caddy',
        '',
        'From: Ada Lovelace <ada@example.com>',
        '',
        'Is the caddy still for sale?',
        'Would you take £400?',
      ].join('\n'),
    )
  })

  // Until the site has its own domain set, its address is Vercel's, and the
  // link has to follow.
  describe('with another site address', () => {
    it("links to the piece at the site's address", () => {
      vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://antiques.example.org')

      const email = offerEmail(ada, teaCaddy)

      expect(email.text).toContain(
        'https://antiques.example.org/collection/georgian-tea-caddy',
      )
    })
  })

  // A second piece and visitor, so nothing can be written for the tea caddy
  // and Ada alone.
  describe('with another piece and visitor', () => {
    it('names that piece and visitor', () => {
      const email = offerEmail(
        { name: 'Grace', email: 'grace@example.org', message: 'Does it tick?' },
        { slug: 'pocket-watch', title: 'Silver pocket watch' },
      )

      expect(email.subject).toBe('Offer or question: Silver pocket watch')
      expect(email.replyTo).toBe('grace@example.org')
      expect(email.text).toContain(
        'https://barnowlantiques.com/collection/pocket-watch',
      )
      expect(email.text).toContain('Grace')
      expect(email.text).toContain('Does it tick?')
    })
  })
})
