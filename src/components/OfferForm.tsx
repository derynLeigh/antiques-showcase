import { Button } from '@/components/Button'

// The form on a piece's offer page, for making an offer or asking a question.
// Each field's name is the key its value is sent under.
export function OfferForm() {
  return (
    <form>
      <label htmlFor="offer-name">Name</label>
      <input id="offer-name" name="name" type="text" autoComplete="name" />

      <label htmlFor="offer-email">Email</label>
      <input id="offer-email" name="email" type="email" autoComplete="email" />

      <label htmlFor="offer-message">Message</label>
      <textarea id="offer-message" name="message" />

      <Button type="submit">Send</Button>
    </form>
  )
}
