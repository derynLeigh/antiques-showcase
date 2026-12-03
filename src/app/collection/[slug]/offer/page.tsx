import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Container } from '@/components/Container'
import { getPiece } from '@/lib/pieces'

// Stubs for the red tests: Next's defaults.
export const dynamicParams = true

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return []
}

// Where the piece page's "Make an offer or ask a question" button leads. The
// form itself comes with BOB-22.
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
      </div>
    </Container>
  )
}
