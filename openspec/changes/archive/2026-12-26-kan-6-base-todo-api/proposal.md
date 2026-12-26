# Proposal

KAN-6: Create the base Todo API with categories and subtasks

Acceptance criteria, word for word:

- **AC1.** All category, todo and subtask endpoints work as described.
- **AC2.** Default values are set when fields are not sent.
- **AC3.** PATCH changes only the fields sent and updates updatedAt.
- **AC4.** All three business rules are enforced.
- **AC5.** Every error returns the listed status code and exact message.
- **AC6.** Data is still there after the app restarts.
- **AC7.** From a fresh clone, one command installs and starts the app on port 8080 and one command runs the tests. Both are in the README.
- **AC8.** Automated tests cover AC1 to AC5 and all pass.

## Why

Users need to organise their work with todos that have categories, priorities, due dates and subtasks. The repo has no application yet, so this change also creates the app.

## What Changes

- New app in `projects/todo-api/` with 11 endpoints for categories, todos and subtasks.
- Three business rules: no DONE with open subtasks, no new or reopened subtasks on a DONE todo, no deleting a category in use.
- One error format with exact messages, and data that survives a restart.
- README describes the start and test commands as working.

## Capabilities

### New Capabilities
- `api-conventions`: error format and order, request bodies, persistence, and how the app is started and tested
- `categories`: creating, listing and deleting categories
- `todos`: creating, reading, changing and deleting todos
- `subtasks`: adding, changing and deleting the subtasks of a todo

### Modified Capabilities

None.

## Confirmed decisions

From the engineer's comment on the ticket:

1. `subtasks` in POST or PATCH /todos, and `done` in POST /todos/{id}/subtasks, are ignored.
2. A wrong JSON type is a 400 with the field's own message, or `Invalid request body` where none is listed.
3. Titles and category names are trimmed before saving, counting and comparing.
4. Adding, changing or deleting a subtask updates the todo's `updatedAt`.
5. Timestamps include milliseconds, unlike the ticket's example.

## Assumptions

- **Ids** are text, as in the example, and are not reused. A number sent as `categoryId` is a wrong type: `Category does not exist`.
- **null** counts as not set for `description`, `dueDate` and `categoryId` in POST too. For any other validated field it is invalid, even in POST: `status: null` does not give the default.
- **Other fields** sent by the client, such as `id`, `createdAt` or unknown names, are ignored.
- **PATCH with nothing to change**, such as `{}`, returns 200 and updates `updatedAt`.
- **Values:** status and priority are case-sensitive. Due dates must exist in the calendar and may be in the past. Descriptions are kept as sent, including `""`. Title length counts Unicode characters, so an emoji code point is one. Category names have no length limit.
- **Category names** keep the case they were sent in. Uniqueness ignores case in all alphabets, and equivalent Unicode encodings of a letter count as the same.
- **DONE todos:** a todo may be created as DONE. Renaming or deleting a subtask, or sending `done: true`, is still allowed on a DONE todo.
- **Error order:** unreadable body, 404 for the path, 400 in field order, then 409. A rejected request changes nothing.
- **Bodies** are read as JSON whatever the Content-Type. An empty body or one over 1 MB is `Invalid request body`. Bodies on GET and DELETE are ignored.
- **Unlisted errors:** an unknown route or method is 404 `Not found`; an unexpected failure is 500 `Internal server error`.
- **Lists** of categories and subtasks are in creation order, like todos.
- **Settings:** `PORT` and `DB_PATH` are read from the environment; a `.env` file is not loaded.

## Out of scope

UI, login, search, filters, pagination and deployment. Also renaming a category and fetching one category or subtask, which have no endpoint in the ticket.

## Impact

New code in `projects/todo-api/` and a README edit. New dependency: Express 5, plus TypeScript and type packages for type checking. No existing behaviour or stored data is affected.
