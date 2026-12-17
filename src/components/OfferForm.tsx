'use client'

import { useActionState, useEffect, useRef } from 'react'

import { Button } from '@/components/Button'
import { type Offer, nothingSent, type OfferFormState } from '@/lib/offer'

const labelStyles = 'block text-sm font-medium text-zinc-900 dark:text-zinc-100'

// Based on the template's own input style, with two changes so it meets WCAG:
// the pale border is darkened to zinc-500, so the edge of each box has 3:1
// contrast in light and dark mode alike, and the faint focus ring is a solid
// teal outline, so it's clear which field the visitor is typing in. A field
// with something to put right has a red border, matching its message.
const fieldStyles =
  'mt-2 block w-full appearance-none rounded-md border border-zinc-500 bg-white px-3 py-2 text-base text-zinc-900 shadow-md shadow-zinc-800/5 focus:border-teal-700 focus:outline-2 focus:outline-offset-0 focus:outline-teal-700 sm:text-sm dark:bg-zinc-700/15 dark:text-zinc-200 dark:focus:border-teal-400 dark:focus:outline-teal-400 aria-invalid:border-red-700 dark:aria-invalid:border-red-400'

// Red to match the field's border: red-700 measures 6.42:1 on white, and
// red-400 6.13:1 on the dark panel. The words say what's wrong, so the colour
// is never the only clue.
function ErrorMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="mt-2 text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  )
}

// The fields in the order they appear in the form.
const fieldOrder = ['name', 'email', 'message'] as const

// The form on a piece's offer page, for making an offer or asking a question.
// Each field's name is the key its value is sent under. The slug is the
// piece's, for the way back to it, and the action is what sending calls.
//
// noValidate turns off the browser's own pop-ups, so every visitor gets the
// messages the action returns, shown with each field. The fields stay marked
// required, so screen readers still say so.
export function OfferForm({
  slug,
  action,
}: {
  slug: string
  action: (state: OfferFormState, formData: FormData) => Promise<OfferFormState>
}) {
  const [state, formAction, sending] = useActionState(action, nothingSent)
  const { values, errors } = state
  const form = useRef<HTMLFormElement>(null)
  const notSent = useRef<HTMLParagraphElement>(null)

  // After each send that comes back with something to put right, focus moves
  // to the first such field. A screen reader then reads out the field, that
  // it's invalid and its message, so the visitor knows it wasn't sent, and
  // they're already where they need to type. Each send returns a new state,
  // so this runs again even when the messages are the same. An offer that
  // checked out but couldn't be sent has no field to put right, so focus moves
  // to the message saying so instead: it's only there when there's a message.
  useEffect(() => {
    notSent.current?.focus()
    const first = fieldOrder.find((name) => state.errors[name])
    if (!first) return
    const field = form.current?.elements.namedItem(first)
    if (field instanceof HTMLElement) field.focus()
  }, [state])

  // React clears a form once its action has run, back to each field's
  // default value, so the default is what the visitor sent: they only have
  // to put right what's wrong. A field with a message is marked invalid and
  // described by it, so a screen reader reads it out with the field's name.
  function fieldProps(name: keyof Offer) {
    return {
      id: `offer-${name}`,
      name,
      required: true,
      // React resets the form when the action returns, so anything typed
      // while it's sending would be lost.
      readOnly: sending,
      defaultValue: values[name],
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `offer-${name}-error` : undefined,
      className: fieldStyles,
    }
  }

  return (
    <form ref={form} action={formAction} noValidate className="space-y-6">
      <div>
        <label htmlFor="offer-name" className={labelStyles}>
          Name
        </label>
        <input type="text" autoComplete="name" {...fieldProps('name')} />
        <ErrorMessage id="offer-name-error" message={errors.name} />
      </div>

      <div>
        <label htmlFor="offer-email" className={labelStyles}>
          Email
        </label>
        <input type="email" autoComplete="email" {...fieldProps('email')} />
        <ErrorMessage id="offer-email-error" message={errors.email} />
      </div>

      <div>
        <label htmlFor="offer-message" className={labelStyles}>
          Message
        </label>
        <textarea rows={6} {...fieldProps('message')} />
        <ErrorMessage id="offer-message-error" message={errors.message} />
      </div>

      {/* A trap for bots, which fill in every field they find. The server
          emails no one when it's filled in, so it's kept from people, Tab
          and the browser's autofill. It's placed off the screen rather than
          hidden outright, as bots skip fields that are hidden outright. The
          label is for anyone who sees it without the stylesheet. */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="offer-leave-blank">Leave this field empty</label>
        <input
          id="offer-leave-blank"
          name="leave_blank"
          tabIndex={-1}
          autoComplete="off"
        />
      </div>

      {/* tabIndex -1 lets focus move here without adding a Tab stop. */}
      {state.notSent && (
        <p
          ref={notSent}
          tabIndex={-1}
          className="text-sm text-red-700 dark:text-red-400"
        >
          {state.notSent}
        </p>
      )}

      <div className="flex gap-4 pt-2">
        {/* Disabled while sending, so a second press can't send it twice. */}
        <Button type="submit" disabled={sending}>
          {sending ? 'Sending…' : 'Send'}
        </Button>
        {/* A link, so nothing is sent and the back button works as expected. */}
        <Button href={`/collection/${slug}`} variant="secondary">
          Cancel
        </Button>
      </div>
    </form>
  )
}
