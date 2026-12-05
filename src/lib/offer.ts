export type Offer = { name: string; email: string; message: string }

export type OfferCheck =
  | { ok: true; offer: Offer }
  | { ok: false; errors: Partial<Record<keyof Offer, string>> }

// Checks what a visitor sent from the offer form.
export function checkOffer(formData: FormData): OfferCheck {
  void formData
  return { ok: false, errors: {} }
}
