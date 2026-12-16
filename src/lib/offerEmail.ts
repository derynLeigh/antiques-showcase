import type { Offer } from '@/lib/offer'
import type { Piece } from '@/lib/piece'
import { siteUrl } from '@/lib/site'

// The email an offer becomes: who and where it goes to are added when it's
// sent.
export type OfferEmail = { subject: string; text: string; replyTo: string }

// Plain text, so it reads the same in any inbox. The link is a full address,
// as it's opened from the inbox rather than the site. Replies go to the
// visitor.
export function offerEmail(
  offer: Offer,
  piece: Pick<Piece, 'slug' | 'title'>,
): OfferEmail {
  const link = new URL(`/collection/${piece.slug}`, siteUrl())
  return {
    subject: `Offer or question: ${piece.title}`,
    text: [
      `An offer or question about ${piece.title}`,
      link.href,
      '',
      `From: ${offer.name} <${offer.email}>`,
      '',
      offer.message,
    ].join('\n'),
    replyTo: offer.email,
  }
}
