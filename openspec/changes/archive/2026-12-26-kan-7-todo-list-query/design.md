# Design

## Context

The list reads every row and sorts by `id`, which is exact creation order. Text is read as BLOB because `node:sqlite` cuts text at a NUL. See proposal.md for the motivation and the specs for the rules.

## Goals / Non-Goals

**Goals:** filtering, sorting and paging in SQL, with rules in the service and no schema change.

**Non-Goals:** a search index, and cursors that stay stable while todos are being added.

## Decisions

**Search through a SQL function.** Register a deterministic function on the connection that takes the BLOB of a text column and returns the BLOB of its search key. Match with `instr(key(column), ?) > 0`, binding the key of the search text. This works for all alphabets, keeps text after a NUL searchable, and has no wildcards to escape. A prototype on Node 22.22 confirmed it. `LIKE` was rejected because it ignores case only for ASCII. Stored key columns were rejected because they need a migration and backfill.

**Search key.** `normalize('NFC').toLowerCase().toUpperCase().normalize('NFC')`. Category names use lower case, but that turns a final `Σ` into `ς`, so a search for part of a Greek word could miss. Upper case alone leaves `ẞ` different from `ß`, and `ϴ` from `θ`, so the text is lower-cased first. This also makes `ß` match `ss`, which is harmless.

**Sorting.** Fixed map of SQL expressions: `createdAt` sorts by `id` in the chosen direction, `priority` by a `CASE` rank then `id ASC`, `dueDate` by `due_date IS NULL`, then `due_date` in the chosen direction, then `id ASC`. Sorting `createdAt` by timestamp was rejected because timestamps can repeat.

**Total.** A `COUNT(*)` with the same `WHERE` and bindings as the page query, so the two cannot disagree. Both run synchronously in one request, so no transaction is needed.

**Subtasks.** Loaded with one query per todo on the page, at most 100, through the `subtasks_todo_id` index. Reading every subtask for one page was rejected because its cost grows with the whole table.

**Today.** The service computes today's UTC date from `new Date()` and passes it to the repository. The app and tests share a process, so tests can mock `Date`.

**Repeated parameters.** Express's default query parser gives an array for a repeated parameter. Validation rejects arrays for seven parameters and takes the first item for `search` and `categoryId`.

**Category id.** Use `toRowId`. For an id it cannot read it gives null, and `category_id = NULL` matches nothing, not the todos without a category.

## Risks / Trade-offs

- [Search scans every matching row] → Acceptable for this app's size; stored keys can be added later without changing the API.
- [Todos added or changed between requests can shift pages] → Normal for numbered pages.
- [Clients relying on the full list see only 20] → Required by the ticket and marked BREAKING in the proposal.
