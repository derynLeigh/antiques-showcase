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

export type OfferCheck =
  | { ok: true; offer: Offer }
  | { ok: false; errors: Partial<Record<keyof Offer, string>> }

// Checks what a visitor sent from the offer form, returning the offer with
// spaces trimmed, or one message for each field to put right.
export function checkOffer(formData: FormData): OfferCheck {
  // A field that was never sent is treated as empty.
  const field = (name: keyof Offer) => String(formData.get(name) ?? '')

  const result = offer.safeParse({
    name: field('name'),
    email: field('email'),
    message: field('message'),
  })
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
