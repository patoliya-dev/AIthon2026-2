# Design

## Context

`src/ui/routes.ts` maps exact paths to files in `public/`. Anything not in the map
falls through to the app's 404. See proposal.md for motivation and
specs/web-ui/spec.md for the behaviour.

## Goals / Non-Goals

**Goals:** add the page with the existing mechanism, and make the star output testable
over HTTP.

**Non-Goals:** a general text-to-stars generator, or a layout shared between pages.

## Decisions

**Extend the path to file map** with `/hello_world` and `/hello_world/styles.css`,
served from `public/hello-world.html` and `public/hello-world.css`. This keeps the
API's 404 body for unknown paths and other methods, which `express.static` would not.

**Write the stars directly in the HTML**, in one `<pre>`. The text never changes, so
generating it in a script or on the server would add code and hide the output from an
HTTP test. Start every row at column one in the file, because `<pre>` keeps
indentation.

**`role="img"` with `aria-label`** on the `<pre>`, instead of a visible heading. A
screen reader then says "Hello World" rather than reading out each star, and the page
still shows only the pattern.

## Risks / Trade-offs

- [An editor or formatter re-indents the `<pre>` and breaks the letters] → The test
  compares every row with the spec.
- [The 33-column pattern is wider than a very narrow screen] → Rows never wrap; let
  the `<pre>` scroll sideways.
