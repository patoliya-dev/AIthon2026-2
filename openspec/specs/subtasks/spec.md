# subtasks Specification

## Purpose
Lets a user break a todo into smaller steps and tick them off, while keeping a DONE todo free of open steps. A subtask is `{ id, title, done }`, where `id` is text set by the app.

## Requirements

### Requirement: Add a subtask
POST /todos/{id}/subtasks SHALL add a subtask to the todo and return 201 with the whole todo, whose `subtasks` are in the order they were created. A new subtask SHALL have `done` false, and any value sent for `done` SHALL be ignored.

#### Scenario: AC1 Add
- **WHEN** a client sends POST /todos/{id}/subtasks with `{"title": "First"}` and then `{"title": "Second"}`
- **THEN** each response is 201 with the todo, and the last one's `subtasks` hold `First` then `Second`, each with a text `id` and `done` false

#### Scenario: AC2 Done is ignored on create
- **WHEN** a client sends POST /todos/{id}/subtasks with `{"title": "A", "done": true}` or `{"title": "A", "done": "yes"}`
- **THEN** the response is 201 and the new subtask has `done` false

### Requirement: Subtask title
A subtask title SHALL follow the same rules as a todo title: trimmed, then 1 to 100 Unicode characters, with 400 `Title is required` or 400 `Title must be 100 characters or less` otherwise.

#### Scenario: AC5 Missing or empty title
- **WHEN** a client sends POST /todos/{id}/subtasks with `{}`, or POST or PATCH a subtask with a `title` of null, `123`, `""` or `"   "`
- **THEN** the response is 400 `{"error": "Title is required"}`

#### Scenario: AC5 Title too long
- **WHEN** a client sends POST or PATCH for a subtask with a title of 101 characters
- **THEN** the response is 400 `{"error": "Title must be 100 characters or less"}`

#### Scenario: AC1 Title at the limit after trimming
- **WHEN** a client sends POST /todos/{id}/subtasks with a title of 100 characters surrounded by spaces
- **THEN** the response is 201 and the subtask's title is saved without the surrounding spaces

### Requirement: Change a subtask
PATCH /todos/{id}/subtasks/{subtaskId} SHALL change only `title` or `done`, whichever is sent, and return 200 with the whole todo. A `done` that is not true or false, including null, SHALL return 400 `Invalid request body`.

#### Scenario: AC3 Only the sent field changes
- **WHEN** a client sends PATCH for a subtask with `{"done": true}` and then with `{"title": "New"}`
- **THEN** each response is 200 with the todo, the first changes only `done`, the second changes only `title`, and other subtasks are unchanged

#### Scenario: AC5 Done is not a boolean
- **WHEN** a client sends PATCH for a subtask with a `done` of `"true"`, `1` or null
- **THEN** the response is 400 `{"error": "Invalid request body"}`

### Requirement: Delete a subtask
DELETE /todos/{id}/subtasks/{subtaskId} SHALL delete the subtask, whatever the todo's status, and return 204 with no body.

#### Scenario: AC1 Delete
- **WHEN** a client sends DELETE for one of a todo's two subtasks
- **THEN** the response is 204 with no body and GET /todos/{id} returns only the other subtask

#### Scenario: AC4 Deleting the last open subtask
- **WHEN** a todo's only open subtask is deleted and a client sends PATCH /todos/{id} with `{"status": "DONE"}`
- **THEN** the response is 200

### Requirement: Missing todo or subtask
Every subtask endpoint SHALL return 404 `Todo not found` when the todo does not exist. PATCH and DELETE SHALL return 404 `Subtask not found` when that todo has no such subtask, even if another todo has it.

#### Scenario: AC5 Unknown todo
- **WHEN** a client sends a valid POST, PATCH or DELETE for a subtask under a todo id that does not exist
- **THEN** the response is 404 `{"error": "Todo not found"}`

#### Scenario: AC5 Unknown subtask
- **WHEN** a client sends PATCH with `{"done": true}` or DELETE for a subtask id that does not exist or belongs to another todo
- **THEN** the response is 404 `{"error": "Subtask not found"}` and the other todo is unchanged

### Requirement: Subtask changes update the todo
A successful subtask POST, PATCH or DELETE SHALL set the todo's `updatedAt` to the current time and leave its `createdAt` unchanged. A PATCH that sends neither `title` nor `done` SHALL succeed and count as a change.

#### Scenario: AC3 updatedAt of the todo
- **WHEN** a client waits a moment before each of adding, changing and deleting a subtask
- **THEN** the todo's `updatedAt` is later after each request and `createdAt` is unchanged

#### Scenario: AC3 Nothing to change
- **WHEN** a client waits a moment and sends PATCH for a subtask with `{}`
- **THEN** the response is 200, the subtask is unchanged and the todo's `updatedAt` is later than before

### Requirement: A done todo gets no open subtasks
While a todo is DONE, adding a subtask, or sending `done` false for one of its subtasks, SHALL return 409 `Todo is already done`. Other subtask changes SHALL be allowed.

#### Scenario: AC4 Add to a done todo
- **WHEN** a todo is DONE and a client sends POST /todos/{id}/subtasks with `{"title": "A"}`
- **THEN** the response is 409 `{"error": "Todo is already done"}` and no subtask is added

#### Scenario: AC4 Reopen in a done todo
- **WHEN** a todo is DONE and a client sends PATCH for one of its subtasks with `{"title": "New", "done": false}`
- **THEN** the response is 409 `{"error": "Todo is already done"}` and neither title nor `done` changes

#### Scenario: AC4 Allowed changes in a done todo
- **WHEN** a todo is DONE and a client sends PATCH for one of its subtasks with `{"title": "New"}` or `{"done": true}`, or sends DELETE for it
- **THEN** the request succeeds with 200 or 204 and the todo stays DONE

#### Scenario: AC4 After moving out of done
- **WHEN** a DONE todo is changed to `IN_PROGRESS` and a client then adds a subtask or reopens one
- **THEN** the request succeeds with 201 or 200

#### Scenario: AC5 Invalid title on a done todo
- **WHEN** a todo is DONE and a client sends POST /todos/{id}/subtasks with `{"title": ""}`
- **THEN** the response is 400 `{"error": "Title is required"}`
