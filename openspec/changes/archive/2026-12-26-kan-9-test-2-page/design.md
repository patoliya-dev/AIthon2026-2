# Design

## Context

Pages are served by `src/ui/routes.ts`, which maps exact paths to files in
`public/` and calls `res.sendFile`. Anything not in that map falls through to the
app's catch-all 404. See proposal.md for motivation and specs/web-ui/spec.md for the
behaviour.

## Goals / Non-Goals

**Goals:** add a second page without touching the first, and keep every path that
serves a file explicit.

**Non-Goals:** a page layout shared between the two pages, a router or build step for
static files.

## Decisions

**Extend the existing path to file map** with `/test_2` and `/test_2/styles.css`
rather than mounting `express.static` on `/test_2`. The map is why `GET /test_2/..`
style paths and non-GET methods already return the API's 404 body; `express.static`
would answer those itself and break the error format.

**A separate stylesheet** at `public/test-2.css`, instead of reusing or extending
`/ui/styles.css`. The two pages share no markup, so sharing a stylesheet would make
either page able to break the other, and the existing page's test pins the paths it
links to.

**Colour by class, text in the HTML.** Each card is `class="card red"` and the
stylesheet holds the three colours. The colour name in the heading, and the fixed
placeholder sentence, are the parts a black-box test can assert; an inline `style`
attribute or an image could not be checked the same way.

**No JavaScript.** The page shows fixed content, so it needs no script and no API
call, and it cannot fail once served.

## Risks / Trade-offs

- [The new page duplicates base styling from `/ui/styles.css`] → Accepted. Both files
  are small, and independence is worth more than the duplication here.
- [The page is reachable only by typing the URL] → As the engineer decided; adding a
  link would change `public/index.html` and the existing test that pins its links.
