# Tasks

## 1. Implementation

- [x] 1.1 Add list query validation in `src/todos/validation.ts`: defaults, messages, error order, case, strict numbers and repeated parameters; the type check passes
- [x] 1.2 Add the search key function to the connection and the filtered, sorted and paged list and count to `src/todos/repository.ts`, as in design.md; the type check passes
- [x] 1.3 Connect them in `src/todos/service.ts` (today's UTC date, trimmed search, subtasks) and `src/todos/routes.ts` (`data`, `total`, `page`, `limit`); `GET /todos?status=TODO&priority=HIGH&sort=dueDate&page=1&limit=10` returns 200 with the new shape

## 2. Tests

- [x] 2.1 In `test/todos.test.ts`, add only `page: 1, limit: 20` to the expected list bodies of `KAN-6 AC1: todos are listed in creation order with their subtasks and total` (two bodies) and `KAN-6 AC1: deleting a todo removes it and its subtasks, and leaves other todos alone` (one body); change no other existing test (AC8)
- [x] 2.2 Test each filter alone and all together, search, blank search, overdue around today in UTC, and unknown parameters (AC1, AC2)
- [x] 2.3 Test sorting by each field in both orders, with ties and missing due dates (AC3, AC4)
- [x] 2.4 Test pages, totals, defaults, limit boundaries and pages past the end (AC5)
- [x] 2.5 Test every invalid value and message, repeated parameters and the error order (AC6)
- [x] 2.6 Test unknown, empty, deleted and repeated `categoryId` (AC7)
- [x] 2.7 Run the full suite and the type check; everything passes and AC1 to AC7 are covered (AC8)
