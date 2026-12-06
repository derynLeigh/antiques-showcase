import { describe, expect, it } from 'vitest'

import { checkOffer } from '@/lib/offer'

// What the offer form sends: each field's value under its name.
function formData(fields: Record<string, string>) {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) data.append(name, value)
  return data
}

const filledIn = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  message: 'Would you take £400 for the tea caddy?',
}

describe('checkOffer', () => {
  describe('when every field is filled in', () => {
    it('returns the offer', () => {
      expect(checkOffer(formData(filledIn))).toEqual({
        ok: true,
        offer: filledIn,
      })
    })

    // A stray space from copying and pasting shouldn't end up in the email.
    it('trims spaces from the start and end of each field', () => {
      const check = checkOffer(
        formData({
          name: '  Ada Lovelace ',
          email: ' ada@example.com  ',
          message: '\n Would you take £400 for the tea caddy?\n',
        }),
      )

      expect(check).toEqual({ ok: true, offer: filledIn })
    })
  })

  describe('when the name is missing', () => {
    it('asks for it', () => {
      expect(checkOffer(formData({ ...filledIn, name: '' }))).toEqual({
        ok: false,
        errors: { name: 'Enter your name' },
      })
    })

    it('counts spaces alone as missing', () => {
      expect(checkOffer(formData({ ...filledIn, name: '   ' }))).toEqual({
        ok: false,
        errors: { name: 'Enter your name' },
      })
    })
  })

  describe('when the email address is missing', () => {
    it('asks for it', () => {
      expect(checkOffer(formData({ ...filledIn, email: ' ' }))).toEqual({
        ok: false,
        errors: { email: 'Enter your email address' },
      })
    })
  })

  // The curator replies to this address, so one that can't work is caught
  // here, while the visitor can still put it right.
  describe("when the email address isn't one", () => {
    it.each(['ada', 'ada@', '@example.com', 'ada@example', 'ada @example.com'])(
      'asks for one like name@example.com, given %j',
      (email) => {
        expect(checkOffer(formData({ ...filledIn, email }))).toEqual({
          ok: false,
          errors: { email: 'Enter an email address like name@example.com' },
        })
      },
    )
  })

  describe('when the message is missing', () => {
    it('asks for it', () => {
      expect(checkOffer(formData({ ...filledIn, message: '\n ' }))).toEqual({
        ok: false,
        errors: { message: 'Write your message' },
      })
    })
  })

  // So the visitor can put everything right in one go.
  describe('when everything is missing', () => {
    it('asks for each field', () => {
      expect(
        checkOffer(formData({ name: '', email: '', message: '' })),
      ).toEqual({
        ok: false,
        errors: {
          name: 'Enter your name',
          email: 'Enter your email address',
          message: 'Write your message',
        },
      })
    })

    // Only something other than the form, such as a bot, sends no fields.
    it('treats fields that were never sent as missing', () => {
      expect(checkOffer(new FormData())).toEqual({
        ok: false,
        errors: {
          name: 'Enter your name',
          email: 'Enter your email address',
          message: 'Write your message',
        },
      })
    })
  })

  // Form data can hold files as well as text, and String() would turn a file
  // into "[object File]", which looks filled in. Our form only sends text, so
  // a file comes from something else, such as a bot.
  describe('when files are sent instead of text', () => {
    it('treats them as missing', () => {
      const data = formData({ email: 'ada@example.com' })
      data.append('name', new File([], 'name.txt'))
      data.append('message', new File([], 'message.txt'))

      expect(checkOffer(data)).toEqual({
        ok: false,
        errors: { name: 'Enter your name', message: 'Write your message' },
      })
    })
  })
})
