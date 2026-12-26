# web-ui Specification

## Purpose
The HTML pages the app serves beside its JSON API: which paths serve a page, which
files that page may link to, and what each page shows. Everything else stays an
unknown route and returns the API's 404 error.

## Requirements

### Requirement: The todo page stays at /ui
`GET /ui` SHALL return 200 and the existing todo page as `text/html`. Every path it
links to with `href` or `src` SHALL return 200 with the matching content type.
This requirement records behaviour that already exists; this change SHALL NOT alter
the page or the set of paths it links to.

#### Scenario: AC1 The existing page is unchanged
- **WHEN** a client sends `GET /ui`
- **THEN** the response is 200 `text/html`, and the only paths it links to are
  `/ui/app.js`, served as `text/javascript`, and `/ui/styles.css`, served as
  `text/css`, each returning 200

#### Scenario: AC1 The existing page does not link to the new page
- **WHEN** a client sends `GET /ui`
- **THEN** the page contains no link to `/test_2`

### Requirement: The test_2 page is served at /test_2
`GET /test_2` SHALL return 200 and an HTML page as `text/html`, with `Test 2` as its
title and as the heading of the page. Every path the page links to with `href` or
`src` SHALL return 200 with the matching content type. The page SHALL need no API
request to show its content.

#### Scenario: AC1 The page is served
- **WHEN** a client sends `GET /test_2`
- **THEN** the response is 200, the content type starts with `text/html`, and the
  body contains the title `Test 2` and a heading `Test 2`

#### Scenario: AC1 Every file the page links to is served
- **WHEN** a client requests each path the page links to with `href` or `src`
- **THEN** each returns 200, and a path ending `.css` is served as `text/css`

#### Scenario: AC1 The page needs no data
- **WHEN** `GET /test_2` is requested against an app with an empty database
- **THEN** the response is still 200 and contains all three cards

### Requirement: The test_2 page has three colour-themed cards
The page SHALL contain exactly three cards, in the order red, blue, green. Each card
SHALL carry its colour as a class so the colour comes from the stylesheet, and SHALL
show the colour name as its heading: `Red`, `Blue`, `Green`.

#### Scenario: AC2 Three cards in order
- **WHEN** a client sends `GET /test_2`
- **THEN** the body contains exactly three elements with the class `card`, carrying
  the classes `red`, `blue` and `green` in that order

#### Scenario: AC2 Each card names its colour
- **WHEN** a client sends `GET /test_2`
- **THEN** the red card's heading is `Red`, the blue card's is `Blue` and the green
  card's is `Green`

#### Scenario: AC2 The colours come from the stylesheet
- **WHEN** the page and its stylesheet are requested
- **THEN** the stylesheet defines a colour for each of `red`, `blue` and `green`,
  and the page sets no colour in a `style` attribute

### Requirement: Each card carries placeholder text
Each card SHALL show one line of placeholder text below its heading: `This is dummy
text for the red card.`, `This is dummy text for the blue card.` and `This is dummy
text for the green card.`

#### Scenario: AC3 Placeholder text on every card
- **WHEN** a client sends `GET /test_2`
- **THEN** the red card contains `This is dummy text for the red card.`, the blue
  card contains `This is dummy text for the blue card.` and the green card contains
  `This is dummy text for the green card.`

### Requirement: Only the exact page paths are served
Any other path under `/test_2/`, and any method other than `GET` on `/test_2`, SHALL
return 404 `{"error": "Not found"}`. `/ui/test_2` SHALL return 404
`{"error": "Not found"}`. A trailing slash or a different letter case SHALL reach the
page, as it does for `/ui` today.

#### Scenario: AC1 Unknown path under the page
- **WHEN** a client sends `GET /test_2/unknown` or `GET /test_2/..%2fpackage.json`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC1 Another method on the page
- **WHEN** a client sends `POST /test_2`, `PUT /test_2` or `DELETE /test_2`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC1 The page is not under /ui
- **WHEN** a client sends `GET /ui/test_2`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC1 Trailing slash and letter case
- **WHEN** a client sends `GET /test_2/` or `GET /TEST_2`
- **THEN** the response is 200 and the page is returned, as `GET /ui/` and `GET /UI`
  return the existing page

### Requirement: The JSON API is untouched
Adding the page SHALL NOT change any JSON endpoint, the database or `GET /`.

#### Scenario: AC4 The root path still has no page
- **WHEN** a client sends `GET /`
- **THEN** the response is 404 and the whole body is `{"error": "Not found"}`

#### Scenario: AC4 Existing tests pass
- **WHEN** the full test suite and the type check are run
- **THEN** every existing test passes with no change to its expectations
