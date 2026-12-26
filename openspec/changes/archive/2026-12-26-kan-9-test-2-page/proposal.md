# Proposal

KAN-9: Add a `test_2` page with three colour-themed cards

Acceptance criteria: none were provided on the ticket. These are taken from the
description, word for word, and numbered here so specs and tests can name them:

- **AC1.** add one new page / route should be 'test_2'
- **AC2.** add 3 card / red / blue / green
- **AC3.** add dummy text
- **AC4.** (added) Automated tests cover AC1 to AC3, and all existing tests pass.

## Why

The ticket asks for a second page in the web app, as a place to show three
colour-themed cards with placeholder content.

## What Changes

- `GET /test_2` serves a new static HTML page, with its own stylesheet served
  alongside it under `/test_2/`.
- The page shows three cards, in order red, blue and green, each with the colour
  name as its heading and a fixed line of placeholder text.
- The existing page at `/ui` is unchanged, and nothing links to the new page.
- The `web-ui` capability is written for the first time. It records the existing
  `/ui` page exactly as it behaves today and adds the new page to it.

## Capabilities

### New Capabilities
- `web-ui`: the pages the app serves as HTML, which paths serve them, and what
  each page contains. Covers the existing `/ui` page and the new `/test_2` page.

### Modified Capabilities

None. `api-conventions` keeps its rule that an unknown route returns 404
`{"error": "Not found"}`; `/test_2` simply stops being unknown.

## Confirmed decisions

From the engineer, also recorded on the ticket:

1. **Route placement:** the page is at the top-level path `/test_2`, worded as the
   ticket words it, and its assets are served alongside it. `/ui/test_2` stays 404.
2. **Navigation:** no link to the new page. It is reachable by URL only,
   `public/index.html` is untouched, and the link assertion in
   `test/ui.test.ts` stays as it is.

## Assumptions

- **Page title and heading** are both `Test 2`.
- **The page is static**: HTML and CSS only, no JavaScript and no API calls, so it
  needs no data and cannot fail at runtime.
- **Assets:** one stylesheet at `/test_2/styles.css`, added to the existing path to
  file map in `src/ui/routes.ts`. `/ui/styles.css` is not reused or edited, so the
  two pages cannot break each other.
- **Cards are coloured in CSS**, through a class on each card (`card red`, and so
  on), not with inline styles or images. The colour name in the heading is what
  makes the colour readable without seeing the page.
- **Dummy text** is one fixed sentence per card, so tests are deterministic:
  `This is dummy text for the red card.`, and the same for blue and green.
- **Non-GET methods** on `/test_2`, and any other path under `/test_2/`, return 404
  `{"error": "Not found"}`, like every unknown route in `api-conventions`.
- **Router settings are unchanged**, so `/test_2/` and `/TEST_2` reach the page,
  exactly as `/ui/` and `/UI` reach the existing one today.
- **No README change** is required by the ticket; the README documents endpoints.

## Out of scope

Changing the `/ui` page, navigation between pages, real content in place of the
placeholder text, a theme switcher, and any API or database change.

## Impact

`projects/todo-api/src/ui/routes.ts`, two new files under
`projects/todo-api/public/`, and a new test file. No new dependency, no migration,
no change to stored data and no change to any JSON endpoint.
