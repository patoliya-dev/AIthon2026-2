# Design

## Context

There is no code yet. The stack and folder layout come from the coding-standards skill; this file records only what that leaves open.

## Goals / Non-Goals

**Goals:** a schema and structure that keep the business rules in one place and hold after a restart.

**Non-Goals:** support for several app processes sharing one database.

## Decisions

**Dependencies.** Runtime: `express` 5. Development: `typescript`, `@types/node`, `@types/express`. Nothing else.

**Three tables.** `categories(id, name, name_key)`, `todos(...)` and `subtasks(id, todo_id, title, done)`. `subtasks.todo_id` cascades on delete and `todos.category_id` restricts it. Subtasks as JSON inside the todo row was rejected, because ids and single-subtask changes would need hand-written handling.

**Ids.** `INTEGER PRIMARY KEY AUTOINCREMENT`, returned as text. Plain integer keys can be reused after a delete, and creation order is then simply id order. An id from a client matches only if it is the exact text the app returns, so `01`, `1.0` and `1abc` are not found.

**Category uniqueness.** `name_key` holds the trimmed name after JavaScript `normalize('NFC').toLowerCase().normalize('NFC')`, with a unique index. SQLite's `NOCASE` ignores case only for ASCII.

**Reading bodies.** Parse JSON only on POST and PATCH routes, for any Content-Type, with a 1 MB limit. This leaves GET and DELETE bodies unread and lets unknown routes give 404. Every parser failure, including size, charset and encoding errors, becomes 400 `Invalid request body`. A path that cannot be decoded, such as `/todos/%`, becomes 404 `Not found`.

**Two sources of `Invalid request body`.** An unreadable or non-object body is rejected before the 404 check. A wrong type for `description` or `done` is a field error and comes after it, in field order.

**Checks and writes together.** Each service call that writes runs its lookups, rule checks and write in one transaction, so a rejected request changes nothing.

**Settings.** `DB_PATH` defaults to `data/todo.db`; a relative path is resolved from `projects/todo-api/`, which matches `.env.example`. `*.db` files are already ignored by Git.

## Risks / Trade-offs

- [`node:sqlite` prints an experimental warning on Node 22] → Harmless; leave it visible.
- [Port 8080 is already in use] → The app exits with the error; `PORT` changes the port.
- [Two changes in the same millisecond share an `updatedAt`] → Tests wait a few milliseconds before checking that it is later.
