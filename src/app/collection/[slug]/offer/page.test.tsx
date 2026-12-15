import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import OfferPage, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from '@/app/collection/[slug]/offer/page'
import { sendOffer } from '@/app/collection/[slug]/offer/actions'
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

// The real action, watched, to see which piece the form sends it.
vi.mock('@/app/collection/[slug]/offer/actions', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/app/collection/[slug]/offer/actions')
    >()
  return { sendOffer: vi.fn(actual.sendOffer) }
})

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

  it('has the offer form, with Cancel going back to the piece', async () => {
    await renderOfferPage('georgian-tea-caddy')

    expect(screen.getByRole('textbox', { name: 'Name' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Message' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/collection/georgian-tea-caddy',
    )
  })

  // Through the page's real action and checks, so the form is wired to them.
  it('shows what to put right when the form is sent empty', async () => {
    const user = userEvent.setup()
    await renderOfferPage('georgian-tea-caddy')

    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(
      await screen.findByRole('textbox', {
        name: 'Name',
        description: 'Enter your name',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', {
        name: 'Email',
        description: 'Enter your email address',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', {
        name: 'Message',
        description: 'Write your message',
      }),
    ).toBeInTheDocument()
  })

  // The action needs the piece to know which confirmation page to go to.
  it("sends the offer with the piece's slug", async () => {
    const user = userEvent.setup()
    await renderOfferPage('georgian-tea-caddy')

    await user.click(screen.getByRole('button', { name: 'Send' }))

    expect(sendOffer).toHaveBeenCalledWith(
      'georgian-tea-caddy',
      expect.anything(),
      expect.any(FormData),
    )
  })

  // Already handled: the page can't name a piece it can't find.
  describe('when no piece has that slug', () => {
    it('shows the not-found page', async () => {
      getPiece.mockResolvedValue(undefined)

      await expect(
        OfferPage({ params: Promise.resolve({ slug: 'no-such-piece' }) }),
      ).rejects.toThrow('notFound')
      expect(notFound).toHaveBeenCalled()
    })
  })

  // The piece page shows no offer button for these, so the only way here is
  // by typing or keeping an old address.
  describe("when the piece isn't open to offers", () => {
    it('shows the not-found page', async () => {
      getPiece.mockResolvedValue({ ...teaCaddy, openToOffers: false })

      await expect(
        OfferPage({ params: Promise.resolve({ slug: 'georgian-tea-caddy' }) }),
      ).rejects.toThrow('notFound')
      expect(notFound).toHaveBeenCalled()
    })
  })
})

// Next calls this at build time and builds one offer page per slug, only for
// the pieces whose page shows the offer button.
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

// As on the piece page: an address that wasn't built is a 404 straight away,
// rather than rendered on demand from the content folder.
describe('dynamicParams', () => {
  it('is false, so only offer pages built ahead of time exist', () => {
    expect(dynamicParams).toBe(false)
  })
})

// The root layout's title template adds the site name, so a tab reads
// "Make an offer: Georgian silver tea caddy - Site Name". Naming the piece
// tells apart several offer pages open in tabs.
describe('generateMetadata', () => {
  it('names the piece in the tab title', async () => {
    getPiece.mockResolvedValue(teaCaddy)

    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: 'georgian-tea-caddy' }),
    })

    expect(getPiece).toHaveBeenCalledWith('georgian-tea-caddy')
    expect(metadata.title).toBe('Make an offer: Georgian silver tea caddy')
  })
})
