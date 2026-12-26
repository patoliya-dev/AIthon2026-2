# Tasks

## 1. Implementation

- [x] 1.1 Create `projects/todo-api/` with `package.json` (start, test and typecheck scripts, `prestart` and `pretest`), `package-lock.json` and `tsconfig.json`; the type check runs
- [x] 1.2 Add `src/db.ts` with the first migration for categories, todos and subtasks, foreign keys on, and creation of the database folder
- [x] 1.3 Add `src/errors.ts` and `src/app.ts`: error format, body reading, 404 `Not found` and 500 `Internal server error` as in the `api-conventions` spec
- [x] 1.4 Add the categories feature: create, list, delete, unique name and the in-use rule
- [x] 1.5 Add the todos feature: create, list, get, change, delete, field validation and the open-subtasks rule
- [x] 1.6 Add the subtasks feature: add, change, delete, the done-todo rule and updating the todo's `updatedAt`
- [x] 1.7 Add `src/server.ts` with `PORT` (default 8080) and `DB_PATH`; data is still there after a restart
- [x] 1.8 Update the README "Run the app" section: remove the note that the commands do not work yet

## 2. Tests

- [x] 2.1 Add `test/helpers.ts`: start the app on port 0 with its own database, send requests, and close both
- [x] 2.2 Test categories: endpoints, name rules, uniqueness and the in-use rule (AC1, AC4, AC5)
- [x] 2.3 Test creating, listing, getting and deleting todos, with defaults and every field's limits and errors (AC1, AC2, AC5)
- [x] 2.4 Test changing todos: only sent fields, null, empty PATCH, `updatedAt` and the open-subtasks rule (AC3, AC4, AC5)
- [x] 2.5 Test subtasks: endpoints, ignored `done`, title rules, `updatedAt` and the done-todo rule (AC1, AC2, AC3, AC4, AC5)
- [x] 2.6 Test shared rules: unreadable bodies, ignored fields, error order, unknown routes and rejected requests changing nothing (AC1, AC5)
- [x] 2.7 Test that data survives closing and reopening the same database file, and that ids are not reused (AC6)
- [x] 2.8 From a fresh copy without `node_modules`, run both README commands and check the app answers on port 8080 (AC7); confirm the full suite passes and covers AC1 to AC5 (AC8)
