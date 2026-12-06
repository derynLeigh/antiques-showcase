'use server'

import { type OfferFormState } from '@/components/OfferForm'

// What the offer form's Send button calls, on the server.
export async function sendOffer(
  state: OfferFormState,
  formData: FormData,
): Promise<OfferFormState> {
  void formData
  return state
}
