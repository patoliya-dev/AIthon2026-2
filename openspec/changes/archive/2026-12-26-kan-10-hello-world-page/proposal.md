# Proposal

KAN-10: Create a hello word route

Acceptance criteria: none were provided on the ticket. AC1 is the description, word
for word; AC2 is added so specs and tests can name it:

- **AC1.** Create 1 page it should print a hello world in start pattern
- **AC2.** (added) Automated tests cover AC1, and all existing tests pass.

## Why

The ticket asks for a page that prints "hello world" as a star pattern.

## What Changes

- `GET /hello_world` serves a new static HTML page, with its own stylesheet at
  `/hello_world/styles.css`.
- The page shows HELLO above WORLD, each drawn as large capital letters built from
  `*` characters. The exact output is in specs/web-ui/spec.md.
- `/ui`, `/test_2`, `GET /`, the JSON API and the database are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-ui`: adds the `/hello_world` page. No existing requirement changes.

## Confirmed decisions

From the engineer:

1. **Path:** `/hello_world`.
2. **Pattern:** "start pattern" means star pattern: the letters themselves are made
   of stars, with HELLO above WORLD.

## Assumptions

Not individually confirmed by the engineer:

- **"hello word"** in the summary means "hello world".
- **HTML page:** the response is `text/html`, not JSON or plain text, because the
  description says "page" and the existing pages are HTML.
- **Letter shapes:** each letter is 5 columns by 5 rows, with two spaces between
  letters and one empty line between the words.
- **Title and accessible name** are both `Hello World`, so a screen reader reads the
  words instead of the stars. The stars are the only visible content.
- **Static page:** HTML and CSS only, with no script and no API request.
- **Other paths and methods:** methods other than GET and HEAD on `/hello_world` and unknown paths
  under it return 404 `{"error": "Not found"}`. `/hello_world/` and `/HELLO_WORLD`
  reach the page. Both match `/test_2`.
- **Navigation:** no existing page links to the new one, as with `/test_2`.

## Out of scope

Changing existing pages, navigation between pages, custom text, animation or colour
options, and any API or database change.

## Impact

`projects/todo-api/src/ui/routes.ts`, two new files in `projects/todo-api/public/`
and a new test file. No new dependency or migration. The only existing behaviour that
changes is that `GET /hello_world` and `GET /hello_world/styles.css` stop returning 404.
