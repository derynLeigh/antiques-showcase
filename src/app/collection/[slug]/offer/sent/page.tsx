import { type Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Button } from '@/components/Button'
import { Container } from '@/components/Container'
import { getAllPieces, getPiece } from '@/lib/pieces'

// A confirmation page that wasn't built is a 404 straight away, as on the
// offer page, rather than rendered on demand from the content folder.
export const dynamicParams = false

// One confirmation page per piece open to offers: the pieces with an offer
// page to send from.
export async function generateStaticParams() {
  const pieces = await getAllPieces()
  return pieces
    .filter(({ openToOffers }) => openToOffers)
    .map(({ slug }) => ({ slug }))
}

// The tab title, with the site name added by the root layout. "Message"
// rather than "offer", as it may be a question.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const piece = await getPiece(slug)
  if (!piece) notFound()

  return { title: `Message sent: ${piece.title}` }
}

// Where an offer that checks out goes once it's sent.
export default async function OfferSentPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const piece = await getPiece(slug)
  // A piece that isn't open to offers has no offer page, so no offer about it
  // can have been sent.
  if (!piece?.openToOffers) notFound()

  const piecePath = `/collection/${piece.slug}`

  return (
    <Container className="mt-16 lg:mt-32">
      <div className="mx-auto max-w-2xl">
        <header className="flex flex-col">
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-zinc-800 sm:text-5xl dark:text-zinc-100">
            Thank you, your message has been sent
          </h1>
          {/* Which piece the message was about, as on the offer page. */}
          <p className="order-first text-base text-zinc-600 dark:text-zinc-400">
            <Link
              href={piecePath}
              className="underline hover:text-zinc-800 dark:hover:text-zinc-200"
            >
              {piece.title}
            </Link>
          </p>
        </header>
        <p className="mt-6 text-base text-zinc-600 dark:text-zinc-400">
          We read every message ourselves and will reply by email, usually
          within a few days.
        </p>
        <div className="mt-10 flex flex-wrap gap-4">
          <Button href={piecePath}>Back to {piece.title}</Button>
          <Button href="/collection" variant="secondary">
            See the rest of the collection
          </Button>
        </div>
      </div>
    </Container>
  )
}
