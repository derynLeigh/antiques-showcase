import type { OfferEmail } from '@/lib/offerEmail'

// Resend only sends from a domain that's been set up with it.
const from = 'Barn Owl Antiques <offers@barnowlantiques.com>'

// Sends an email to our inbox through Resend's API. The key and the inbox's
// address are Vercel environment variables, kept out of the repo. Fails if
// either isn't set, or if Resend refuses the email, so the offer form can tell
// the visitor it wasn't sent.
export async function sendEmail(email: OfferEmail): Promise<void> {
  const key = setting('RESEND_API_KEY')
  const inbox = setting('OFFER_INBOX')

  // Only the smoke build sets RESEND_API_URL, to send to a stand-in for
  // Resend. An empty setting counts as not set.
  const api = process.env.RESEND_API_URL || 'https://api.resend.com'

  // Gives up well within Vercel's time limit, so the offer form's action can
  // still tell the visitor the message wasn't sent. The limit also covers
  // Resend's reason for refusing, which can still be on its way after Resend
  // has answered.
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new Error("Resend didn't answer within 10 seconds")),
    10_000,
  )
  try {
    const response = await fetch(`${api}/emails`, {
      signal: controller.signal,
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [inbox],
        reply_to: email.replyTo,
        subject: email.subject,
        text: email.text,
      }),
    })
    if (!response.ok) {
      const { message } = await response.json()
      throw new Error(
        `Resend refused the email (${response.status}): ${message}`,
      )
    }
  } finally {
    clearTimeout(timer)
  }
}

// An empty setting counts as not set, as Vercel can leave one empty. The
// error names the setting, never its value.
function setting(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`${name} is not set`)
  return value
}
