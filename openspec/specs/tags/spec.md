# tags Specification

## Purpose

Lets a client create the tags that blog content can be labelled with. A tag is `{ id, name }`, where `id` is text set by the app, and no two tags share a name regardless of case.

## Requirements

### Requirement: Create a tag
POST /tags SHALL create a tag and return 201 with exactly `{ id, name }`, where `id` is text set by the app. The name SHALL be saved with the casing the client sent.

#### Scenario: AC1 Create a tag
- **WHEN** no tag exists and a client sends POST /tags with `{"name": "Technology"}`
- **THEN** the response is 201 and the body has only a text `id` and `name` equal to `Technology`

#### Scenario: AC6 Casing is kept
- **WHEN** a client sends POST /tags with `{"name": "JavaScript"}` and then with `{"name": "nodeJS"}`
- **THEN** both responses are 201, with `name` equal to `JavaScript` and `nodeJS` respectively, and the two `id` values differ

#### Scenario: AC1 Unrecognised fields are ignored
- **WHEN** a client sends POST /tags with `{"name": "News", "id": "999", "colour": "red"}`
- **THEN** the response is 201, `id` is set by the app, and there is no `colour` field

### Requirement: Tag name is trimmed
POST /tags SHALL remove leading and trailing whitespace from the name before it validates, checks uniqueness and saves it.

#### Scenario: AC3 Surrounding spaces removed
- **WHEN** a client sends POST /tags with `{"name": "  Machine Learning \t"}`
- **THEN** the response is 201 with `name` equal to `Machine Learning`

### Requirement: Inner whitespace is collapsed
After trimming, POST /tags SHALL replace every run of whitespace inside the name with a single space (U+0020), before it checks length and uniqueness and saves it. Whitespace means the same characters that trimming removes, including tabs, line breaks and no-break spaces.

#### Scenario: E2 Repeated spaces become one
- **WHEN** a client sends POST /tags with `{"name": "Web  Development"}`
- **THEN** the response is 201 with `name` equal to `Web Development`

#### Scenario: E2 Tabs and other inner whitespace become one space
- **WHEN** a client sends POST /tags with `{"name": " Web \t\n\u00A0 Development "}`
- **THEN** the response is 201 with `name` equal to `Web Development`

#### Scenario: E2 A single inner space is kept
- **WHEN** a client sends POST /tags with `{"name": "Web Development"}`
- **THEN** the response is 201 with `name` equal to `Web Development`

### Requirement: Tag name is required
POST /tags SHALL return 400 `Tag name is required` when the name is missing, null, not text, empty or made only of whitespace, and SHALL create no tag.

#### Scenario: AC2 Missing, empty or blank name
- **WHEN** a client sends POST /tags with `{}`, `{"name": null}`, `{"name": ""}`, `{"name": "   "}` or `{"name": " \t\n "}`
- **THEN** the response is 400 `{"error": "Tag name is required"}`

#### Scenario: AC2 Name is not text
- **WHEN** a client sends POST /tags with `{"name": 5}`, `{"name": true}`, `{"name": ["News"]}` or `{"name": {"value": "News"}}`
- **THEN** the response is 400 `{"error": "Tag name is required"}`

#### Scenario: AC2 Invalid name creates nothing
- **WHEN** a client sends POST /tags with `{"name": "   "}` and then POST /tags with `{"name": "Tech"}`
- **THEN** the first response is 400 and the second is 201

### Requirement: Tag name length is limited
POST /tags SHALL return 400 `Tag name must be 50 characters or fewer.` and create no tag when the name, after trimming and collapsing inner whitespace, has more than 50 characters. A character is one Unicode code point of the name as it would be saved.

#### Scenario: E1 Exactly 50 characters
- **WHEN** a client sends POST /tags with a name of 50 letters `a`
- **THEN** the response is 201 and `name` has 50 characters

#### Scenario: E1 51 characters
- **WHEN** a client sends POST /tags with a name of 51 letters `a`
- **THEN** the response is 400 `{"error": "Tag name must be 50 characters or fewer."}`

#### Scenario: E1 Length is measured after trimming
- **WHEN** a client sends POST /tags with a name of 50 letters `b` surrounded by 3 spaces on each side
- **THEN** the response is 201 and `name` is the 50 letters

#### Scenario: E1 E2 Length is measured after collapsing
- **WHEN** a client sends POST /tags with 25 letters `c`, three spaces, then 24 letters `d` (52 characters as sent, 50 after collapsing)
- **THEN** the response is 201 and `name` has 50 characters with a single space

#### Scenario: E1 Characters outside the basic plane count once
- **WHEN** a client sends POST /tags with a name of 50 emoji `😀` (U+1F600), which is 100 UTF-16 units
- **THEN** the response is 201

#### Scenario: E1 51 characters outside the basic plane
- **WHEN** a client sends POST /tags with a name of 51 emoji `😀` (U+1F600)
- **THEN** the response is 400 `{"error": "Tag name must be 50 characters or fewer."}`

#### Scenario: E1 Too long creates nothing
- **WHEN** a client sends POST /tags with a name of 51 letters `e`, and then with the first 50 of those letters
- **THEN** the first response is 400 and the second is 201

### Requirement: Tag name is unique ignoring case
POST /tags SHALL return 409 `Tag already exists.` and create no tag when a tag has the same name after trimming and collapsing inner whitespace, ignoring case in any alphabet and treating equivalent Unicode encodings of a letter as the same.

#### Scenario: AC4 AC5 Duplicate in lower case
- **WHEN** tag `Technology` exists and a client sends POST /tags with `{"name": "technology"}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC4 AC5 Duplicate in upper case
- **WHEN** tag `Technology` exists and a client sends POST /tags with `{"name": "TECHNOLOGY"}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC3 AC5 Duplicate with surrounding spaces
- **WHEN** tag `Technology` exists and a client sends POST /tags with `{"name": "  technology  "}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC3 AC5 Existing tag was saved trimmed
- **WHEN** a client creates a tag with `{"name": " Design "}` and then sends POST /tags with `{"name": "Design"}`
- **THEN** the second response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC4 Duplicate with non-English letters
- **WHEN** tag `École` exists and a client sends POST /tags with `{"name": "école"}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC4 Duplicate in another Unicode encoding
- **WHEN** tag `École` exists with `É` as one code point (U+00C9) and a client sends POST /tags with the same name written as `E` followed by U+0301
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC5 Duplicate is not created and the original is kept
- **WHEN** tag `Technology` exists, a client sends POST /tags with `{"name": "technology"}`, and then sends POST /tags with `{"name": "TECHNOLOGY"}`
- **THEN** both responses are 409 `{"error": "Tag already exists."}`

#### Scenario: E2 AC5 Duplicate that differs only in inner spaces
- **WHEN** tag `Web Development` exists and a client sends POST /tags with `{"name": "web   development"}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: E2 AC5 Existing tag was saved collapsed
- **WHEN** a client creates a tag with `{"name": "Web  Development"}` and then sends POST /tags with `{"name": "Web Development"}`
- **THEN** the second response is 409 `{"error": "Tag already exists."}`

#### Scenario: AC4 E2 Removing an inner space gives a distinct name
- **WHEN** tag `Machine Learning` exists and a client sends POST /tags with `{"name": "MachineLearning"}`
- **THEN** the response is 201

#### Scenario: AC4 Tags are independent of categories
- **WHEN** category `Work` exists and a client sends POST /tags with `{"name": "work"}`
- **THEN** the response is 201

### Requirement: Simultaneous duplicates are rejected
The database SHALL refuse a second tag with the same case-folded name. When several requests to create the same name, in any casing, arrive at the same time, exactly one SHALL return 201 and every other SHALL return 409 `Tag already exists.`

#### Scenario: AC7 Concurrent requests for the same name
- **WHEN** no tag `Tech` exists and a client sends 10 POST /tags requests at the same time, with names `Tech`, `tech` and `TECH` mixed among them
- **THEN** exactly one response is 201, the other 9 are 409 `{"error": "Tag already exists."}`, and none is 500

#### Scenario: AC7 Database refuses a duplicate key
- **WHEN** a row is written directly to the tags table with the same case-folded name as an existing tag
- **THEN** the database rejects the write and the existing tag is the only one with that name

### Requirement: Tag request errors
POST /tags SHALL check in this order and return the first error: a body that is not a JSON object (400 `Invalid request body`), a missing or blank name (400 `Tag name is required`), a name over 50 characters (400 `Tag name must be 50 characters or fewer.`), then a duplicate (409). Any other tag route SHALL return 404 `Not found`.

#### Scenario: AC2 Body is not an object
- **WHEN** a client sends POST /tags with the body `{"name": `, `[]`, `null`, `"News"` or no body
- **THEN** the response is 400 `{"error": "Invalid request body"}`

#### Scenario: AC2 E1 Blank name longer than 50 characters
- **WHEN** a client sends POST /tags with a name of 60 spaces
- **THEN** the response is 400 `{"error": "Tag name is required"}`

#### Scenario: E1 Length error even when the first 50 characters match a tag
- **WHEN** a tag of 50 letters `a` exists and a client sends POST /tags with 51 letters `A`
- **THEN** the response is 400 `{"error": "Tag name must be 50 characters or fewer."}`

#### Scenario: AC1 Other tag routes do not exist
- **WHEN** a client sends GET /tags, PATCH /tags or DELETE /tags/1
- **THEN** the response is 404 `{"error": "Not found"}`
