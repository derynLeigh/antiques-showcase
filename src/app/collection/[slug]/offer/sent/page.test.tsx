import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OfferSentPage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from '@/app/collection/[slug]/offer/sent/page'
import type { Piece } from '@/lib/piece'

const { getAllPieces, getPiece, notFound } = vi.hoisted(() => ({
  getAllPieces: vi.fn(),
  getPiece: vi.fn(),
  // Next's notFound() throws to stop rendering and show the 404 page.
  notFound: vi.fn(() => {
    throw new Error('notFound')
  }),
}))
vi.mock('@/lib/pieces', () => ({ getAllPieces, getPiece }))
vi.mock('next/navigation', () => ({ notFound }))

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
  Body: () => <p>Tea was precious enough to keep under lock and key.</p>,
}

// A second piece, so the page can't be written for the tea caddy alone.
const pocketWatch: Piece = {
  ...teaCaddy,
  slug: 'pocket-watch',
  title: 'Silver pocket watch',
}

// Next passes the slug from the address as a promise.
async function renderOfferSentPage(slug: string) {
  render(await OfferSentPage({ params: Promise.resolve({ slug }) }))
}

// Where the offer form goes once an offer checks out and is sent.
describe('OfferSentPage', () => {
  beforeEach(() => {
    getPiece.mockResolvedValue(teaCaddy)
  })

  it('shows Thank you, your message has been sent as the level-1 heading', async () => {
    await renderOfferSentPage('georgian-tea-caddy')

    expect(getPiece).toHaveBeenCalledWith('georgian-tea-caddy')
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Thank you, your message has been sent',
      }),
    ).toBeInTheDocument()
  })

  // As on the offer page, so the visitor knows which piece the message was
  // about.
  it('names the piece, linking back to its page', async () => {
    await renderOfferSentPage('georgian-tea-caddy')

    expect(
      screen.getByRole('link', { name: 'Georgian silver tea caddy' }),
    ).toHaveAttribute('href', '/collection/georgian-tea-caddy')
  })

  // A paragraph has no accessible name to query it by, so it's found by its
  // text.
  it('says how and when the visitor will hear back', async () => {
    await renderOfferSentPage('georgian-tea-caddy')

    expect(
      screen.getByText(
        'We read every message ourselves and will reply by email, usually within a few days.',
      ),
    ).toBeInTheDocument()
  })

  it('links back to the piece', async () => {
    await renderOfferSentPage('georgian-tea-caddy')

    expect(
      screen.getByRole('link', { name: 'Back to Georgian silver tea caddy' }),
    ).toHaveAttribute('href', '/collection/georgian-tea-caddy')
  })

  it('links to the rest of the collection', async () => {
    await renderOfferSentPage('georgian-tea-caddy')

    expect(
      screen.getByRole('link', { name: 'See the rest of the collection' }),
    ).toHaveAttribute('href', '/collection')
  })

  describe('with another piece', () => {
    it('names that piece, linking back to its page', async () => {
      getPiece.mockResolvedValue(pocketWatch)

      await renderOfferSentPage('pocket-watch')

      expect(
        screen.getByRole('link', { name: 'Silver pocket watch' }),
      ).toHaveAttribute('href', '/collection/pocket-watch')
      expect(
        screen.getByRole('link', { name: 'Back to Silver pocket watch' }),
      ).toHaveAttribute('href', '/collection/pocket-watch')
    })
  })

  describe('when no piece has that slug', () => {
    it('shows the not-found page', async () => {
      getPiece.mockResolvedValue(undefined)

      await expect(
        OfferSentPage({ params: Promise.resolve({ slug: 'no-such-piece' }) }),
      ).rejects.toThrow('notFound')
      expect(getPiece).toHaveBeenCalledWith('no-such-piece')
    })
  })

  // A piece that isn't open to offers has no offer page, so no offer about
  // it can have been sent.
  describe("when the piece isn't open to offers", () => {
    it('shows the not-found page', async () => {
      getPiece.mockResolvedValue({ ...teaCaddy, openToOffers: false })

      await expect(
        OfferSentPage({
          params: Promise.resolve({ slug: 'georgian-tea-caddy' }),
        }),
      ).rejects.toThrow('notFound')
    })
  })
})

// Next calls this at build time and builds one confirmation page per slug,
// for the same pieces as the offer page.
describe('generateStaticParams', () => {
  it('returns the slug of every piece open to offers, and no others', async () => {
    getAllPieces.mockResolvedValue([
      teaCaddy,
      { ...teaCaddy, slug: 'connie', openToOffers: false },
      { ...teaCaddy, slug: 'pocket-watch' },
    ])

    expect(await generateStaticParams()).toEqual([
      { slug: 'georgian-tea-caddy' },
      { slug: 'pocket-watch' },
    ])
  })
})

// As on the offer page: an address that wasn't built is a 404 straight away,
// rather than rendered on demand from the content folder.
describe('dynamicParams', () => {
  it('is false, so only confirmation pages built ahead of time exist', () => {
    expect(dynamicParams).toBe(false)
  })
})

// The root layout's title template adds the site name, so a tab reads
// "Message sent: Georgian silver tea caddy - Site Name".
describe('generateMetadata', () => {
  it('names the piece in the tab title', async () => {
    getPiece.mockResolvedValue(teaCaddy)

    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: 'georgian-tea-caddy' }),
    })

    expect(getPiece).toHaveBeenCalledWith('georgian-tea-caddy')
    expect(metadata.title).toBe('Message sent: Georgian silver tea caddy')
  })

  describe('with another piece', () => {
    it('names that piece in the tab title', async () => {
      getPiece.mockResolvedValue(pocketWatch)

      const metadata = await generateMetadata({
        params: Promise.resolve({ slug: 'pocket-watch' }),
      })

      expect(getPiece).toHaveBeenCalledWith('pocket-watch')
      expect(metadata.title).toBe('Message sent: Silver pocket watch')
    })
  })

  // Next works out the tab title before the page, so it can't name a piece
  // it can't find either.
  describe('when no piece has that slug', () => {
    it('shows the not-found page', async () => {
      getPiece.mockResolvedValue(undefined)

      await expect(
        generateMetadata({
          params: Promise.resolve({ slug: 'no-such-piece' }),
        }),
      ).rejects.toThrow('notFound')
    })
  })
})
