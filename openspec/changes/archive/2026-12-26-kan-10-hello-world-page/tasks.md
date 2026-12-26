# Tasks

## 1. Implementation

- [x] 1.1 Add `public/hello-world.html`: title `Hello World`, a link to
  `/hello_world/styles.css`, no script, and one `<pre role="img"
  aria-label="Hello World">` holding the 11 lines from specs/web-ui/spec.md, starting
  at column one; verify by comparing the rows with the spec (AC1)
- [x] 1.2 Add `public/hello-world.css`: a `pre` rule with a `font-family` that includes
  `monospace`, `white-space: pre` and sideways scrolling; verify the rule against the
  spec (AC1)
- [x] 1.3 Add `/hello_world` and `/hello_world/styles.css` to the path to file map in
  `src/ui/routes.ts`, changing nothing else there; verify that both return 200 with the
  right content type and that the type check passes (AC1)

## 2. Tests

- [x] 2.1 Add `test/hello-world.test.ts`: `GET /hello_world` returns 200 `text/html`
  with the title `Hello World` and no script, against an empty database, and its only
  linked path is `/hello_world/styles.css`, served as `text/css` (AC1)
- [x] 2.2 Test the star pattern: exactly one `<pre>`, whose rows equal the 11 lines in
  the spec after removing only outer line breaks and spaces at the end of rows, and no
  other text in the `<body>` (AC1)
- [x] 2.3 Test `role="img"` and `aria-label="Hello World"` on the `<pre>`, and the
  `monospace` font and `white-space: pre` in the stylesheet's `pre` rule (AC1)
- [x] 2.4 Test the paths: `GET /hello_world/unknown`,
  `GET /hello_world/..%2fpackage.json`, and `POST`, `PUT`, `PATCH` and `DELETE` on
  `/hello_world` each return 404 with the whole body `{"error": "Not found"}`;
  `GET /hello_world/` and `GET /HELLO_WORLD` return the page (AC1)
- [x] 2.5 Test that `GET /ui` and `GET /test_2` return 200 with no link to
  `/hello_world`, and that `GET /` returns 404 `{"error": "Not found"}` (AC2)
- [x] 2.6 Run `npm --prefix projects/todo-api test` and
  `npm --prefix projects/todo-api run typecheck`; everything passes and no existing
  test was changed (AC2)
