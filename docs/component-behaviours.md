# Component behaviours and what to test

Started as the plan for testing the Spotlight scaffold, and kept up to date as the work happens. Each component or module is listed with what it actually does, then sorted into three kinds of test:

- **Characterise:** template behaviour we're keeping. Write a test that pins down what it does today, so later refactors can't break it silently.
- **Drive:** behaviour that changes for the showcase. Write the failing test for the _new_ behaviour first, then change the code (red, green, refactor).
- **Skip:** styling, layout or pure markup where a test would only restate the class names.

Test levels:

- **Unit:** Vitest, pure functions, no DOM.
- **Component:** Vitest + React Testing Library in jsdom. Query by role and accessible name, the way a user or screen reader finds things.
- **End-to-end:** Playwright against `next build && next start` (not set up yet). For anything that needs a real browser: scrolling, real routing, CSS media queries, server routes.

Conventions (`src/components/Button.test.tsx` is the reference example):

- **Location:** colocate the test with the code it tests, named after it: `Button.tsx` → `Button.test.tsx` in the same folder. Vitest picks up `src/**/*.test.{ts,tsx}`.
- **Imports:** import the code under test through the `@/` alias.
- **`describe`:** the outer block is the exported name exactly (`Button`, `formatDate`). Nest a `describe` for each condition that changes the behaviour, written as a phrase that follows the name: `without an href`, `with an href`, `when disabled`.
- **`it`:** present tense, describing the behaviour someone can observe, with no "should": `renders a link to that href named by its content`, `calls onClick when clicked`. Read together they make a sentence: "Button, with an href, renders a link to that href…".
- **Queries:** `getByRole` with an accessible `name` first, then `getByLabelText` or `getByText`. Never query by class name or test ID. Use `queryBy…` only to show that something is absent.
- **Interaction:** use `userEvent.setup()` at the start of each test, not `fireEvent`.
- **What to test:** the behaviour that later work depends on, and the difference between similar cases (button versus link, not just "it renders"). Don't test styling.
- **Shape:** arrange, act, assert, with a blank line between each step.

## Where things stand (22 November 2026)

- **Characterised:** `Button`, `Card`, `Container`, `SimpleLayout`, `Footer`, `Header` (navigation, mobile menu, theme toggle and link home) and the not-found page.
- **Driven, test-first:**
  - the piece content model and repository (`src/lib/piece.ts`, `src/lib/pieces/`)
  - the piece page (`/collection/<slug>`, BOB-8)
  - the collection page (`/collection`, BOB-45)
  - Collection replacing Articles in the header and footer (BOB-46)
- **Removed in BOB-46:** the template's articles pages, `ArticleLayout`, `lib/articles.ts`, the home page's article list and the RSS feed.
- **Still to do:**
  - the header scroll refactor
  - `Providers`
  - Playwright
  - the piece page's photos, key facts, story and offer button
  - the home page's featured and recently added pieces
  - a pieces feed

---

## Shared components

### `Button` (`src/components/Button.tsx`)

What it does: renders a `<button>` when there's no `href`, and a Next `<Link>` when there is one. Two visual variants: `primary` (default) and `secondary`. Passes all other props through.

| Behaviour                                                           | Kind         | Level     |
| ------------------------------------------------------------------- | ------------ | --------- |
| Without `href`, renders a button you can find by role `button`      | Characterise | Component |
| With `href`, renders a link with that `href` (role `link`)          | Characterise | Component |
| Passes through props such as `type="submit"`, `disabled`, `onClick` | Characterise | Component |
| Clicking a button calls `onClick`                                   | Characterise | Component |
| Variant class names                                                 | Skip         |           |

Notes: this becomes the "Make an offer or ask a question" trigger, so the button/link split matters.

### `Card` and its parts (`src/components/Card.tsx`)

What it does: a compound component. `Card` renders as any element via `as`. `Card.Title` renders a heading (default `h2`) and wraps its text in `Card.Link` when given `href`. `Card.Link` makes the whole card clickable with an overlay span. `Card.Eyebrow` renders a small label (default `p`, often `time`) with an optional decorative bar. `Card.Cta` is a visual "Read article" prompt that is `aria-hidden`. `Card.Description` is a paragraph.

| Behaviour                                                                   | Kind                                                                    | Level     |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------- |
| `Card` renders as the element passed in `as` (for example `article`, `li`)  | Characterise                                                            | Component |
| `Card.Title` with `href` renders a heading containing a link to that `href` | Characterise                                                            | Component |
| `Card.Title` without `href` renders plain heading text, no link             | Characterise                                                            | Component |
| The card's accessible link name is the title text only                      | Characterise                                                            | Component |
| `Card.Cta` is hidden from assistive technology                              | Characterise                                                            | Component |
| `Card.Eyebrow` with `as="time"` keeps its `dateTime` attribute              | Characterise                                                            | Component |
| `Card.Eyebrow` with `decorate` adds a decorative bar                        | Skip: purely visual with no text, so a test could only query the markup |           |
| Hover and overlay styling                                                   | Skip                                                                    |           |

Notes: the collection page's cards (`src/app/collection/page.tsx`) are built from these.

### `Container`, `ContainerOuter`, `ContainerInner`

What it does: nested width-limiting `div`s. Forwards refs and extra props.

| Behaviour                                         | Kind         | Level                |
| ------------------------------------------------- | ------------ | -------------------- |
| Renders children (harness test already does this) | Characterise | Component            |
| Forwards a ref to the outer element               | Characterise | Component (optional) |
| Width and padding classes                         | Skip         |                      |

### `SimpleLayout`

What it does: page header with an `h1` title and intro paragraph; renders a children wrapper only when there are children.

| Behaviour                                             | Kind                                                                      | Level     |
| ----------------------------------------------------- | ------------------------------------------------------------------------- | --------- |
| Shows the title as the page's level-1 heading         | Characterise                                                              | Component |
| Shows the intro text                                  | Characterise                                                              | Component |
| Renders children after the title and intro            | Characterise                                                              | Component |
| Renders no spacing wrapper when there are no children | Skip: the wrapper only adds margin, so a test could only query the markup |           |

### `Section`

Now unused (it was only used by the removed Speaking and Uses pages). **Decision needed:** delete it, or keep it for "Our music" in Next. If kept: it labels a `<section>` with its `h2` via `aria-labelledby`, so `getByRole('region', { name })` should find it.

### `Prose`

Wraps MDX content in Tailwind Typography classes and passes props through. **Skip.** Nothing uses it since `ArticleLayout` was removed. The piece story (BOB-35) will render inside it, and that page's tests cover it.

### `SocialIcons`

Pure SVG. **Skip.** Accessible names come from the links that wrap them, which are tested where they're used.

---

## Site shell

### `Header` (`src/components/Header.tsx`)

The most complex component. Several behaviours bundled together:

#### Navigation

| Behaviour                                                    | Kind                                                                                                              | Level           |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------- |
| Desktop nav lists the site's pages as links                  | Drive: done. About and Collection (BOB-46)                                                                        | Component       |
| The link for the current page is marked active               | Drive: done. Adds `aria-current="page"`; before, "active" was only a colour class, which screen readers can't see | Component       |
| Mobile "Menu" button opens a panel containing the same links | Characterise                                                                                                      | Component       |
| "Close menu" closes the panel                                | Characterise                                                                                                      | Component       |
| Pressing Escape closes the panel                             | Characterise                                                                                                      | Component       |
| Choosing a link in the mobile panel closes it                | Characterise                                                                                                      | Component / e2e |

#### Theme toggle

| Behaviour                                                                      | Kind         | Level                                |
| ------------------------------------------------------------------------------ | ------------ | ------------------------------------ |
| Before mount, label is "Toggle theme" (avoids a hydration mismatch)            | Characterise | Component                            |
| After mount, label says which theme it will switch to ("Switch to dark theme") | Characterise | Component                            |
| Clicking it calls `setTheme` with the other theme                              | Characterise | Component, with `next-themes` mocked |
| The theme persists across reloads                                              | Characterise | End-to-end                           |

#### Avatar

| Behaviour                                                         | Kind                                                                | Level     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------- | --------- |
| Every page has exactly one link home, with accessible name "Home" | Characterise                                                        | Component |
| On the home page the avatar is large; elsewhere it is small       | Skip: only the size differs, so a test could only check class names |           |

#### Scroll-driven header and avatar animation

The `useEffect` calculates header height, margins and avatar scale from `window.scrollY` and writes CSS custom properties to `<html>`.

| Behaviour                                                                   | Kind                           | Level      |
| --------------------------------------------------------------------------- | ------------------------------ | ---------- |
| Avatar scales from 1 to 36/64 and shifts right as you scroll past the delay | Characterise after refactor    | Unit       |
| Header becomes fixed once you've scrolled past the avatar                   | Characterise after refactor    | Unit       |
| It looks right while scrolling                                              | Skip, or a single visual check | End-to-end |

**Architecture note:** the maths is pure, but it's trapped inside an effect that reads the DOM and writes CSS variables, so it can only be tested through jsdom, which has no layout. Extract it into pure functions, for example `avatarTransform(scrollY, downDelay)` and `headerStyles({ scrollY, top, height, downDelay, isInitial })`, that return values. Then the effect just reads the DOM, calls them and writes the results. This is the "functional core, imperative shell" pattern: unit tests cover the core, and the thin shell needs at most one end-to-end check. `clamp` comes out with them and gets its own unit tests.

### `Footer`

| Behaviour                            | Kind                                                            | Level     |
| ------------------------------------ | --------------------------------------------------------------- | --------- |
| Lists the same pages as the header   | Drive: done. About and Collection (BOB-46)                      | Component |
| Shows "© {current year} {site name}" | Characterise, with the system time fixed via `vi.setSystemTime` | Component |

Notes: the header and footer both read `siteNavigation` from `src/lib/navigation.ts`, so they always match.

### `Layout`

Composes the header, main content and footer. **Skip** at component level; one end-to-end smoke test ("every page renders a header, a main landmark and a footer") covers it.

### `Providers` (`src/app/providers.tsx`)

| Behaviour                                                                        | Kind         | Level                                                                            |
| -------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------- |
| Exposes the previous pathname through `AppContext` after navigation              | Characterise | Component, with `usePathname` mocked and the provider rerendered with a new path |
| On first render there is no previous pathname                                    | Characterise | Component                                                                        |
| `ThemeWatcher` switches to "system" when the chosen theme matches the OS setting | Characterise | Component, with `matchMedia` mocked (jsdom doesn't provide it)                   |

Notes: nothing reads `AppContext` since `ArticleLayout` was removed. Keep it if the piece page gets a "Go back" button. Otherwise delete it, and its tests aren't needed.

### Piece page (`src/app/collection/[slug]/page.tsx`)

Replaces the template's `ArticleLayout`, which was removed in BOB-46. Built test-first in BOB-8, with `@/lib/pieces` and `next/navigation` mocked.

| Behaviour                                                                                          | Kind                 | Level                           |
| -------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------- |
| Shows the title as the level-1 heading, and when it was made exactly as written                    | Drive: done (BOB-8)  | Component                       |
| An unknown slug shows the not-found page                                                           | Drive: done (BOB-8)  | Component                       |
| One page per piece is built ahead of time, and no others (`generateStaticParams`, `dynamicParams`) | Drive: done (BOB-8)  | Component, plus the smoke build |
| Tab title, description and link preview tags from the piece                                        | Drive: done (BOB-8)  | Component, plus the smoke build |
| Photos                                                                                             | **Drive** (BOB-19)   | Component                       |
| The photos come first, in a `PhotoRow`, with the date made and title beneath them (BOB-56)         | Drive: done (BOB-56) | Component                       |
| Key facts                                                                                          | **Drive** (BOB-21)   | Component                       |
| The story, rendered inside `Prose`                                                                 | **Drive** (BOB-35)   | Component                       |
| Link preview photo                                                                                 | **Drive** (BOB-24)   | Component                       |
| Offer button                                                                                       | **Drive**            | Component                       |

This is where most of the showcase's new behaviour is test-driven.

### `PhotoRow` (`src/components/PhotoRow.tsx`)

What it does: a piece's photos in one row, in the curator's order, that scrolls sideways. Built test-first in BOB-56. The row spans the white panel; the text below it keeps to the reading width. Every photo is the same height (16rem on a phone, so the next photo peeks in, 20rem from 640px and 28rem from 1024px) and as wide as its shape makes it. Previous photos and Next photos buttons move it a whole visible width at a time. Each photo is a button that opens it in the enlarged view, `PhotoViewer` (BOB-57).

| Behaviour                                                                                                                                                                                                | Kind                 | Level                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------ |
| Is a region named Photos                                                                                                                                                                                 | Drive: done (BOB-56) | Component                            |
| Each photo is a button named by its alt text, and Tab moves from photo to photo                                                                                                                          | Drive: done (BOB-57) | Component, plus end-to-end           |
| A photo Tab reaches is brought fully into view, moving the row no further than it must                                                                                                                   | Drive: done (BOB-57) | Component                            |
| Pressing a photo, or Enter on it, opens it in `PhotoViewer`; closing returns focus to that photo                                                                                                         | Drive: done (BOB-57) | Component, plus end-to-end           |
| Only the row's copy of each photo is in the page until one is opened                                                                                                                                     | Test (BOB-57)        | Component                            |
| Next photos and Previous photos scroll it on or back by the width it shows                                                                                                                               | Drive: done (BOB-56) | Component, plus end-to-end           |
| Previous photos is switched off at the start, and Next photos at the end, or up to a pixel short of it                                                                                                   | Drive: done (BOB-56) | Component                            |
| When Previous photos or Next photos brings the row to an end, focus moves to the other button, even when one press goes from end to end. Scrolling by hand, or short of an end, leaves focus where it is | Drive: done (BOB-59) | Component, plus end-to-end in Chrome |
| Shows the buttons only when the photos are wider together than the row, however many there are                                                                                                           | Drive: done (BOB-56) | Component                            |
| Measures the row again when it changes size, and stops watching once it's taken off the page                                                                                                             | Drive: done (BOB-56) | Component                            |
| The buttons are in the page as built, before the row is measured, so they don't pop in                                                                                                                   | Test (BOB-56)        | End-to-end, with JavaScript off      |
| Each photo's `sizes` is its width at the row's height, from its shape                                                                                                                                    | Drive: done (BOB-56) | Component                            |
| The first photo loads straight away with high priority, and the rest as they near view                                                                                                                   | Test (BOB-56)        | Component, plus end-to-end           |
| The mouse wheel scrolls the page, not the row                                                                                                                                                            | Test (BOB-56)        | End-to-end                           |
| The date and title beneath it have 4.5:1 contrast in light and dark mode                                                                                                                                 | Test (BOB-56)        | End-to-end                           |
| Snap points, smooth scrolling, heights and button styles                                                                                                                                                 | Skip                 |                                      |

Notes:

- jsdom doesn't lay out or scroll, so the component tests fake the row's widths, scroll position, `scrollBy` and `ResizeObserver` with `fakeRowLayout` in `PhotoRow.test.tsx`.
- In the browser tests, a click or wheel turn does nothing until React has taken over the page, so those tests wait for it with `waitForReact` in `e2e/smoke.spec.ts`.
- The Connie fixture has three photos so its row overflows in both test browsers.
- Contrast, measured from Tailwind v4's values: the buttons' text is 10.5:1 (zinc-700 on white) and 12.0:1 (zinc-300 on zinc-900); their edges are 4.8:1 and 3.7:1 (zinc-500); the focus outlines, now on each photo, are 5.4:1 (teal-700) and 9.5:1 (teal-400).
- The row has 4px of padding, taken back by a negative margin, so a scrolling row doesn't clip its photos' focus outlines.
- A browser drops focus from a button that switches itself off, sending a keyboard user back to the top of the page. So when the row reaches an end with focus on the button that leads further, `updateEnds` moves focus to the other button (BOB-59). It does so as the row scrolls, not in an effect, since by the time an effect runs the focus has already gone. One press can scroll a short row from end to end, while the other button is still switched off and can't take focus, so `flushSync` switches it on first. That happens only when focus has to move, because `updateEnds` also runs in the measuring effect, where React doesn't allow `flushSync`.

### `PhotoViewer` (`src/components/PhotoViewer.tsx`)

What it does: the enlarged view of a piece's photo, in a Headless UI `Dialog` over a dimmed page. Built test-first in BOB-57. It's controlled: `PhotoRow` says which photo is open (`index`), and the viewer asks for another with `onShow` and to close with `onClose`. The photo is uncropped, up to 75vh tall and no wider than the screen less 1rem each side, with its place above it, its caption below, then Previous photo and Next photo.

| Behaviour                                                                                                                                                                                                                                      | Kind                 | Level                                |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------ |
| Is a dialog named by the photo's place, such as "Photo 2 of 4" ("Photo" for screen readers only)                                                                                                                                               | Drive: done (BOB-57) | Component                            |
| Shows the caption as the dialog's description                                                                                                                                                                                                  | Drive: done (BOB-57) | Component                            |
| The photo's `sizes` fits it to the screen, from its shape                                                                                                                                                                                      | Drive: done (BOB-57) | Component                            |
| Previous photo, Next photo and the arrow keys ask for the photo before or after                                                                                                                                                                | Drive: done (BOB-57) | Component, plus end-to-end           |
| Stops at the first and last photos rather than wrapping round; no buttons with one photo                                                                                                                                                       | Drive: done (BOB-57) | Component                            |
| When Previous photo, Next photo or an arrow key reaches the first or last photo with focus on the button that switches off, focus moves to the other button, even with only two photos. Focus on Close, or short of the end, stays where it is | Drive: done (BOB-59) | Component, plus end-to-end in Chrome |
| Close and Esc ask to close it                                                                                                                                                                                                                  | Drive: done (BOB-57) | Component, plus end-to-end           |
| A click on the dimmed page outside the photo closes it                                                                                                                                                                                         | Test (BOB-57)        | End-to-end                           |
| Focus stays inside while it's open, and the page behind doesn't scroll                                                                                                                                                                         | Test (BOB-57)        | End-to-end, Chrome only              |
| Its place and buttons have 4.5:1 contrast against the dimmed page, in light and dark mode                                                                                                                                                      | Test (BOB-57)        | End-to-end                           |
| Backdrop, layout and button styles                                                                                                                                                                                                             | Skip                 |                                      |

Notes:

- Headless UI provides moving focus into the dialog, keeping it there, returning it on close, closing on Esc or a click outside the `DialogPanel`, and locking the page's scroll. The tests check the results rather than how.
- The dialog's own box has no size, since everything in it is fixed in place, so the browser tests check that its photo is visible (`expectShowing` in `e2e/smoke.spec.ts`).
- Safari's Tab skips buttons unless the visitor turns on Press Tab to highlight each item, so the Tab-based browser tests run in Chrome only.
- As in `PhotoRow`, reaching the first or last photo moves focus off the button that switches itself off (BOB-59). `show` does it in the click or key handler, and `flushSync` has `onShow` redraw first, so with two photos the other button is on before focus moves to it. The tests for two photos keep the open photo in state, as `PhotoRow` does, so the viewer redraws as it would on the page.
- Contrast against the dimmed page, zinc-950 at 90% (rgb(34, 34, 36) over the white panel, rgb(11, 11, 13) over zinc-900): button text zinc-100, 14.5:1 and 17.9:1; place and caption zinc-300, 10.8:1 and 13.3:1; button edges zinc-400, 6.1:1 and 7.5:1; focus outline teal-400, 8.6:1 and 10.6:1.

---

## Pages

Pages that read data are async server components. React Testing Library can render one by awaiting it first: `render(await CollectionPage())`.

| Page         | Behaviour                                                                                                                                                    | Kind                                               | Level                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- | ----------------------------------------------------------- |
| Home         | Recently added pieces. The template's article list was removed in BOB-46                                                                                     | **Drive** (BOB-10)                                 | Component, with `@/lib/pieces` mocked                       |
| Home         | Photo strip shows five photos                                                                                                                                | **Drive** (becomes featured pieces, BOB-6)         | Component                                                   |
| Home         | Placeholder list (old "Work" panel): each entry shows organisation, role and a date range with an accessible label "2000 until Present"                      | Characterise if kept for "Our past lives"          | Component                                                   |
| Collection   | Lists every piece as a card linking to `/collection/{slug}`, with a message when there are none                                                              | Drive: done (BOB-45)                               | Component, with `@/lib/pieces` mocked, plus the smoke build |
| Piece        | See the piece page above                                                                                                                                     |                                                    |                                                             |
| About        | Headline, paragraphs, social links and email link                                                                                                            | Drive once real content and SoundCloud links exist | Component                                                   |
| Projects     | One card per project with a link                                                                                                                             | Later ("Our music")                                |                                                             |
| Message sent | Where a valid offer goes (`/collection/{slug}/offer/sent`). Names the piece and links back to it and to the collection. Built only for pieces open to offers | Drive: done (BOB-15)                               | Component, with `@/lib/pieces` mocked                       |
| Not found    | Shows "Page not found" and a link home                                                                                                                       | Characterise                                       | Component                                                   |

---

## Data and server code

### Pieces (`src/lib/piece.ts` and `src/lib/pieces/`)

Replaces the template's `lib/articles.ts`, which was removed in BOB-46. Built test-first.

- **`piece.ts`:** the Zod schema for a piece's metadata, with plain-English error messages.
- **`repository.ts`:** `getAllPieces`, `getPiece`, `getRecentlyAdded` and `getFeatured` sit in front of a small source interface. The repository checks every piece and reports every problem in one error. Unit tests give it an in-memory source.
- **`mdx-source.ts`:** the production source. It reads `src/content/pieces/<slug>/index.mdx`, skipping folders that start with `_`, such as `_template`. It's tested against fixture pieces in `__fixtures__`. It lists the folders when a page renders, so a page rendered on demand on Vercel needs them in its function: `next.config.mjs` adds each piece's `index.mdx` to the pages under `/collection`, and the smoke build checks they're there.
- **`index.ts`:** wires the two together for pages. This is the seam that lets a CMS replace the MDX source later.

### Offers (`src/lib/offer.ts`, `offerEmail.ts`, `sendEmail.ts` and `src/app/collection/[slug]/offer/actions.ts`)

Built test-first in BOB-22, BOB-15, BOB-60 and BOB-63.

- **`offer.ts`:** `checkOffer` checks what the form sent with Zod, and `OfferFormState` is what the action gives back to the form: what was typed, a message per field to put right, and `notSent` when the offer checked out but couldn't be sent.
- **`offerEmail.ts`:** a pure function that turns an offer into the email: a subject naming the piece, plain text with the visitor's details and a full link to the piece (from `siteUrl()`), and reply-to set to the visitor.
- **`sendEmail.ts`:** posts the email to Resend's API with `fetch`, from `offers@barnowlantiques.com` to `OFFER_INBOX`. It fails if `RESEND_API_KEY` or `OFFER_INBOX` isn't set, if Resend refuses the email, or if Resend hasn't answered within 10 seconds, so the action can still tell the visitor before Vercel ends it. `RESEND_API_URL` points it at the smoke build's stand-in.
- **`sendOffer` (the server action):** for an offer that checks out, it looks up the piece and shows the not-found page unless the piece is open to offers, since a visitor could change the slug. It then emails the offer and goes to the confirmation page. If sending fails, it logs the error for Vercel's logs and returns what was typed with the `notSent` message. `OfferForm` shows that message and moves focus to it.
- **The trap field (BOB-63):** `OfferForm` has a field named `leave_blank`, hidden from people: placed off the screen, hidden from screen readers, left out of the Tab order and with autofill off. It's placed off the screen rather than hidden outright, as bots skip hidden fields. Bots fill in every field they find, so when it's filled in, `sendOffer` emails no one but still goes to the confirmation page, so the bot can't tell it was caught. The form sends it empty with every offer, and an empty one counts as not filled in.
- **The rate limit (BOB-63):** once an offer checks out and its piece is open to offers, `sendOffer` asks Vercel's rate limit, through `@vercel/firewall`, whether this visitor has sent too many. If so, it emails no one and returns what was typed with a `notSent` message asking them to try again in 10 minutes. Only offers that would be emailed are counted, so a visitor putting a mistake right isn't held back, and a bot's trapped offers aren't counted either. The check gives up after 2 seconds. If it fails, as it always does away from Vercel, the offer goes through and the error is logged: a problem with the limit mustn't stop genuine offers. The rules are set up in Vercel: see the README.

| Behaviour                                                                                      | Kind                 | Level                                    |
| ---------------------------------------------------------------------------------------------- | -------------------- | ---------------------------------------- |
| A piece that's missing or not open to offers gets no offer                                     | Drive: done (BOB-60) | Unit, with `@/lib/pieces` mocked         |
| The email names the piece, links to it, gives the visitor's details and replies to the visitor | Drive: done (BOB-60) | Unit                                     |
| The email goes to Resend with the key, from the site's address to the inbox                    | Drive: done (BOB-60) | Unit, with `fetch` stubbed               |
| A failed send keeps the visitor on the form, with a focused message and what they typed        | Drive: done (BOB-60) | Unit and component, plus the smoke build |
| An offer reaches the inbox                                                                     | Drive: done (BOB-60) | Smoke build, through the Resend stand-in |
| An offer with the trap field filled in emails no one, but still goes to the confirmation page  | Drive: done (BOB-63) | Unit, plus the smoke build               |
| The trap field can't be seen, reached with Tab, found by a screen reader or filled by autofill | Drive: done (BOB-63) | Component, plus the smoke build          |
| A visitor over the rate limit stays on the form, with a message and what they typed            | Drive: done (BOB-63) | Unit, with `@vercel/firewall` mocked     |
| A rate limit that can't be checked lets the offer through, and the error is logged             | Drive: done (BOB-63) | Unit, plus the smoke build               |

### `formatDate`

Covered by the harness test: long US-style date, no time-zone shift. Nothing uses it since the articles code was removed. Pieces keep the date made as free text (`made`, such as "c. 1780") and only use the ISO `addedOn` for sorting. If a page shows `addedOn`, for example the recently added list (BOB-10), **drive** it to `en-GB` first ("1 January 2026"), because the site is British.

### `feed.xml` route

Removed in BOB-46, because it was built from the articles pages. It listed the MDX folders, then **fetched each rendered article page over HTTP from itself** and scraped the title, date and body out of the HTML with cheerio.

The pieces feed (BOB-16) should be built from piece data instead, for example from `getRecentlyAdded()`, and tested as a pure function. Scraping your own HTML couples the feed to page markup, so changing a heading level breaks the feed.

| Behaviour                                                 | Kind               | Level              |
| --------------------------------------------------------- | ------------------ | ------------------ |
| Produces valid RSS with one item per recently added piece | **Drive** (BOB-16) | Unit               |
| Responds with `content-type: application/xml`             | **Drive** (BOB-16) | Unit or end-to-end |
| The root layout links to the feed                         | **Drive** (BOB-16) | Unit               |

### `mdx-components.tsx`

Maps an `Image` component into MDX. **Skip**; it's covered when a piece page renders an image end to end.

---

## Test doubles we'll need

- **`next/navigation`:** mock `usePathname` (Header, and Providers when it's tested), `notFound` (the piece, offer and confirmation pages, and `sendOffer`) and `redirect` (`sendOffer`). Next's `notFound()` and `redirect()` throw, so the mocks throw too.
- **`@vercel/firewall`:** `sendOffer`'s tests mock `checkRateLimit`, which lets every visitor through unless a test says otherwise. In the smoke build the real one runs and always fails, as there's no Vercel to ask, so offers go through.
- **`@/lib/sendEmail`:** `sendOffer`'s tests mock it, so nothing is sent. Use `mockRejectedValueOnce` for a failed send: clearing mocks keeps an implementation, so a lasting one would fail later tests too.
- **`fetch`:** `sendEmail`'s tests swap it with `vi.stubGlobal` for one that answers like Resend, and restore it with `vi.unstubAllGlobals`.
- **Resend, in the browser:** the smoke build's Playwright starts `scripts/resend-stand-in.mjs` beside the site. It keeps each email for the tests to find, and refuses one whose message contains its refusal phrase.
- **`@/lib/pieces`:** pages mock it with `vi.hoisted`, so tests choose the pieces they get.
- **`next-themes`:** mock `useTheme` to assert `setTheme` calls.
- **`window.matchMedia`:** jsdom doesn't implement it, so it needs a small stub in `vitest.setup.ts`.
- **`ResizeObserver`:** jsdom doesn't implement it either. `vitest.setup.ts` adds one that never reports a change, so components that watch their size can render. `PhotoRow`'s tests swap in one they control.
- **`scrollIntoView`:** jsdom doesn't scroll, so `vitest.setup.ts` adds one that does nothing. `PhotoRow`'s tests spy on it.
- **Static images:** in Next, `import avatar from './avatar.jpg'` gives an object with width and height; under Vitest it's a plain string. The `staticImageImports` plugin in `vitest.config.mts` returns `{ src, width, height }` for image imports instead.
- **MDX:** `@mdx-js/rollup` in `vitest.config.mts` compiles the fixture pieces, so the MDX source is tested against real files.
- **Time:** `vi.setSystemTime` for anything showing the current year.

## Suggested order

1. Done: shared components (`Button`, `Card`, `SimpleLayout`), with characterisation tests that set the testing patterns.
2. Done: `Header` navigation and theme toggle, including driving `aria-current`.
3. Still to do: the pure-function refactor of the header scroll logic.
4. Done: the repository layer (`src/lib/pieces/`), test-first.
5. Started: the piece page. The title, date made and metadata are done. The photos, key facts, story and offer button are still to do.
6. Still to do: set up Playwright, now that there are real pages worth checking end to end. Until then, the smoke build (`npm run test:build`) checks built pages in CI.
