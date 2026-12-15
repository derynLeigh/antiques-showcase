import { type Metadata } from 'next'
import { notFound } from 'next/navigation'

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

export async function generateMetadata(_props: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  return {}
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

  return null
}
