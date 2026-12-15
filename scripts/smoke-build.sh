#!/usr/bin/env bash
# Builds the site with real piece folders, which the normal build can't do
# until the collection has pieces. Checks that:
#   1. valid pieces bundle, their photos process, and each gets a prebuilt page
#      with its own title and link preview tags (photo included), linked from
#      the collection page
#   2. every link from one page to another leads to a page that was built, and
#      the pages that read pieces can find them when rendered on demand
#   3. the pages work in real browsers (Chromium and WebKit), with Playwright
#   4. a piece with problems stops the build, listing what to fix
#
# The test fixtures are copied in under smoke- names and removed on exit, even
# after a failure. Afterwards .next holds the smoke build; run npm run build
# again before next start.
set -euo pipefail

cd "$(dirname "$0")/.."

pieces=src/content/pieces
fixtures=src/lib/pieces/__fixtures__
copies=("$pieces/smoke-connie" "$pieces/smoke-georgian-tea-caddy" "$pieces/smoke-unfilled")

for copy in "${copies[@]}"; do
  if [ -e "$copy" ]; then
    echo "Smoke build: $copy already exists. Remove it and try again." >&2
    exit 1
  fi
done

cleanup() { rm -rf "${copies[@]}"; }
trap cleanup EXIT

fail() {
  echo "Smoke build failed: $1" >&2
  exit 1
}

echo "== Smoke build 1 of 2: valid pieces"
cp -R "$fixtures/connie" "$pieces/smoke-connie"
cp -R "$fixtures/georgian-tea-caddy" "$pieces/smoke-georgian-tea-caddy"
npx next build

pages=.next/server/app/collection
for slug in smoke-connie smoke-georgian-tea-caddy; do
  page="$pages/$slug.html"
  [ -f "$page" ] || fail "no prebuilt page for $slug"
  grep -q ' - Site Name</title>' "$page" || fail "$slug has no page title"
  grep -q 'property="og:title"' "$page" || fail "$slug has no og:title"
  grep -q 'name="twitter:card"' "$page" || fail "$slug has no twitter:card"
  # The preview photo, through the image optimiser, at a full address.
  grep -qE 'property="og:image" content="https?://[^"]+/_next/image\?url=' "$page" ||
    fail "$slug has no og:image photo at a full address"
  grep -qE 'name="twitter:image" content="https?://[^"]+/_next/image\?url=' "$page" ||
    fail "$slug has no twitter:image photo at a full address"
done
grep -q '<title>Georgian silver tea caddy - Site Name</title>' \
  "$pages/smoke-georgian-tea-caddy.html" ||
  fail "smoke-georgian-tea-caddy does not have its own title"

collection=.next/server/app/collection.html
[ -f "$collection" ] || fail "no prebuilt collection page"
grep -q '<title>The collection - Site Name</title>' "$collection" ||
  fail "the collection page has no page title"
for slug in smoke-connie smoke-georgian-tea-caddy; do
  grep -q "href=\"/collection/$slug\"" "$collection" ||
    fail "the collection page has no link to $slug"
done

# Relative links ("articles", "../about") are resolved against the page
# they're on, as a browser would. See check-links.mjs.
node scripts/check-links.mjs .next/server/app ||
  fail "some links lead to pages that weren't built (listed above)"

# The pages that read pieces find them by listing the piece folders on disk.
# On Vercel, a page rendered on demand (such as the confirmation page, after
# the offer form's redirect) runs in a function that only has the files its
# trace lists, so each piece's index.mdx must be in every such page's trace.
for route in collection 'collection/[slug]' 'collection/[slug]/offer' \
  'collection/[slug]/offer/sent'; do
  trace=".next/server/app/$route/page.js.nft.json"
  [ -f "$trace" ] || fail "no trace for /$route"
  for slug in smoke-connie smoke-georgian-tea-caddy; do
    grep -qF "src/content/pieces/$slug/index.mdx" "$trace" ||
      fail "/$route's function can't list $slug: its index.mdx isn't in the trace"
  done
done

# Real-browser smoke tests against this build, in Chromium and WebKit. They
# run here because this build has the fixture pieces in it. See
# playwright.config.ts.
echo "== Real-browser smoke tests"
npx playwright test || fail "the real-browser smoke tests failed (listed above)"

echo "== Smoke build 2 of 2: a piece left as the unfilled template"
cp -R "$pieces/_template" "$pieces/smoke-unfilled"
if output=$(npx next build 2>&1); then
  fail "the build passed with an unfilled piece"
fi
grep -q 'The collection has 6 problems:' <<<"$output" ||
  fail "the build failed, but not with the list of problems:
$output"
grep -q 'smoke-unfilled: title is required' <<<"$output" ||
  fail "the problems don't name the unfilled piece:
$output"

echo "Smoke build passed: valid pieces build, every link leads to a built page, the pages work in real browsers, and a piece with problems stops the build."
