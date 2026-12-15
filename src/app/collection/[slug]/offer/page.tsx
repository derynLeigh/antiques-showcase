import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { sendOffer } from '@/app/collection/[slug]/offer/actions'
import { Container } from '@/components/Container'
import { OfferForm } from '@/components/OfferForm'
import { getAllPieces, getPiece } from '@/lib/pieces'

// An offer page that wasn't built is a 404 straight away, as on the piece
// page, rather than rendered on demand from the content folder.
export const dynamicParams = false

// One offer page per piece open to offers, built ahead of time: the pieces
// whose page shows the offer button.
export async function generateStaticParams() {
  const pieces = await getAllPieces()
  return pieces
    .filter(({ openToOffers }) => openToOffers)
    .map(({ slug }) => ({ slug }))
}

// The tab title, with the site name added by the root layout. Naming the
// piece tells apart several offer pages open in tabs.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const piece = await getPiece(slug)
  if (!piece?.openToOffers) notFound()

  return { title: `Make an offer: ${piece.title}` }
}

// Where the piece page's "Make an offer or ask a question" button leads.
export default async function OfferPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const piece = await getPiece(slug)
  // A piece that isn't open to offers has no offer button, so its offer page
  // isn't there either.
  if (!piece?.openToOffers) notFound()

  return (
    <Container className="mt-16 lg:mt-32">
      <div className="mx-auto max-w-2xl">
        <header className="flex flex-col">
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-zinc-800 sm:text-5xl dark:text-zinc-100">
            Make an offer or ask a question
          </h1>
          {/* Which piece the offer is about, and the way back to it. */}
          <p className="order-first text-base text-zinc-600 dark:text-zinc-400">
            <Link
              href={`/collection/${piece.slug}`}
              className="underline hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              {piece.title}
            </Link>
          </p>
        </header>
        <div className="mt-10">
          <OfferForm
            slug={piece.slug}
            action={sendOffer.bind(null, piece.slug)}
          />
        </div>
      </div>
    </Container>
  )
}
