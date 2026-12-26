# Proposal

KAN-7: Add search, filters, sorting and pagination to the todo list

Acceptance criteria, word for word:

- **AC1.** Each filter works alone, and several filters together return only todos that match all of them.
- **AC2.** status, priority and search are not case-sensitive.
- **AC3.** Priority sorts LOW, MEDIUM, HIGH in asc order.
- **AC4.** Todos without a due date come last when sorting by dueDate, in both orders. Ties stay in the order they were created.
- **AC5.** Pages return the right todos and the right total. A page past the end returns an empty list.
- **AC6.** An invalid value returns 400 with one of these messages:
  - Invalid status. Allowed values: TODO, IN_PROGRESS, DONE
  - Invalid priority. Allowed values: LOW, MEDIUM, HIGH
  - Invalid overdue. Allowed values: true, false
  - Invalid sort. Allowed values: createdAt, dueDate, priority
  - Invalid order. Allowed values: asc, desc
  - Invalid page. Use a number from 1
  - Invalid limit. Use a number from 1 to 100
- **AC7.** An unknown categoryId returns 200 and an empty list.
- **AC8.** Automated tests cover AC1 to AC7, and all existing tests pass.

## Why

GET /todos returns every todo in creation order, so users cannot quickly find what needs attention.

## What Changes

- GET /todos accepts `status`, `priority`, `categoryId`, `search`, `overdue`, `sort`, `order`, `page` and `limit`, all optional.
- **BREAKING**: without parameters it returns only the first 20 todos. Clients with more must page.
- **BREAKING**: every list response gains `page` and `limit`, and `total` counts all matches, so it can exceed the length of `data`.
- **BREAKING**: these query parameters were ignored before; now they filter the list or return 400.

## Capabilities

### New Capabilities

None.

### Modified Capabilities
- `todos`: the list response is paged, and filters, search, sorting and their errors are added
- `api-conventions`: the error order covers query parameters, and the fresh-clone response shows the new fields

## Existing tests that may change

AC8 says all existing tests pass, but these two in `projects/todo-api/test/todos.test.ts` compare the whole list body. Only `page: 1, limit: 20` may be added to the expected bodies named here; nothing else in any existing test may change.

- `KAN-6 AC1: todos are listed in creation order with their subtasks and total`: the empty list and the three-todo list
- `KAN-6 AC1: deleting a todo removes it and its subtasks, and leaves other todos alone`: the list after the delete

## Confirmed decisions

From the engineer:

1. **Repeated `search` or `categoryId`:** the first value is used and the rest are ignored, with no error. This is an agreed exception to the coding-standards rule that a repeated query parameter is invalid. The other seven return 400 with their AC6 message when repeated.
2. **`search` spaces:** both ends are trimmed and inner spaces kept. Empty or only spaces means no filter. When `search` is repeated, the first value decides even if it is blank.

## Assumptions

- **Case:** `sort`, `order` and `overdue` are case-sensitive, because AC2 does not list them. POST and PATCH stay case-sensitive for `status` and `priority`.
- **Empty values** are invalid for the seven parameters in AC6, and their values are not trimmed.
- **`page` and `limit`** are digits only; leading zeros are accepted. A `page` above 9007199254740991 is invalid, because it cannot be returned exactly.
- **Several invalid values:** the first in the ticket's parameter order is reported.
- **Unknown parameters**, including `status[]`, are ignored, like unknown body fields.
- **`categoryId`** that is empty or malformed matches nothing, as in AC7.
- **`search`** looks in title and description, not subtasks. `%` and `_` are ordinary characters. Case is ignored in every alphabet and equivalent Unicode encodings match.
- **`overdue`:** a todo due today is not overdue. With `status=DONE` the list is empty.
- **`sort=createdAt&order=desc`** is exact reverse creation order, even within one millisecond. `order` without `sort` applies to `createdAt`.
- **Ties** in `dueDate` and `priority` stay oldest first in both orders, including todos without a due date.
- **Past the last page**, `total` is still the full count, and `page` and `limit` are returned as requested.

## Out of scope

UI changes, saved filters and filtering by several values at once.

## Impact

The todos feature in `projects/todo-api/src/` and its tests. No new dependency, no migration and no effect on stored data.
