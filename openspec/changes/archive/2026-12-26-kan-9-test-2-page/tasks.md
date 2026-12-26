# Tasks

## 1. Implementation

- [x] 1.1 Add `public/test-2.html`: title and `<h1>` `Test 2`, a link to
  `/test_2/styles.css`, no script, and three `<article class="card red|blue|green">`
  in that order, each with its colour name as the heading and its fixed placeholder
  sentence from the spec; `GET /test_2` is not served yet, so check the file's markup
  against specs/web-ui/spec.md (AC1, AC2, AC3)
- [x] 1.2 Add `public/test-2.css`: card layout and a colour for each of `red`, `blue`
  and `green`, with no colour set in a `style` attribute in the HTML (AC2)
- [x] 1.3 Add `/test_2` → `test-2.html` and `/test_2/styles.css` → `test-2.css` to the
  path to file map in `src/ui/routes.ts`, changing nothing else there;
  `GET /test_2` returns 200 `text/html`, `GET /test_2/styles.css` returns 200
  `text/css`, `GET /test_2/unknown` and `POST /test_2` return 404
  `{"error": "Not found"}`, and the type check passes (AC1)

## 2. Tests

- [x] 2.1 Add `test/test-2.test.ts`: `GET /test_2` returns 200 `text/html` with the
  title and heading `Test 2`, and every path it links with `href` or `src` returns
  200 with the matching content type, a `.css` path as `text/css` (AC1)
- [x] 2.2 Test the three cards: exactly three elements with class `card`, carrying
  `red`, `blue` and `green` in that order, with headings `Red`, `Blue` and `Green`,
  no `style` attribute on them, and the stylesheet defining each colour (AC2)
- [x] 2.3 Test each card's placeholder sentence, word for word as the spec quotes it
  (AC3)
- [x] 2.4 Test the 404s: `GET /test_2/unknown`, `GET /test_2/..%2fpackage.json`,
  `POST`, `PUT` and `DELETE` on `/test_2`, `GET /ui/test_2` and `GET /`, each 404 with
  the whole body `{"error": "Not found"}`; and that `GET /test_2/` and `GET /TEST_2`
  return 200 (AC1)
- [x] 2.5 Test that `GET /ui` still returns 200 with its only links `/ui/app.js` and
  `/ui/styles.css`, and contains no link to `/test_2`, without editing
  `test/ui.test.ts` (AC1, AC4)
- [x] 2.6 Run `npm --prefix projects/todo-api test` and
  `npm --prefix projects/todo-api run typecheck`; everything passes, no existing test
  was changed, and AC1 to AC3 are covered (AC4)
