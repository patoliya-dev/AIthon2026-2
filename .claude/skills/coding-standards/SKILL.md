---
name: coding-standards
description: Stack, folder layout, conventions and commands for the app in projects/todo-api. Use when designing, writing, testing or reviewing its code.
---

# Coding standards

## Stack
- Node.js 22.20 or newer, TypeScript run directly by Node (no build step), ES modules
- Express 5, and SQLite through the built-in `node:sqlite`
- Tests: `node:test`, `node:assert/strict` and `fetch`
- Add a dependency only when the approved design names it

Node strips types without transforming them. Import with the `.ts` extension, use `import type` for types, and avoid enums, namespaces and constructor parameter properties. In `tsconfig.json` set `strict`, `noEmit`, `allowImportingTsExtensions`, `verbatimModuleSyntax` and `erasableSyntaxOnly`.

## Layout of `projects/todo-api/`
```
src/server.ts        reads settings, opens the database, listens
src/app.ts           createApp(db): middleware and routes, does not listen
src/db.ts            opens SQLite and applies migrations
src/errors.ts        ApiError(status, message) and the error handler
src/<feature>/       routes.ts (HTTP), service.ts (rules), repository.ts (SQL), validation.ts
public/              the web page served at /ui: plain HTML, CSS and JavaScript
test/                *.test.ts by feature, shared helpers in helpers.ts
```
Routes call services, and services call repositories. Business rules live only in services, so every endpoint obeys them. SQL lives only in repositories.

## Commands, from the repo root
| Purpose | Command |
|---|---|
| Install and start on port 8080 | `npm --prefix projects/todo-api start` |
| Install and run all tests | `npm --prefix projects/todo-api test` |
| Type check | `npm --prefix projects/todo-api run typecheck` |

`prestart` and `pretest` run `npm install --no-audit --no-fund`, so both work from a fresh clone. The test script is `node --test "test/**/*.test.ts"`. Commit `package-lock.json`. `PORT` and `DB_PATH` are optional; resolve the default database path from the app folder, not the current directory, and create its folder if missing.

## API
- Every error is `{"error": "<message>"}`, using the exact text in the spec. This includes malformed JSON, a body that is not an object, unknown routes and unexpected failures. Unexpected failures return a generic 500 and are logged, never exposed.
- Validate everything before writing anything. Check types as well as values: a number is not a valid title.
- Tell a missing field from `null`. PATCH changes only the fields sent.
- When several errors apply, use this order unless the spec says otherwise: malformed body, 404 for the resource in the path, 400 in the order fields are listed in the spec, then 409.
- Dates must exist in the calendar, so `2026-02-30` is invalid. Compare dates and times in UTC. Store timestamps as ISO strings with milliseconds.
- Parse numeric query values strictly: `1.5`, `1abc` and an empty value are not integers. A repeated query parameter is invalid.
- Send 204 with no body.

## Database
- Use bound parameters for every value. Choose sort columns and directions from a fixed map.
- Turn on foreign keys. Wrap multi-step writes in a transaction.
- Keep migrations in an ordered list tracked by `PRAGMA user_version`. Add new ones and never edit an old one, because existing databases must keep working.
- Give every list a stable order by ending the sort with creation order.
- Escape `%`, `_` and the escape character in `LIKE` searches. SQLite ignores case only for ASCII, so handle other letters explicitly where case must not matter.

## Tests
- Start `createApp` on port 0 with its own in-memory or temporary database, and close both afterwards. Never use port 8080 or the real database.
- Tests must not depend on order, on each other or on today's date being a particular day.
- Check the status and the whole error body.

## Code style
Small functions, clear names, no `any`, no dead code. Comment only on why something is done.
