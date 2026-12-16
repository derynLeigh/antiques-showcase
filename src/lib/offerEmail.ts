import type { Offer } from '@/lib/offer'
import type { Piece } from '@/lib/piece'

// The email an offer becomes: who and where it goes to are added when it's
// sent.
export type OfferEmail = { subject: string; text: string; replyTo: string }

export function offerEmail(
  _offer: Offer,
  _piece: Pick<Piece, 'slug' | 'title'>,
): OfferEmail {
  return { subject: '', text: '', replyTo: '' }
}
