# Tasks

## 1. Implementation

- [x] 1.1 Append migration 2 to `migrations` in `projects/todo-api/src/db.ts`, creating the `tags` table from design.md without editing migration 1; verify that a database file made before this change opens with its data intact and gains an empty `tags` table
- [x] 1.2 Add `projects/todo-api/src/tags/validation.ts`: trim the name, collapse each inner whitespace run to one space, reject a missing, null, non-text or blank value with 400 `Tag name is required`, then reject more than 50 code points with 400 `Tag name must be 50 characters or fewer.`, and return the normalised name; verify with `npm --prefix projects/todo-api run typecheck`
- [x] 1.3 Add `projects/todo-api/src/tags/repository.ts` with `nameKeyExists` and `insert`; `insert` turns a unique-constraint failure on `tags.name_key` (errcode 2067) into a distinguishable result and lets every other error through; verify with the type check
- [x] 1.4 Add `projects/todo-api/src/tags/service.ts`: compute the NFC lower-case key from the normalised name, then check and insert inside `inTransaction`, returning 409 `Tag already exists.` for an existing key or a refused insert; verify with the type check
- [x] 1.5 Add `projects/todo-api/src/tags/routes.ts` with POST /tags behind `readJsonObject` returning 201 `{ id, name }`, and register it in `src/app.ts` before the 404 handler; verify by hand that POST /tags answers 201, and that GET /tags still answers 404 `Not found`

## 2. Tests

- [x] 2.1 Add `projects/todo-api/test/tags.test.ts` covering create, kept casing, ignored extra fields and exact `{ id, name }` shape (AC1, AC6)
- [x] 2.2 Test the name rules: missing, null, empty, whitespace only, non-text values, and that an invalid request creates nothing (AC2)
- [x] 2.3 Test trimming: surrounding whitespace removed on save and ignored when checking duplicates (AC3)
- [x] 2.4 Test inner whitespace: `Web  Development` and `Web \t\n\u00A0 Development` are saved as `Web Development`, a single space is kept, and `web   development` is a 409 duplicate of `Web Development`, in either creation order (E2, AC5)
- [x] 2.5 Test the length limit: 50 letters give 201 and 51 give 400 `{"error": "Tag name must be 50 characters or fewer."}`; 50 letters with surrounding spaces give 201; 52 characters that collapse to 50 give 201; 50 emoji give 201 and 51 give 400; a rejected long name creates nothing (E1)
- [x] 2.6 Test duplicates: `technology` and `TECHNOLOGY` against `Technology`, non-English letters, two Unicode encodings, a name that differs only inside, a tag sharing a category's name, and the whole error body `{"error": "Tag already exists."}` (AC4, AC5)
- [x] 2.7 Test concurrency: 10 simultaneous POST /tags with mixed casings give exactly one 201 and nine 409, none 500; and a direct insert of a duplicate `name_key` into the tags table is refused by the database (AC7)
- [x] 2.8 Test request errors: unreadable or non-object bodies give 400 `Invalid request body`; 60 spaces give `Tag name is required`, not the length error; 51 letters `A` give the length error even when a tag of 50 letters `a` exists; GET /tags, PATCH /tags and DELETE /tags/1 give 404 `Not found` (AC1, AC2, E1)
- [x] 2.9 Extend `projects/todo-api/test/persistence.test.ts`: a tag survives closing and reopening the same database file (POST of the same name in another case gives 409), and a database built with migration 1 only keeps its data and accepts new tags after the upgrade (AC7)
- [x] 2.10 Run `npm --prefix projects/todo-api test` and `npm --prefix projects/todo-api run typecheck`; the whole suite passes, including the existing tests, which are left unchanged
