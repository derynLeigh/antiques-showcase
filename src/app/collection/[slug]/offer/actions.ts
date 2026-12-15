'use server'

import { redirect } from 'next/navigation'

import { checkOffer, offerAsTyped, type OfferFormState } from '@/lib/offer'

// What the offer form's Send button calls, on the server, with the slug of
// the piece the offer is about. An offer that checks out goes on to the
// piece's confirmation page; emailing it comes later in BOB-22. Otherwise it
// returns what to put right.
export async function sendOffer(
  slug: string,
  _state: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  const check = checkOffer(formData)
  if (check.ok) redirect(`/collection/${slug}/offer/sent`)

  // What the visitor typed goes back unchanged, so the form shows it as it
  // was.
  return { values: offerAsTyped(formData), errors: check.errors }
}
