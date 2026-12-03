import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OfferPage from '@/app/collection/[slug]/offer/page'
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

// Next passes the slug from the address as a promise.
async function renderOfferPage(slug: string) {
  render(await OfferPage({ params: Promise.resolve({ slug }) }))
}

// The page the piece page's "Make an offer or ask a question" button leads
// to. The form itself comes with BOB-22.
describe('OfferPage', () => {
  beforeEach(() => {
    getPiece.mockResolvedValue(teaCaddy)
  })

  it('shows Make an offer or ask a question as the level-1 heading', async () => {
    await renderOfferPage('georgian-tea-caddy')

    expect(getPiece).toHaveBeenCalledWith('georgian-tea-caddy')
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Make an offer or ask a question',
      }),
    ).toBeInTheDocument()
  })

  // So the visitor knows which piece the offer is about, and can go back to
  // it.
  it('names the piece, linking back to its page', async () => {
    await renderOfferPage('georgian-tea-caddy')

    expect(
      screen.getByRole('link', { name: 'Georgian silver tea caddy' }),
    ).toHaveAttribute('href', '/collection/georgian-tea-caddy')
  })
})
