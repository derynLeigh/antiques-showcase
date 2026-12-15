import { describe, expect, it, vi } from 'vitest'

import OfferSentPage, {
  dynamicParams,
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

// Where the offer form goes once an offer checks out and is sent.
describe('OfferSentPage', () => {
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
