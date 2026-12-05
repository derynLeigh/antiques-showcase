import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { OfferForm } from '@/components/OfferForm'

// Each field's name is the key its value is sent under, so the checks and the
// email can read it. The autocomplete hints let phones and browsers fill in
// the visitor's name and email address for them.
describe('OfferForm', () => {
  it('has a Name field that browsers can fill in', () => {
    render(<OfferForm slug="georgian-tea-caddy" />)

    const field = screen.getByRole('textbox', { name: 'Name' })

    expect(field).toHaveAttribute('name', 'name')
    expect(field).toHaveAttribute('autocomplete', 'name')
  })

  // type="email" gives phones a keyboard with @ on it.
  it('has an Email field that browsers can fill in', () => {
    render(<OfferForm slug="georgian-tea-caddy" />)

    const field = screen.getByRole('textbox', { name: 'Email' })

    expect(field).toHaveAttribute('name', 'email')
    expect(field).toHaveAttribute('type', 'email')
    expect(field).toHaveAttribute('autocomplete', 'email')
  })

  // A multi-line box, as an offer or question may run to a few sentences.
  it('has a multi-line Message field', () => {
    render(<OfferForm slug="georgian-tea-caddy" />)

    const field = screen.getByRole('textbox', { name: 'Message' })

    expect(field.tagName).toBe('TEXTAREA')
    expect(field).toHaveAttribute('name', 'message')
  })

  it('has a Send button that submits the form', () => {
    render(<OfferForm slug="georgian-tea-caddy" />)

    expect(screen.getByRole('button', { name: 'Send' })).toHaveAttribute(
      'type',
      'submit',
    )
  })

  // A link rather than a button: nothing is sent, and the browser's back
  // button still works as the visitor expects.
  it('has a Cancel link back to the piece', () => {
    render(<OfferForm slug="georgian-tea-caddy" />)

    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/collection/georgian-tea-caddy',
    )
  })
})
