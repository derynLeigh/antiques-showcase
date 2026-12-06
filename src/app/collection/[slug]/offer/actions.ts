'use server'

import { type OfferFormState } from '@/components/OfferForm'
import { checkOffer } from '@/lib/offer'

// What the offer form's Send button calls, on the server. Sending the offer
// itself comes later in BOB-22; for now it returns what to put right.
export async function sendOffer(
  _state: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  // What the visitor typed goes back unchanged, so the form shows it as it
  // was. A field that was never sent comes back empty.
  const typed = (name: keyof OfferFormState['values']) =>
    String(formData.get(name) ?? '')
  const values = {
    name: typed('name'),
    email: typed('email'),
    message: typed('message'),
  }

  const check = checkOffer(formData)
  return { values, errors: check.ok ? {} : check.errors }
}
