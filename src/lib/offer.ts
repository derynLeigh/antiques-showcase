import { z } from 'zod'

// Spaces alone count as missing.
function filledIn(missing: string) {
  return z.string().trim().min(1, { error: missing })
}

// The email check is piped after the one for missing, so it only runs on an
// address that's there: an empty one is missing, not malformed.
const offer = z.object({
  name: filledIn('Enter your name'),
  email: filledIn('Enter your email address').pipe(
    z.email({ error: 'Enter an email address like name@example.com' }),
  ),
  message: filledIn('Write your message'),
})

export type Offer = z.infer<typeof offer>

// One message for each field to put right.
export type OfferErrors = Partial<Record<keyof Offer, string>>

export type OfferCheck =
  | { ok: true; offer: Offer }
  | { ok: false; errors: OfferErrors }

// What the offer form's action returns after a send: what the visitor typed,
// a message for each field to put right, and a message if the offer checked
// out but couldn't be sent.
export type OfferFormState = {
  values: Offer
  errors: OfferErrors
  notSent?: string
}

// The form's state before anything is sent.
export const nothingSent: OfferFormState = {
  values: { name: '', email: '', message: '' },
  errors: {},
}

// Each field as the visitor typed it, unchecked. A field that was never sent
// is treated as empty, and so is a file sent in place of text, which only
// something other than the form, such as a bot, would send.
export function offerAsTyped(formData: FormData): Offer {
  const field = (name: keyof Offer) => {
    const value = formData.get(name)
    return typeof value === 'string' ? value : ''
  }
  return {
    name: field('name'),
    email: field('email'),
    message: field('message'),
  }
}

// Checks what a visitor sent from the offer form, returning the offer with
// spaces trimmed, or one message for each field to put right.
export function checkOffer(formData: FormData): OfferCheck {
  const result = offer.safeParse(offerAsTyped(formData))
  if (result.success) return { ok: true, offer: result.data }

  const { fieldErrors } = z.flattenError(result.error)
  return {
    ok: false,
    errors: Object.fromEntries(
      Object.entries(fieldErrors).map(([name, messages]) => [
        name,
        messages[0],
      ]),
    ),
  }
}
