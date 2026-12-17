import { expect, test, type Locator, type Page } from '@playwright/test'

import { contrastWithBackground } from './contrast'

// Collects anything the browser reports as an error while a test runs: script
// errors on the page, and console errors (such as a failed image or script).
// Vercel's analytics script only exists on Vercel, so its 404 here is
// expected and left out.
function watchForErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    if (message.location().url.includes('/_vercel/insights/')) return
    errors.push(message.text())
  })
  return errors
}

test.describe('home page', () => {
  test('loads with its heading and no errors', async ({ page }) => {
    const errors = watchForErrors(page)

    const response = await page.goto('/')

    expect(response?.ok()).toBe(true)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(errors).toEqual([])
  })
})

// React attaches its event handlers once the page's JavaScript has run
// (hydration). Until then a click or a wheel does nothing, so a test that
// uses one on a component with its own handlers waits for this first. React
// marks each element it has taken over with a property whose name starts
// __reactFiber, the only sign of it from outside.
async function waitForReact(element: Locator) {
  await expect
    .poll(() =>
      element.evaluate((node) =>
        Object.keys(node).some((key) => key.startsWith('__reactFiber')),
      ),
    )
    .toBe(true)
}

// The smoke build copies the fixture pieces in under smoke- names.
const teaCaddy = {
  path: '/collection/smoke-georgian-tea-caddy',
  title: 'Georgian silver tea caddy',
  photo: 'Oval silver tea caddy with a domed lid, on a linen backdrop',
  made: 'c. 1784',
  story: 'Tea was precious enough to keep under lock and key.',
}
const connie = {
  path: '/collection/smoke-connie',
  title: "Lockheed Constellation 'Connie' shop display model",
  made: '1950s',
  // Three photos, wider together than the row on a phone and a desktop.
  photos: [
    'Silver model airliner with four propellers, on its stand',
    "Close-up of the model airliner's triple tail fins",
    "The chrome stand, with the maker's plate on its base",
  ],
}

test.describe('collection page', () => {
  // On a phone the navigation is behind the Menu button.
  test('is reached from the main navigation', async ({ page, isMobile }) => {
    const errors = watchForErrors(page)
    await page.goto('/')

    if (isMobile) await page.getByRole('button', { name: 'Menu' }).click()
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Collection' })
      .click()

    await expect(page).toHaveURL('/collection')
    await expect(
      page.getByRole('heading', { level: 1, name: 'The collection' }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })

  // The click lands where a visitor would tap: the middle of the photo. The
  // card's link covers the whole card, so the tap goes to the link, as long
  // as the photo sits below it (see the collection page).
  test("lists the pieces, and a card's photo opens its piece", async ({
    page,
  }) => {
    const errors = watchForErrors(page)
    await page.goto('/collection')

    const cards = page.getByRole('article')
    await expect(cards.filter({ hasText: teaCaddy.title })).toHaveCount(1)
    await expect(cards.filter({ hasText: connie.title })).toHaveCount(1)

    const photo = page.getByRole('img', { name: teaCaddy.photo })
    await photo.scrollIntoViewIfNeeded()
    const box = await photo.boundingBox()
    if (!box) throw new Error("The tea caddy's photo isn't on screen")
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)

    await expect(page).toHaveURL(teaCaddy.path)
    await expect(
      page.getByRole('heading', { level: 1, name: teaCaddy.title }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })
})

test.describe('piece page', () => {
  // A photo that fails to load still shows its alt text, so the test checks
  // the browser actually decoded an image for it.
  test('shows the title, date made, photo and story', async ({ page }) => {
    const errors = watchForErrors(page)

    const response = await page.goto(teaCaddy.path)

    expect(response?.ok()).toBe(true)
    await expect(
      page.getByRole('heading', { level: 1, name: teaCaddy.title }),
    ).toBeVisible()
    await expect(page.getByText(teaCaddy.made, { exact: true })).toBeVisible()
    const photo = page.getByRole('img', { name: teaCaddy.photo })
    await expect(photo).toBeVisible()
    await expect
      .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
    await expect(page.getByText(teaCaddy.story)).toBeVisible()
    expect(errors).toEqual([])
  })

  // Chat apps and social sites read the preview photo from the page's og:image
  // tags, then fetch it. Its address is on the site's own domain, which isn't
  // this test server, so the test asks this server for the same path. The
  // fixture photos are smaller than the 1200 pixels the address asks for, so
  // this also checks the optimiser serves them at their own size, as stated.
  test('gives link previews a photo that loads at the size it states', async ({
    page,
  }) => {
    await page.goto(teaCaddy.path)

    // Meta tags have no role or name, so they're found by their property.
    const tag = (property: string) =>
      page.locator(`meta[property="${property}"]`).getAttribute('content')
    const address = new URL((await tag('og:image')) ?? '')
    const photo = address.pathname + address.search
    const stated = {
      width: Number(await tag('og:image:width')),
      height: Number(await tag('og:image:height')),
    }

    const response = await page.request.get(photo)

    expect(response.ok()).toBe(true)
    expect(response.headers()['content-type']).toMatch(/^image\//)
    const served = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return { width: image.naturalWidth, height: image.naturalHeight }
    }, photo)
    expect(served).toEqual(stated)
    expect(stated.width).toBeGreaterThan(0)
  })
})

// Safari's Tab moves only between links and form fields, skipping buttons,
// unless its Press Tab to highlight each item setting is on. That's true of
// every button on every site, so the Tab tests run in Chrome only.
const safariTabSkipsButtons =
  "Safari's Tab skips buttons unless the visitor turns that on"

// The row scrolls sideways inside the page, which only a real browser lays
// out and scrolls.
test.describe('photo row', () => {
  test('moves on with Next photos', async ({ page }) => {
    const errors = watchForErrors(page)
    await page.goto(connie.path)
    const row = page.getByRole('region', { name: 'Photos' })
    await waitForReact(row)

    await page.getByRole('button', { name: 'Next photos' }).click()

    await expect
      .poll(() => row.evaluate((element) => element.scrollLeft))
      .toBeGreaterThan(0)
    await expect(
      page.getByRole('button', { name: 'Previous photos' }),
    ).toBeEnabled()
    expect(errors).toEqual([])
  })

  // All but the first photo load only as they near view, so each is scrolled
  // to before checking the browser decoded it. A photo that fails to load
  // still shows its alt text, so being visible isn't enough.
  test('loads every photo once it is scrolled to', async ({ page }) => {
    const errors = watchForErrors(page)
    await page.goto(connie.path)

    for (const name of connie.photos) {
      const photo = page.getByRole('img', { name })
      await photo.scrollIntoViewIfNeeded()

      await expect
        .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0)
    }
    expect(errors).toEqual([])
  })

  // A row that caught the mouse wheel would trap a visitor scrolling down the
  // page with the pointer over the photos. With less motion asked for, the
  // row jumps rather than glides, so a scroll it shouldn't make shows at once.
  test.describe('with less motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('lets the mouse wheel scroll the page, not the row', async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, 'A phone has no mouse wheel')
      await page.goto(connie.path)
      const row = page.getByRole('region', { name: 'Photos' })
      await waitForReact(row)
      await row.hover()

      await page.mouse.wheel(0, 300)

      await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeGreaterThan(0)
      expect(await row.evaluate((element) => element.scrollLeft)).toBe(0)
    })
  })

  // A browser drops focus from a button that switches itself off, which
  // would send a keyboard user back to the top of the page. So reaching an
  // end with the keyboard moves focus to the other button. With less motion
  // asked for, each press scrolls the row at once.
  test.describe('with the keyboard and less motion', () => {
    test.use({ reducedMotion: 'reduce' })

    test('moves focus to the other button at each end', async ({
      page,
      isMobile,
    }) => {
      test.skip(isMobile, safariTabSkipsButtons)
      await page.goto(connie.path)
      const previous = page.getByRole('button', { name: 'Previous photos' })
      const next = page.getByRole('button', { name: 'Next photos' })
      await waitForReact(next)
      await next.focus()

      while (await next.isEnabled()) await page.keyboard.press('Enter')
      await expect(previous).toBeFocused()
      while (await previous.isEnabled()) await page.keyboard.press('Enter')

      await expect(next).toBeFocused()
    })
  })

  // Each photo is a button, so Tab reaches the first photo in the row.
  test('lets Tab reach its first photo', async ({ page, isMobile }) => {
    test.skip(isMobile, safariTabSkipsButtons)
    await page.goto(connie.path)
    const firstPhoto = page.getByRole('button', { name: connie.photos[0] })

    for (let presses = 0; presses < 20; presses++) {
      await page.keyboard.press('Tab')
      if (
        await firstPhoto.evaluate(
          (element) => element === document.activeElement,
        )
      )
        break
    }

    await expect(firstPhoto).toBeFocused()
  })

  // The buttons are in the page as built, before the browser has measured
  // the row, so on most screens they don't pop in after it loads. Without
  // JavaScript the page is as built.
  test.describe('before the row is measured', () => {
    test.use({ javaScriptEnabled: false })

    test('shows the Previous photos and Next photos buttons', async ({
      page,
    }) => {
      await page.goto(connie.path)

      await expect(
        page.getByRole('button', { name: 'Previous photos' }),
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: 'Next photos' }),
      ).toBeVisible()
    })
  })

  // The date and title sit on the white panel, or zinc-900 in dark mode,
  // below the photos.
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`in ${colorScheme} mode`, () => {
      test.use({ colorScheme })

      test('the date and title beneath it have enough contrast to read', async ({
        page,
      }) => {
        await page.goto(connie.path)

        const title = page.getByRole('heading', {
          level: 1,
          name: connie.title,
        })
        const made = page.getByText(connie.made, { exact: true })
        await title.scrollIntoViewIfNeeded()

        expect(await contrastWithBackground(title)).toBeGreaterThanOrEqual(4.5)
        expect(await contrastWithBackground(made)).toBeGreaterThanOrEqual(4.5)
      })
    })
  }
})

// Pressing a photo in the row opens it large in a dialog, built on Headless
// UI's Dialog. Focus, scroll locking and clicks outside only happen in a real
// browser.
test.describe('enlarged view', () => {
  // The dialog's own box has no size, since everything in it is fixed in
  // place, so Playwright counts it as hidden. What a visitor sees is its
  // photo, so that's what's checked.
  async function expectShowing(page: Page, place: string, photo: string) {
    await expect(
      page
        .getByRole('dialog', { name: place })
        .getByRole('img', { name: photo }),
    ).toBeVisible()
  }

  // Waits for React, then opens a photo in the row by clicking it.
  async function openPhoto(page: Page, name: string) {
    await page.goto(connie.path)
    await waitForReact(page.getByRole('region', { name: 'Photos' }))
    const photo = page.getByRole('button', { name })
    await photo.click()
    return photo
  }

  test('opens a photo, moves on with Next photo and closes with Close', async ({
    page,
  }) => {
    const errors = watchForErrors(page)

    const opener = await openPhoto(page, connie.photos[1])

    await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
    const large = page.getByRole('dialog').getByRole('img')
    await expect
      .poll(() => large.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Next photo' }).click()
    await expectShowing(page, 'Photo 3 of 3', connie.photos[2])
    await expect(
      page.getByRole('button', { name: 'Next photo' }),
    ).toBeDisabled()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(opener).toBeFocused()
    expect(errors).toEqual([])
  })

  // The keyboard route: Tab to a photo, Enter to open it, the arrow keys to
  // move, Esc to close.
  test('opens with Enter, moves with the arrow keys and closes with Esc', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, safariTabSkipsButtons)
    await page.goto(connie.path)
    const first = page.getByRole('button', { name: connie.photos[0] })
    await waitForReact(first)
    for (let presses = 0; presses < 20; presses++) {
      await page.keyboard.press('Tab')
      if (await first.evaluate((element) => element === document.activeElement))
        break
    }

    await page.keyboard.press('Enter')
    await expectShowing(page, 'Photo 1 of 3', connie.photos[0])
    await page.keyboard.press('ArrowRight')
    await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
    await page.keyboard.press('ArrowLeft')
    await expectShowing(page, 'Photo 1 of 3', connie.photos[0])
    await page.keyboard.press('Escape')

    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(first).toBeFocused()
  })

  // As in the row, reaching the first or last photo with the keyboard moves
  // focus to the other button rather than losing it.
  test('moves focus to the other button at the first and last photo', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, safariTabSkipsButtons)
    await openPhoto(page, connie.photos[1])
    const previous = page.getByRole('button', { name: 'Previous photo' })
    const next = page.getByRole('button', { name: 'Next photo' })
    await next.focus()

    await page.keyboard.press('Enter')
    await expectShowing(page, 'Photo 3 of 3', connie.photos[2])
    await expect(previous).toBeFocused()
    await page.keyboard.press('Enter')
    await page.keyboard.press('Enter')
    await expectShowing(page, 'Photo 1 of 3', connie.photos[0])

    await expect(next).toBeFocused()
  })

  // The corner of the screen is on the dimmed page, outside the photo.
  test('closes with a click on the dimmed page outside the photo', async ({
    page,
  }) => {
    await openPhoto(page, connie.photos[0])
    await expectShowing(page, 'Photo 1 of 3', connie.photos[0])

    await page.mouse.click(5, 5)

    await expect(page.getByRole('dialog')).toHaveCount(0)
  })

  // Tab cycles through the dialog's buttons without reaching the page behind.
  test('keeps focus inside while it is open', async ({ page, isMobile }) => {
    test.skip(isMobile, safariTabSkipsButtons)
    await openPhoto(page, connie.photos[1])
    await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
    const dialog = page.getByRole('dialog')

    for (let presses = 0; presses < 6; presses++) {
      await page.keyboard.press('Tab')
      expect(
        await dialog.evaluate((element) =>
          element.contains(document.activeElement),
        ),
      ).toBe(true)
    }
  })

  test("doesn't let the page behind scroll", async ({ page, isMobile }) => {
    test.skip(isMobile, 'A phone has no mouse wheel')
    await openPhoto(page, connie.photos[0])
    await expectShowing(page, 'Photo 1 of 3', connie.photos[0])

    await page.mouse.move(5, 5)
    await page.mouse.wheel(0, 400)

    // Long enough for a scroll to have happened, if it was going to.
    await page.waitForTimeout(300)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)
  })

  // On a phone on its side, the photo at three-quarters of the screen's
  // height, with its place and Close above and the buttons below, is taller
  // than the screen. The page behind is locked, so the view itself must
  // scroll for the buttons to be seen whole. The wheel scrolls it to its end.
  // (Playwright would click a button with only a sliver on screen, so the
  // test checks it fits.) Connie's tail photo is 1200 by 800 so that it shows
  // at full size; the other fixture photos are too small to fill the screen.
  test.describe('on a phone on its side', () => {
    test.use({ viewport: { width: 844, height: 390 } })

    test('lets the buttons below the photo be scrolled fully into view', async ({
      page,
      isMobile,
    }) => {
      test.skip(
        isMobile,
        'A phone has no mouse wheel, and Safari already fits the view here',
      )
      await openPhoto(page, connie.photos[1])
      await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
      await page.getByRole('dialog').getByRole('img').hover()

      await page.mouse.wheel(0, 500)

      await expect(
        page.getByRole('button', { name: 'Next photo' }),
      ).toBeInViewport({ ratio: 1 })
    })
  })

  // On a narrow phone a large photo is shrunk to the screen's width less 1rem
  // each side, rather than holding the view open wider than the screen,
  // which would crop the photo and push Close off the edge. Connie's tail
  // photo is 1200 by 800, so it's far wider than the screen at full size.
  test.describe('on a narrow phone', () => {
    test.use({ viewport: { width: 320, height: 640 } })

    test('fits the photo and Close on screen', async ({ page }) => {
      await openPhoto(page, connie.photos[1])

      await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
      await expect(page.getByRole('dialog').getByRole('img')).toBeInViewport({
        ratio: 1,
      })
      await expect(page.getByRole('button', { name: 'Close' })).toBeInViewport({
        ratio: 1,
      })
    })
  })

  // The place, and the buttons' text, sit on the dimmed page.
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`in ${colorScheme} mode`, () => {
      test.use({ colorScheme })

      test('its place and buttons have enough contrast to read', async ({
        page,
      }) => {
        await openPhoto(page, connie.photos[1])
        await expectShowing(page, 'Photo 2 of 3', connie.photos[1])
        const dialog = page.getByRole('dialog')

        for (const text of [
          dialog.getByText('of 3'),
          dialog.getByRole('button', { name: 'Close' }),
          dialog.getByRole('button', { name: 'Next photo' }),
        ]) {
          expect(await contrastWithBackground(text)).toBeGreaterThanOrEqual(4.5)
        }
      })
    })
  }
})

// The tea caddy fixture is open to offers and Connie isn't.
test.describe('offer page', () => {
  test("is reached from the piece page's offer button", async ({ page }) => {
    const errors = watchForErrors(page)
    await page.goto(teaCaddy.path)

    await page
      .getByRole('link', { name: 'Make an offer or ask a question' })
      .click()

    await expect(page).toHaveURL(`${teaCaddy.path}/offer`)
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Make an offer or ask a question',
      }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: teaCaddy.title }),
    ).toHaveAttribute('href', teaCaddy.path)
    expect(errors).toEqual([])
  })

  // Sending goes to the server and back, which only a real build does. React
  // clears a form after sending, so this also checks the name typed is kept.
  // Focus moves to the first field to put right, so a screen reader reads out
  // its message.
  test('shows what to put right, keeping what was typed', async ({ page }) => {
    const errors = watchForErrors(page)
    await page.goto(`${teaCaddy.path}/offer`)

    await page.getByRole('textbox', { name: 'Name' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@')
    await page.getByRole('button', { name: 'Send' }).click()

    const email = page.getByRole('textbox', { name: 'Email' })
    await expect(email).toHaveAccessibleDescription(
      'Enter an email address like name@example.com',
    )
    await expect(email).toHaveValue('ada@')
    await expect(email).toBeFocused()
    await expect(
      page.getByRole('textbox', { name: 'Message' }),
    ).toHaveAccessibleDescription('Write your message')
    const name = page.getByRole('textbox', { name: 'Name' })
    await expect(name).toHaveValue('Ada')
    await expect(name).not.toHaveAttribute('aria-invalid')
    expect(errors).toEqual([])
  })

  test('has a Cancel link back to the piece', async ({ page }) => {
    await page.goto(`${teaCaddy.path}/offer`)

    await page.getByRole('link', { name: 'Cancel' }).click()

    await expect(page).toHaveURL(teaCaddy.path)
    await expect(
      page.getByRole('heading', { level: 1, name: teaCaddy.title }),
    ).toBeVisible()
  })

  // Built only for pieces open to offers, so any other is a 404 straight away.
  test("isn't there for a piece not open to offers", async ({ page }) => {
    await page.goto(connie.path)
    await expect(
      page.getByRole('heading', { level: 1, name: connie.title }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Make an offer or ask a question' }),
    ).toHaveCount(0)

    const response = await page.goto(`${connie.path}/offer`)

    expect(response?.status()).toBe(404)
  })
})

// Where an offer that checks out goes. The redirect comes from the server
// action, so only a real build shows the visitor arriving here.
test.describe('message sent page', () => {
  test('is where an offer that checks out goes, with a way back to the piece', async ({
    page,
  }) => {
    const errors = watchForErrors(page)
    await page.goto(`${teaCaddy.path}/offer`)

    await page.getByRole('textbox', { name: 'Name' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com')
    await page
      .getByRole('textbox', { name: 'Message' })
      .fill('Is the caddy still for sale?')
    await page.getByRole('button', { name: 'Send' }).click()

    await expect(page).toHaveURL(`${teaCaddy.path}/offer/sent`)
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Thank you, your message has been sent',
      }),
    ).toBeVisible()
    await expect(page).toHaveTitle(
      `Message sent: ${teaCaddy.title} - Site Name`,
    )

    await page.getByRole('link', { name: `Back to ${teaCaddy.title}` }).click()

    await expect(page).toHaveURL(teaCaddy.path)
    await expect(
      page.getByRole('heading', { level: 1, name: teaCaddy.title }),
    ).toBeVisible()
    expect(errors).toEqual([])
  })

  // Built only for pieces open to offers, as the offer page is.
  test("isn't there for a piece not open to offers", async ({ page }) => {
    const response = await page.goto(`${connie.path}/offer/sent`)

    expect(response?.status()).toBe(404)
  })

  // The text sits on the white panel, or zinc-900 in dark mode, and the
  // buttons' text on their own backgrounds.
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`in ${colorScheme} mode`, () => {
      test.use({ colorScheme })

      test('its text and links have enough contrast to read', async ({
        page,
      }) => {
        await page.goto(`${teaCaddy.path}/offer/sent`)

        for (const text of [
          page.getByRole('link', { name: teaCaddy.title, exact: true }),
          page.getByRole('heading', {
            level: 1,
            name: 'Thank you, your message has been sent',
          }),
          page.getByText('We read every message ourselves'),
          page.getByRole('link', { name: `Back to ${teaCaddy.title}` }),
          page.getByRole('link', { name: 'See the rest of the collection' }),
        ]) {
          await text.scrollIntoViewIfNeeded()
          expect(await contrastWithBackground(text)).toBeGreaterThanOrEqual(4.5)
        }
      })
    })
  }
})

// Sending goes through the site's server to a stand-in for Resend, started
// with the site (see scripts/resend-stand-in.mjs). It keeps each email, and
// refuses one whose message contains its refusal phrase.
test.describe('sending an offer', () => {
  const standIn = 'http://localhost:3101/emails'
  // The same phrase as in scripts/resend-stand-in.mjs.
  const refusedPhrase = 'Please refuse this email'
  const notSent =
    "Sorry, your message couldn't be sent. Please try again in a few minutes."

  // Tests run at the same time, in two browsers, so each message is made
  // unique to find its own email among the stand-in's.
  function uniqueMessage(text: string) {
    return `${text} (${test.info().project.name}, ${test.info().testId}, ${Date.now()})`
  }

  async function sendOffer(page: Page, message: string) {
    await page.goto(`${teaCaddy.path}/offer`)
    await page.getByRole('textbox', { name: 'Name' }).fill('Ada')
    await page.getByRole('textbox', { name: 'Email' }).fill('ada@example.com')
    await page.getByRole('textbox', { name: 'Message' }).fill(message)
    await page.getByRole('button', { name: 'Send' }).click()
  }

  test('emails it to the inbox, naming the piece, with replies going to the visitor', async ({
    page,
    request,
  }) => {
    const message = uniqueMessage('Is the caddy still for sale?')

    await sendOffer(page, message)

    await expect(page).toHaveURL(`${teaCaddy.path}/offer/sent`)
    const emails: Record<string, unknown>[] = await (
      await request.get(standIn)
    ).json()
    const email = emails.find((sent) => String(sent.text).includes(message))
    expect(email).toMatchObject({
      from: 'Barn Owl Antiques <offers@barnowlantiques.com>',
      to: ['inbox@example.com'],
      reply_to: 'ada@example.com',
      subject: `Offer or question: ${teaCaddy.title}`,
    })
    // The site's address depends on where it's built, so only the path is
    // checked.
    expect(email?.text).toContain(`${teaCaddy.path}\n`)
    expect(email?.text).toContain('From: Ada <ada@example.com>')
  })

  // The visitor learns it wasn't sent, and can send it again as it was.
  test("keeps the visitor on the form when it can't be sent", async ({
    page,
  }) => {
    const errors = watchForErrors(page)
    const message = uniqueMessage(refusedPhrase)

    await sendOffer(page, message)

    await expect(page.getByText(notSent)).toBeFocused()
    await expect(page).toHaveURL(`${teaCaddy.path}/offer`)
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Ada')
    await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue(
      message,
    )
    expect(errors).toEqual([])
  })

  // A trap for bots: the server emails no one when it's filled in.
  test.describe('the trap field', () => {
    // Found by its name, as it's hidden from screen readers and so has no
    // role to find it by.
    const trap = (page: Page) => page.locator('[name="leave_blank"]')

    // Visible to a bot, which skips fields that are hidden outright, but off
    // the screen, where scrolling to it can't bring it into view. Its label
    // too.
    test("is there for bots, but can't be seen", async ({ page }) => {
      await page.goto(`${teaCaddy.path}/offer`)

      await trap(page).scrollIntoViewIfNeeded()

      await expect(trap(page)).toBeVisible()
      await expect(trap(page)).not.toBeInViewport()
      // Its label, for anyone who sees the page without the stylesheet, is
      // off the screen with it.
      const label = page.getByText('Leave this field empty')
      await expect(label).toBeAttached()
      await label.scrollIntoViewIfNeeded()
      await expect(label).not.toBeInViewport()
    })

    // The bot goes where a sent offer would, so it can't tell it was caught.
    test('filled in, goes to the confirmation page, emailing no one', async ({
      page,
      request,
    }) => {
      const message = uniqueMessage('Cheap watches here')
      await page.goto(`${teaCaddy.path}/offer`)
      await page.getByRole('textbox', { name: 'Name' }).fill('Bot')
      await page.getByRole('textbox', { name: 'Email' }).fill('bot@example.com')
      await page.getByRole('textbox', { name: 'Message' }).fill(message)
      await trap(page).fill('https://spam.example.com')

      await page.getByRole('button', { name: 'Send' }).click()

      await expect(page).toHaveURL(`${teaCaddy.path}/offer/sent`)
      const emails: Record<string, unknown>[] = await (
        await request.get(standIn)
      ).json()
      expect(emails.map((sent) => String(sent.text))).not.toContainEqual(
        expect.stringContaining(message),
      )
    })
  })

  // The message sits on the white panel, or zinc-900 in dark mode.
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`in ${colorScheme} mode`, () => {
      test.use({ colorScheme })

      test("the message that it couldn't be sent has enough contrast to read", async ({
        page,
      }) => {
        await sendOffer(page, uniqueMessage(refusedPhrase))

        const shown = page.getByText(notSent)
        await expect(shown).toBeFocused()
        expect(await contrastWithBackground(shown)).toBeGreaterThanOrEqual(4.5)
      })
    })
  }
})

test.describe('main navigation', () => {
  test.use({ colorScheme: 'light' })

  // The current page's link is coloured to stand out, and it shows on every
  // page, so a pale colour there is the easiest to miss.
  test("the current page's link has enough contrast to read", async ({
    page,
    isMobile,
  }) => {
    test.skip(
      isMobile,
      "On a phone the links are in the Menu, in the page's own text colour",
    )
    await page.goto('/collection')

    const link = page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Collection' })

    await expect(link).toHaveAttribute('aria-current', 'page')
    expect(await contrastWithBackground(link)).toBeGreaterThanOrEqual(4.5)
  })
})

// Vercel Web Analytics adds its script in the browser after the page loads,
// so it isn't in the built HTML. Here the request gets a 404, as the script
// only exists on Vercel: the test checks the site asks for it.
test.describe('analytics', () => {
  test("requests Vercel's analytics script", async ({ page }) => {
    const analyticsScript = page.waitForRequest((request) =>
      request.url().endsWith('/_vercel/insights/script.js'),
    )

    await page.goto('/')

    await expect(analyticsScript).resolves.toBeTruthy()
  })
})
