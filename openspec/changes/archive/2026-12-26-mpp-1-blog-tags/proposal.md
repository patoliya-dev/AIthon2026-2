# Proposal

MPP-1: Create Blog Tags with Case-Insensitive Unique Validation

Acceptance criteria, word for word:

- **AC1.** A user can create a new blog tag by entering a tag name.
- **AC2.** The tag name is required and cannot be empty or contain only spaces.
- **AC3.** Leading and trailing spaces are removed before validating and saving.
- **AC4.** The system checks for an existing tag with the same name, ignoring case.
- **AC5.** If a duplicate exists, the tag is not created and an error is shown: "Tag already exists."
- **AC6.** If the name is unique, the tag is saved with the casing the user entered.
- **AC7.** Uniqueness is also enforced at the database level, so simultaneous requests cannot create duplicates.

Changes the engineer asked for after the first draft:

- **E1.** Maximum length: the tag name is limited to 50 characters after trimming. A longer name returns 400 "Tag name must be 50 characters or fewer."
- **E2.** Inner spaces: repeated spaces inside the name are collapsed into one before checking and saving, so "Web  Development" and "Web Development" are duplicates, and the saved name has the single space.

## Why

Blog content needs tags, and duplicate tags that differ only in case (`Technology`, `technology`) split content that belongs together. This change lets a client create tags whose names are unique regardless of case.

## What Changes

- New endpoint POST /tags that creates a tag `{ id, name }` and returns 201.
- The name is trimmed, inner whitespace runs become one space, and it is required, at most 50 characters (400 `Tag name must be 50 characters or fewer.`) and unique ignoring case; a duplicate returns 409 `Tag already exists.`
- A new database migration adds a `tags` table with a unique constraint on a case-folded name key.
- Tags are kept across restarts like every other resource.

## Capabilities

### New Capabilities
- `tags`: creating blog tags with a required, length-limited, case-insensitively unique name

### Modified Capabilities
- `api-conventions`: "Data survives a restart" now also covers tags

## Assumptions

- The API has no blog resource. A tag is a standalone resource at `/tags`, following the plural, top-level naming of `/categories` and `/todos`. "Blog" names the purpose, not a path segment.
- The tag rules copy the existing category rules: body handling, 201 with `{ id, name }` and a text `id`, trimming of all surrounding whitespace (spaces, tabs, line breaks, no-break spaces), case ignored in any alphabet, and equivalent Unicode encodings of a letter treated as the same name.
- A duplicate returns status 409, as for categories. The message is exactly `Tag already exists.` with the full stop, because the ticket quotes it that way. This differs from `Category already exists`, which has no full stop.
- The ticket gives no message for a missing name. It is 400 `Tag name is required`, following `Category name is required`. A name that is missing, null, not text, empty or only whitespace gets this message.
- E2 collapses every run of inner whitespace into one space (U+0020), not only runs of spaces. "Whitespace" means the same characters trimming removes, so `Web\tDevelopment` is saved as `Web Development` and the two names are duplicates.
- E1 measures the name as it would be saved, after both trimming and collapsing. So 25 letters, three spaces and 24 letters is 50 characters and is accepted.
- A character is one Unicode code point, not a UTF-16 unit: 50 emoji are accepted. The name is not normalised before counting, so an accented letter sent as a base letter plus a combining mark counts as 2.
- The checks run in this order: body, then required, then length, then duplicate. A name made only of whitespace is "required" whatever its length.
- Tags and categories are independent: a tag may have the same name as a category.
- Error order follows api-conventions: unreadable body, then name, then 409.
- When two requests race, one gets 201 and the other gets 409 `Tag already exists.`, never 500 and never two tags.

## Out of scope

- Listing, reading, renaming or deleting tags, and attaching tags to todos or any blog post. GET /tags and other tag routes keep returning 404 `Not found`.
- Any change to categories, todos or subtasks. Categories keep no length limit and no inner collapsing.

## Impact

- `projects/todo-api/src/db.ts`: a second migration appended, the first left unchanged. Existing databases gain an empty `tags` table, and their data is untouched.
- New `projects/todo-api/src/tags/` feature, wired in `src/app.ts`.
- New `projects/todo-api/test/tags.test.ts`, plus a restart check for tags.
- No existing response changes. POST /tags previously returned 404 `Not found` and now creates a tag.
