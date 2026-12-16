'use server'

import { notFound, redirect } from 'next/navigation'

import { checkOffer, offerAsTyped, type OfferFormState } from '@/lib/offer'
import { offerEmail } from '@/lib/offerEmail'
import { getPiece } from '@/lib/pieces'
import { sendEmail } from '@/lib/sendEmail'

// What the offer form's Send button calls, on the server, with the slug of
// the piece the offer is about. An offer that checks out is emailed to our
// inbox, then the visitor goes on to the piece's confirmation page. Otherwise
// it returns what to put right.
export async function sendOffer(
  slug: string,
  _state: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const check = checkOffer(formData)
  if (check.ok) {
    // The offer page binds the slug, but a visitor could change it, so only a
    // piece open to offers goes any further.
    const piece = await getPiece(slug)
    if (!piece?.openToOffers) notFound()

    await sendEmail(offerEmail(check.offer, piece))
    redirect(`/collection/${slug}/offer/sent`)
  }

  // What the visitor typed goes back unchanged, so the form shows it as it
  // was.
  return { values: offerAsTyped(formData), errors: check.errors }
}
