import { expect, test, type Page } from '@playwright/test'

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
