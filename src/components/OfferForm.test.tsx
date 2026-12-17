import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, onTestFinished, vi } from 'vitest'

import { OfferForm } from '@/components/OfferForm'
import { type OfferFormState } from '@/lib/offer'

// Stands in for the server action: it returns what the visitor typed, with
// the given messages, as the real one does when something needs putting right.
function actionReturning(errors: OfferFormState['errors']) {
  return vi.fn(
    async (_state: OfferFormState, formData: FormData) =>
      ({
        values: {
          name: String(formData.get('name')),
          email: String(formData.get('email')),
          message: String(formData.get('message')),
        },
        errors,
      }) satisfies OfferFormState,
  )
}

// Stands in for the server action when the offer checks out but can't be
// sent: it returns what the visitor typed, with the message.
function actionNotSent(notSent: string) {
  return vi.fn(
    async (_state: OfferFormState, formData: FormData) =>
      ({
        values: {
          name: String(formData.get('name')),
          email: String(formData.get('email')),
          message: String(formData.get('message')),
        },
        errors: {},
        notSent,
      }) satisfies OfferFormState,
  )
}

const notSent =
  "Sorry, your message couldn't be sent. Please try again in a few minutes."

// An action that waits until the test finishes it, to see the form while it's
// sending. React holds back later actions until a pending one finishes, so
// it's finished when the test ends, passed or failed, rather than left to hold
// up the tests after it.
function actionWaiting() {
  let finish = () => {}
  const action = vi.fn(
    (state: OfferFormState) =>
      new Promise<OfferFormState>((resolve) => {
        finish = () => resolve(state)
      }),
  )
  onTestFinished(() => finish())
  return { action, finish: () => act(async () => finish()) }
}

function renderOfferForm(action = actionReturning({})) {
  render(<OfferForm slug="georgian-tea-caddy" action={action} />)
  return action
}

// Each field's name is the key its value is sent under, so the checks and the
// email can read it. The autocomplete hints let phones and browsers fill in
// the visitor's name and email address for them.
//
// Being marked invalid is checked through aria-invalid, as jest-dom's
// toBeInvalid also counts any required field that's empty.
describe('OfferForm', () => {
  it('has a Name field that browsers can fill in', () => {
    renderOfferForm()

    const field = screen.getByRole('textbox', { name: 'Name' })

    expect(field).toHaveAttribute('name', 'name')
    expect(field).toHaveAttribute('autocomplete', 'name')
  })

  // type="email" gives phones a keyboard with @ on it.
  it('has an Email field that browsers can fill in', () => {
    renderOfferForm()

    const field = screen.getByRole('textbox', { name: 'Email' })

    expect(field).toHaveAttribute('name', 'email')
    expect(field).toHaveAttribute('type', 'email')
    expect(field).toHaveAttribute('autocomplete', 'email')
  })

  // A multi-line box, as an offer or question may run to a few sentences.
  it('has a multi-line Message field', () => {
    renderOfferForm()

    const field = screen.getByRole('textbox', { name: 'Message' })

    expect(field.tagName).toBe('TEXTAREA')
    expect(field).toHaveAttribute('name', 'message')
  })

  it('has a Send button that submits the form', () => {
    renderOfferForm()

    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute(
      'type',
      'submit',
    )
  })

  // A link rather than a button: nothing is sent, and the browser's back
  // button still works as the visitor expects.
  it('has a Cancel link back to the piece', () => {
    renderOfferForm()

    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/collection/georgian-tea-caddy',
    )
  })

  // Screen readers announce each field as required before anything is sent.
  it('marks every field as required', () => {
    renderOfferForm()

    for (const name of ['Name', 'Email', 'Message']) {
      expect(screen.getByRole('textbox', { name })).toBeRequired()
    }
  })

  describe('before anything is sent', () => {
    it('marks no field as needing putting right', () => {
      renderOfferForm()

      for (const name of ['Name', 'Email', 'Message']) {
        const field = screen.getByRole('textbox', { name })
        expect(field).not.toHaveAttribute('aria-invalid')
        expect(field).not.toHaveAccessibleDescription()
      }
    })

    it('shows no message about the offer not being sent', () => {
      renderOfferForm()

      expect(screen.queryByText(notSent)).not.toBeInTheDocument()
    })

    // Focus only moves to tell the visitor something after a send.
    it('leaves focus where it is', () => {
      renderOfferForm()

      expect(document.body).toHaveFocus()
    })
  })

  describe('when sent', () => {
    // With the trap field, sent empty: see 'the trap field' below.
    it('passes what the visitor typed to the action', async () => {
      const user = userEvent.setup()
      const action = renderOfferForm()

      await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ada')
      await user.type(
        screen.getByRole('textbox', { name: 'Email' }),
        'ada@example.com',
      )
      await user.type(
        screen.getByRole('textbox', { name: 'Message' }),
        'Would you take £400?',
      )
      await user.click(screen.getByRole('button', { name: 'Send' }))

      expect(action).toHaveBeenCalledTimes(1)
      const formData = action.mock.calls[0][1]
      expect(Object.fromEntries(formData)).toEqual({
        name: 'Ada',
        email: 'ada@example.com',
        message: 'Would you take £400?',
        leave_blank: '',
      })
    })

    // The form's own messages, not the browser's pop-ups, which differ from
    // browser to browser and aren't always read out.
    it("is sent with empty fields, rather than stopped by the browser's checks", async () => {
      const user = userEvent.setup()
      const action = renderOfferForm()

      await user.click(screen.getByRole('button', { name: 'Send' }))

      expect(action).toHaveBeenCalledTimes(1)
    })
  })

  // A trap for bots, which fill in every field they find. The server emails no
  // one when it's filled in, so a person must never be able to reach it, and
  // nor must the browser's autofill.
  describe('the trap field', () => {
    it("can't be reached with Tab or a screen reader, or filled in by the browser", async () => {
      const user = userEvent.setup()
      renderOfferForm()

      const tabStops = []
      for (let stop = 0; stop < 5; stop++) {
        await user.tab()
        tabStops.push(document.activeElement)
      }

      // Found by its name, as it's hidden from screen readers and so has no
      // role to find it by.
      const trap = document.querySelector('[name="leave_blank"]')
      expect(trap).toBeInstanceOf(HTMLInputElement)
      expect(trap).toHaveAttribute('autocomplete', 'off')
      expect(tabStops).toEqual([
        screen.getByRole('textbox', { name: 'Name' }),
        screen.getByRole('textbox', { name: 'Email' }),
        screen.getByRole('textbox', { name: 'Message' }),
        screen.getByRole('button', { name: 'Send' }),
        screen.getByRole('link', { name: 'Cancel' }),
      ])
      expect(
        screen
          .getAllByRole('textbox')
          .map((field) => field.getAttribute('name')),
      ).toEqual(['name', 'email', 'message'])
    })

    // Without the stylesheet, as in reader mode or a text browser, the field
    // shows on the page. Its label tells anyone who sees it not to fill it in,
    // or their offer would be dropped.
    it('says to leave it empty, for anyone who sees it without the stylesheet', () => {
      renderOfferForm()

      // Found by its name, as it's hidden from screen readers and so has no
      // role to find it by.
      const trap = document.querySelector('[name="leave_blank"]')

      expect(trap).toBeInstanceOf(HTMLInputElement)
      const labels = (trap as HTMLInputElement).labels ?? []
      expect([...labels].map((label) => label.textContent)).toEqual([
        'Leave this field empty',
      ])
    })
  })

  // React resets the form when the action returns, so anything typed while
  // waiting would be lost. A second press of Send would send it twice.
  describe('while sending', () => {
    it("can't be changed or sent again", async () => {
      const user = userEvent.setup()
      const { action } = actionWaiting()
      renderOfferForm(action)

      await user.click(screen.getByRole('button', { name: 'Send' }))

      for (const name of ['Name', 'Email', 'Message']) {
        expect(screen.getByRole('textbox', { name })).toHaveAttribute(
          'readonly',
        )
      }
      expect(screen.getByRole('button', { name: 'Sending…' })).toBeDisabled()
    })

    it('can be changed and sent again once the action returns', async () => {
      const user = userEvent.setup()
      const { action, finish } = actionWaiting()
      renderOfferForm(action)

      await user.click(screen.getByRole('button', { name: 'Send' }))
      await finish()

      for (const name of ['Name', 'Email', 'Message']) {
        expect(screen.getByRole('textbox', { name })).not.toHaveAttribute(
          'readonly',
        )
      }
      expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()
    })
  })

  describe('when the action finds something to put right', () => {
    // A screen reader then reads out the field, that it's invalid and its
    // message, so the visitor knows the offer wasn't sent, and they're
    // already where they need to type.
    it('moves focus to the first field to put right', async () => {
      const user = userEvent.setup()
      renderOfferForm(
        actionReturning({
          email: 'Enter your email address',
          message: 'Write your message',
        }),
      )

      await user.click(screen.getByRole('button', { name: 'Send' }))

      expect(
        await screen.findByRole('textbox', {
          name: 'Email',
          description: 'Enter your email address',
        }),
      ).toHaveFocus()
    })

    // The same messages a second time are still news to the visitor.
    it('moves focus there again each time the form is sent', async () => {
      const user = userEvent.setup()
      renderOfferForm(actionReturning({ name: 'Enter your name' }))
      const name = screen.getByRole('textbox', { name: 'Name' })

      await user.click(screen.getByRole('button', { name: 'Send' }))
      await screen.findByText('Enter your name')
      await user.click(screen.getByRole('textbox', { name: 'Message' }))
      await user.click(screen.getByRole('button', { name: 'Send' }))

      await vi.waitFor(() => expect(name).toHaveFocus())
      expect(name).toHaveAccessibleDescription('Enter your name')
    })

    // The message is the field's description, so a screen reader reads it
    // out with the field's name.
    it("shows each field's message with it, and marks it invalid", async () => {
      const user = userEvent.setup()
      renderOfferForm(
        actionReturning({
          name: 'Enter your name',
          email: 'Enter your email address',
          message: 'Write your message',
        }),
      )

      await user.click(screen.getByRole('button', { name: 'Send' }))

      const name = screen.getByRole('textbox', { name: 'Name' })
      expect(name).toHaveAttribute('aria-invalid', 'true')
      expect(name).toHaveAccessibleDescription('Enter your name')
      const email = screen.getByRole('textbox', { name: 'Email' })
      expect(email).toHaveAttribute('aria-invalid', 'true')
      expect(email).toHaveAccessibleDescription('Enter your email address')
      const message = screen.getByRole('textbox', { name: 'Message' })
      expect(message).toHaveAttribute('aria-invalid', 'true')
      expect(message).toHaveAccessibleDescription('Write your message')
    })

    it('leaves the fields without a message as they were', async () => {
      const user = userEvent.setup()
      renderOfferForm(actionReturning({ email: 'Enter your email address' }))

      await user.click(screen.getByRole('button', { name: 'Send' }))

      for (const name of ['Name', 'Message']) {
        const field = screen.getByRole('textbox', { name })
        expect(field).not.toHaveAttribute('aria-invalid')
        expect(field).not.toHaveAccessibleDescription()
      }
    })

    // So the visitor only has to put right what's wrong.
    it('keeps what the visitor typed', async () => {
      const user = userEvent.setup()
      renderOfferForm(
        actionReturning({
          email: 'Enter an email address like name@example.com',
        }),
      )

      await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ada')
      await user.type(screen.getByRole('textbox', { name: 'Email' }), 'ada@')
      await user.type(
        screen.getByRole('textbox', { name: 'Message' }),
        'Would you take £400?',
      )
      await user.click(screen.getByRole('button', { name: 'Send' }))

      await screen.findByText('Enter an email address like name@example.com')
      expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada')
      expect(screen.getByRole('textbox', { name: 'Email' })).toHaveValue('ada@')
      expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue(
        'Would you take £400?',
      )
    })
  })

  // The message has no role or name to find it by, so it's found by its text.
  describe("when the offer can't be sent", () => {
    // A screen reader then reads it out, so the visitor knows the offer
    // wasn't sent.
    it('shows the message and moves focus to it', async () => {
      const user = userEvent.setup()
      renderOfferForm(actionNotSent(notSent))

      await user.click(screen.getByRole('button', { name: 'Send' }))

      expect(await screen.findByText(notSent)).toHaveFocus()
    })

    // A second failure is still news to the visitor.
    it('moves focus there again each time the form is sent', async () => {
      const user = userEvent.setup()
      renderOfferForm(actionNotSent(notSent))

      await user.click(screen.getByRole('button', { name: 'Send' }))
      await screen.findByText(notSent)
      await user.click(screen.getByRole('textbox', { name: 'Message' }))
      await user.click(screen.getByRole('button', { name: 'Send' }))

      await vi.waitFor(() => expect(screen.getByText(notSent)).toHaveFocus())
    })

    // So the visitor can send it again as it was.
    it('keeps what the visitor typed, with no field marked invalid', async () => {
      const user = userEvent.setup()
      renderOfferForm(actionNotSent(notSent))

      await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Ada')
      await user.click(screen.getByRole('button', { name: 'Send' }))

      await screen.findByText(notSent)
      const name = screen.getByRole('textbox', { name: 'Name' })
      expect(name).toHaveValue('Ada')
      expect(name).not.toHaveAttribute('aria-invalid')
    })
  })
})
