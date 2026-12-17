# Collection Showcase

A website for a personal antiques collection: photographs, the story behind each piece, and the people behind it. Selected pieces are open to offers.

Built from the [Tailwind Plus](https://tailwindcss.com/plus) Spotlight template (TypeScript version). All template content has been replaced with placeholders.

## Getting started

```bash
npm install
cp .env.example .env.local   # then set NEXT_PUBLIC_SITE_URL, e.g. http://localhost:3000
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Settings

Set in `.env.local` on your machine, and as environment variables in Vercel. Keys and addresses never go in the repo.

| Setting                | What it's for                                                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | The site's own address, for full links in link previews and emails. Without it, Vercel's production address is used                |
| `RESEND_API_KEY`       | The Resend key that offers are emailed with. Without it, the offer form says the message couldn't be sent                          |
| `OFFER_INBOX`          | The address offers are emailed to. In Vercel, Preview can use a test address and Production the real inbox                         |
| `RESEND_API_URL`       | Only for the smoke build, which points it at a stand-in for Resend (`scripts/resend-stand-in.mjs`). Leave it unset everywhere else |

Offers are sent from `offers@barnowlantiques.com`, a domain set up in Resend.

### Protecting the offer form

Two rules in the project's Vercel Firewall stop the offer form being used to flood the inbox:

| Rule                   | Set up as                                                                                                                   | What happens                                                                                           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `Offers per visitor`   | If **@vercel/firewall** with rate limit ID `offers`, then Rate Limit: fixed window, 600 seconds, 3 requests, then 429       | `sendOffer` checks it before emailing. A 4th offer within 10 minutes stays on the form with a message  |
| `Offer flood backstop` | If Method is `POST` and Header `next-action` exists, then Rate Limit: fixed window, 60 seconds, 20 requests by IP, then 429 | Turns a flood away before the site runs. Only a script would reach it, so it shows no friendly message |

- The rate limit ID must stay `offers`, the ID `sendOffer` checks.
- The backstop matches by the `next-action` header rather than the path, because Next lets any page receive a server action's POST. `sendOffer` is the site's only server action.
- The message says "try again in 10 minutes", so change it in `sendOffer` if the first rule's window changes.
- If the first rule can't be checked, the offer goes through and the error is logged.
- On previews, the check needs **Protection Bypass for Automation** (Settings → Deployment Protection) and **Automatically expose System Environment Variables** (Settings → Environment Variables), or it can't get past the preview's login.

The form also has a hidden trap field, `leave_blank`. Offers with it filled in are dropped without telling the sender.

## Scripts

| Command              | What it does                                     |
| -------------------- | ------------------------------------------------ |
| `npm run dev`        | Development server                               |
| `npm run build`      | Production build, including the TypeScript check |
| `npm run lint`       | ESLint                                           |
| `npm test`           | Run the test suite once (Vitest)                 |
| `npm run test:watch` | Run tests in watch mode while you work           |

## Testing

- Vitest with jsdom and React Testing Library. Config: `vitest.config.mts`; setup: `vitest.setup.ts`.
- Tests live next to the code they cover, as `*.test.ts` or `*.test.tsx`.
- The `@/` path alias works in tests.
- `docs/component-behaviours.md` lists every component's behaviour and what to test, and is the starting point for the test-driven work.

## What changed from the template

- Removed: Speaking and Uses pages, the newsletter form, the three sample articles and their images, and the template's company logos.
- Replaced with placeholders: all copy, the photos, avatar and portrait (generated grey placeholders), the work list, projects, and the site name in the layout, footer and RSS feed.
- Replaced: the `articles` route and `lib/articles.ts` became the collection (`/collection`) and `lib/pieces`, driven by tests.

## Licence

The template is a commercial product licensed under the [Tailwind Plus license](https://tailwindcss.com/plus/license).
