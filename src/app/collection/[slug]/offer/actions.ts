'use server'

import { checkOffer, offerAsTyped, type OfferFormState } from '@/lib/offer'

// What the offer form's Send button calls, on the server. Sending the offer
// itself comes later in BOB-22; for now it returns what to put right.
export async function sendOffer(
  _slug: string,
  _state: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  // What the visitor typed goes back unchanged, so the form shows it as it
  // was.
  const values = offerAsTyped(formData)
  const check = checkOffer(formData)
  return { values, errors: check.ok ? {} : check.errors }
}
