'use server'

import { checkRateLimit } from '@vercel/firewall'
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
  // Only a bot fills in the hidden trap field. It goes where a sent offer
  // would, so it can't tell it was caught.
  if (formData.get('leave_blank')) redirect(`/collection/${slug}/offer/sent`)

  const check = checkOffer(formData)
  if (check.ok) {
    // The offer page binds the slug, but a visitor could change it, so only a
    // piece open to offers goes any further.
    const piece = await getPiece(slug)
    if (!piece?.openToOffers) notFound()

    // The rule is set up in Vercel's dashboard under this ID. If the check
    // fails, as it does away from Vercel or after 2 seconds, the offer goes
    // through, and the error goes to the log.
    const rateLimited = await checkRateLimit('offers', { timeout: 2_000 }).then(
      (limit) => limit.rateLimited,
      (error) => {
        console.error("The rate limit couldn't be checked:", error)
        return false
      },
    )
    if (rateLimited) {
      return {
        values: offerAsTyped(formData),
        errors: {},
        notSent:
          "Sorry, you've sent several messages in a short time. Please try again in 10 minutes.",
      }
    }

    // If it can't be sent, the visitor stays on the form to try again, and
    // the error goes to the log, where Vercel keeps it.
    try {
      await sendEmail(offerEmail(check.offer, piece))
    } catch (error) {
      console.error("The offer couldn't be emailed:", error)
      return {
        values: offerAsTyped(formData),
        errors: {},
        notSent:
          "Sorry, your message couldn't be sent. Please try again in a few minutes.",
      }
    }
    // Outside the try, as Next's redirect() works by throwing.
    redirect(`/collection/${slug}/offer/sent`)
  }

  // What the visitor typed goes back unchanged, so the form shows it as it
  // was.
  return { values: offerAsTyped(formData), errors: check.errors }
}
