# Spec Delta

## ADDED Requirements

### Requirement: The hello world page is served at /hello_world
`GET /hello_world` SHALL return 200 and an HTML page as `text/html`, with
`Hello World` as its title. Every path the page links to with `href` or `src` SHALL
return 200 with the matching content type. The page SHALL contain no script and need
no API request to show its content.

#### Scenario: AC1 The page is served
- **WHEN** a client sends `GET /hello_world`
- **THEN** the response is 200, the content type starts with `text/html`, and the
  page's title is `Hello World`

#### Scenario: AC1 The stylesheet is served
- **WHEN** a client requests each path the page links to with `href` or `src`
- **THEN** the only path is `/hello_world/styles.css`, and it returns 200 as `text/css`

#### Scenario: AC1 The page needs no script or data
- **WHEN** `GET /hello_world` is requested against an app with an empty database
- **THEN** the response is 200, contains the star pattern and has no `<script>` element

### Requirement: The hello world page prints HELLO WORLD in stars
The page SHALL contain exactly one `<pre>` element, whose text is the word HELLO above
the word WORLD, drawn as capital letters made of `*`. Its text SHALL contain only `*`,
spaces and line breaks, and SHALL be the page's only visible text. Line breaks before
the first row and after the last row, and spaces at the end of a row, are not
significant; everything else SHALL match exactly.

#### Scenario: AC1 The exact star pattern
- **WHEN** a client sends `GET /hello_world` and reads the text of the `<pre>` element
- **THEN** it is these 11 lines, the sixth being empty:

  ```
  *   *  *****  *      *       ***
  *   *  *      *      *      *   *
  *****  ****   *      *      *   *
  *   *  *      *      *      *   *
  *   *  *****  *****  *****   ***

  *   *   ***   ****   *      ****
  *   *  *   *  *   *  *      *   *
  * * *  *   *  ****   *      *   *
  ** **  *   *  *  *   *      *   *
  *   *   ***   *   *  *****  ****
  ```

  The two-space indent of this block is Markdown formatting, not part of the output:
  every row that is not empty starts with `*` in its first column.

#### Scenario: AC1 The stars are the only visible text
- **WHEN** a client sends `GET /hello_world`
- **THEN** the `<body>` has no text outside the `<pre>` element other than whitespace

### Requirement: The star pattern keeps its shape and has a readable name
The page SHALL show the star pattern in a fixed-width font without wrapping its rows,
and SHALL give it the accessible name `Hello World`, exposed as a single image.

#### Scenario: AC1 The pattern is readable by a screen reader
- **WHEN** a client sends `GET /hello_world`
- **THEN** the `<pre>` element has `role="img"` and `aria-label="Hello World"`

#### Scenario: AC1 The rows stay aligned
- **WHEN** a client sends `GET /hello_world/styles.css`
- **THEN** the rule for `pre` sets a `font-family` that includes `monospace`, and sets
  `white-space: pre`

### Requirement: Only the exact hello world paths are served
Any path under `/hello_world/` other than its stylesheet, and any method other than
`GET` or `HEAD` on `/hello_world`, SHALL return 404 `{"error": "Not found"}`. A trailing slash or a
different letter case SHALL reach the page, as it does for `/ui` and `/test_2`.

#### Scenario: AC1 Unknown path under the page
- **WHEN** a client sends `GET /hello_world/unknown` or
  `GET /hello_world/..%2fpackage.json`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC1 Another method on the page
- **WHEN** a client sends `POST`, `PUT`, `PATCH` or `DELETE` to `/hello_world`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC1 Trailing slash and letter case
- **WHEN** a client sends `GET /hello_world/` or `GET /HELLO_WORLD`
- **THEN** the response is 200 and the page is returned

### Requirement: The hello world page leaves existing behaviour alone
Adding the page SHALL NOT change `/ui`, `/test_2`, `GET /`, any JSON endpoint or the
database, and no existing page SHALL link to `/hello_world`.

#### Scenario: AC2 Existing pages do not link to the new page
- **WHEN** a client sends `GET /ui` or `GET /test_2`
- **THEN** the response is 200 and the page contains no link to `/hello_world`

#### Scenario: AC2 The root path still has no page
- **WHEN** a client sends `GET /`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC2 Existing tests pass
- **WHEN** the full test suite and the type check are run
- **THEN** every existing test passes with no change to its expectations
