# Working on the antiques showcase

A Next.js site for a personal antiques collection, built from the Tailwind Plus Spotlight template. See `README.md` for what the site is, and `docs/component-behaviours.md` for what each part does and how it's tested.

The person who owns and writes about the collection is **the curator**. Use no pronouns for them.

## Stack

- Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, clsx, zod.
- Pieces are MDX folders in `src/content/pieces/<slug>/`. Copy `_template` for a new one. `src/lib/piece.ts` defines and checks each piece's fields, and a piece with problems stops the build.
- Hosted on Vercel at <https://antiques-showcase.vercel.app/>. Launch is planned for early January 2027.
- Jira: the BOB project at deryn.atlassian.net. Confluence: the SD space, which holds the curator's write-ups of pieces.

## How we work: strict TDD

- **One step at a time, and the user commits each one.** Write the code, run the checks, then stop and suggest a commit message. Don't commit, push or open PRs yourself. Wait for the user to say "On to …" before the next step.
- **Red, green and refactor are separate commits.**
  - **Red:** the failing test, plus just enough stub for it to fail on its assertion, not on a missing import or a type error. Confirm it fails for the right reason.
  - **Green:** the least code that passes. Then mutation-check the new lines (break each one and confirm a test fails), and remove anything no test needs.
  - **Refactor:** behaviour unchanged, tests unchanged.
- **Commit prefixes:** `Red:`, `Green:`, `Refactor:`, `Style:` (styling with no behaviour change), `Setup:` (tooling and dependencies), `Docs:`, `Test:` (tests for behaviour that's already there), `Content:` (adding or changing a piece: its fields, photos, story or sources, with no code change). Fixes from PR review add `Review:` in front, for example `Review: Red: …`.
- **In suggested commit messages, use `*` instead of `"`.**
- **Plan before starting a ticket:** read it in Jira, then propose numbered steps, each a red/green pair. The user creates the branch, named like `BOB-22-offer-form`, and says when it's ready.

## Tests

The conventions are in `docs/component-behaviours.md`. In short:

- Colocate tests as `X.test.tsx`. Browser tests live in `e2e/`.
- The outer `describe` is the exported name exactly. Nested `describe` blocks name conditions (`when …`, `with …`). `it` names are in the present tense, with no "should".
- Query by role and accessible name. Where that isn't possible, add a comment saying why.
- Arrange, act, assert, with a blank line between them. Use `userEvent.setup()`.
- Comment on _why_ a test exists when it isn't obvious from its name.

Things that have caught us out:

- Vitest 5 clears mocks before each test by default (`clearMocks: true`), so don't clear them by hand.
- jest-dom's `toBeInvalid` also counts any required, empty field. Check `aria-invalid` directly instead.
- React holds back later actions while one is pending. A test that leaves an action pending must finish it when the test ends (`onTestFinished`), or it holds up later tests.
- Tailwind v4's colours aren't v3's. Measure contrast from v4's values (in `node_modules/tailwindcss/theme.css`). For example, teal-700 is 5.36:1 on white.

## Checks

Before suggesting a commit, run lint, Prettier, `npx tsc --noEmit` and the unit tests.

**The full check before a PR:**

1. `npx eslint .`, `npx prettier --check .` and `npx tsc --noEmit`
2. `npm test`
3. `npm run build`
4. `npm run test:build`: the smoke build. It builds with the fixture pieces in `src/lib/pieces/__fixtures__`, checks every link, runs the Playwright tests in Chrome and iPhone Safari, then checks that an unfilled piece stops the build.
5. Mutation checks on the branch's new code
6. `npm audit`. Known: 6 moderate issues, from prismjs (BOB-51), postcss-selector-parser, and semver in the ESLint plugins (BOB-62).

When the check finds a gap in the tests, offer a `Test:` commit to fill it.

**Before running `npm run build`, `npm run test:build` or `npm ci`,** check whether `next dev` is running (`ps aux | grep "[n]ext dev"`). If it is, tell the user before going ahead. Building underneath a running dev server once sent it into an endless reload loop. To fix that: stop it, `rm -rf .next`, then `npm run dev`.

## Accessibility

- Text needs 4.5:1 contrast, and the edges of form fields and focus outlines need 3:1, in both light and dark mode. Measure, and give the figures in comments and PRs.
- `e2e/contrast.ts` measures a text colour's contrast in a real browser, against the background colours painted behind the element, including ones that aren't its parents. Know its limits:
  - It samples only at the element's middle.
  - It leaves out images, blur, and anything set to ignore the pointer, so it can't check text over a photo.
  - It measures text colour only, not borders or focus outlines.

  Where the background is a known, solid colour, as with borders and focus outlines, work out the contrast from Tailwind's colour values, as was done for the offer form. Colour values can't tell you the contrast of text over a photo or blur, so don't certify it that way: give that text a solid background of its own and measure against that.

## Writing for others

- **PR descriptions, Jira comments and other write-ups:**
  - Start your message with one line naming the audience, such as "Written for: …".
  - Give PR descriptions as raw markdown in a ````markdown block, ending with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
- **Jira:** add comments when work starts, changes direction or finishes, saying which criteria are met and what's left. The user moves the statuses.
- **After a PR is opened:** check CI and Copilot's review. Bring each review comment to the user with a proposed fix, as `Review:` red/green commits. Reply on GitHub only when asked, citing the commit that fixed it.
