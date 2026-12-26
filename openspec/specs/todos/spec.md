# todos Specification

## Purpose
Lets a user create, read, change and delete todos with a status, priority, due date and category, and defines the todo returned by every todo and subtask endpoint.

## Requirements

### Requirement: Todo representation
A todo SHALL be returned with exactly the fields `id`, `title`, `description`, `status`, `priority`, `dueDate`, `categoryId`, `subtasks`, `createdAt` and `updatedAt`. Ids SHALL be text, unset optional fields SHALL be null, and timestamps SHALL be UTC with milliseconds, such as `2026-12-26T05:00:00.000Z`.

#### Scenario: AC1 Full todo
- **WHEN** a client sends POST /todos with `{"title": "Prepare demo", "priority": "HIGH", "dueDate": "2026-12-31"}`
- **THEN** the response is 201 with a text `id`, `title` `Prepare demo`, `description` null, `status` `TODO`, `priority` `HIGH`, `dueDate` `2026-12-31`, `categoryId` null, `subtasks` `[]`, and equal `createdAt` and `updatedAt` in the form `YYYY-MM-DDTHH:mm:ss.sssZ`

### Requirement: Create a todo
POST /todos SHALL create a todo and return 201 with it. Fields not sent SHALL take their defaults: `status` TODO, `priority` MEDIUM, and null for `description`, `dueDate` and `categoryId`. Null sent for those last three SHALL mean the same as not sent. `subtasks` SHALL always start as `[]`, and any value sent for it SHALL be ignored.

#### Scenario: AC2 Defaults
- **WHEN** a client sends POST /todos with `{"title": "A"}`
- **THEN** the response is 201 with `status` `TODO`, `priority` `MEDIUM`, `description`, `dueDate` and `categoryId` null, and `subtasks` `[]`

#### Scenario: AC1 All fields sent
- **WHEN** a client sends POST /todos with a valid value for every field, including an existing `categoryId`
- **THEN** the response is 201 and returns each value sent

#### Scenario: AC2 Null for optional fields
- **WHEN** a client sends POST /todos with `{"title": "A", "description": null, "dueDate": null, "categoryId": null}`
- **THEN** the response is 201 with those three fields null

#### Scenario: AC1 Subtasks are ignored on create
- **WHEN** a client sends POST /todos with `{"title": "A", "subtasks": [{"title": "B"}]}` or `{"title": "A", "subtasks": 5}`
- **THEN** the response is 201 with `subtasks` `[]`

#### Scenario: AC1 Created as done
- **WHEN** a client sends POST /todos with `{"title": "A", "status": "DONE"}`
- **THEN** the response is 201 with `status` `DONE`

### Requirement: Todo title
A todo title SHALL be trimmed of surrounding spaces and then be 1 to 100 Unicode characters. POST /todos without a title, and POST or PATCH with a title that is null, not text, empty or only spaces, SHALL return 400 `Title is required`. A longer title SHALL return 400 `Title must be 100 characters or less`.

#### Scenario: AC5 Missing or empty title
- **WHEN** a client sends POST /todos with `{}`, or POST /todos or PATCH /todos/{id} with a `title` of null, `123`, `""` or `"   "`
- **THEN** the response is 400 `{"error": "Title is required"}`

#### Scenario: AC5 Title too long
- **WHEN** a client sends POST /todos or PATCH /todos/{id} with a title of 101 characters
- **THEN** the response is 400 `{"error": "Title must be 100 characters or less"}`

#### Scenario: AC1 Title at the limit after trimming
- **WHEN** a client sends POST /todos with a title of 100 characters surrounded by spaces, or of 100 emoji that are one code point each
- **THEN** the response is 201 and the title is returned without the surrounding spaces

### Requirement: Todo description
A description SHALL be text of any length the request body allows, saved exactly as sent, or null. Any other type SHALL return 400 `Invalid request body`.

#### Scenario: AC5 Description is not text
- **WHEN** a client sends POST /todos with `{"title": "A", "description": 5}` or PATCH /todos/{id} with `{"description": {}}`
- **THEN** the response is 400 `{"error": "Invalid request body"}`

#### Scenario: AC1 Description is kept as sent
- **WHEN** a client sends POST /todos with a `description` of `""` or `" note "`
- **THEN** the response is 201 and returns the same text

### Requirement: Todo status and priority
In POST and PATCH, `status` SHALL be exactly TODO, IN_PROGRESS or DONE, and `priority` exactly LOW, MEDIUM or HIGH. Any other value sent, including null, another type or another case, SHALL return 400 with the field's message.

#### Scenario: AC5 Invalid status
- **WHEN** a client sends POST /todos or PATCH /todos/{id} with an otherwise valid body and a `status` of `"done"`, `"OPEN"`, `""`, `1` or null
- **THEN** the response is 400 `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`

#### Scenario: AC5 Invalid priority
- **WHEN** a client sends POST /todos or PATCH /todos/{id} with an otherwise valid body and a `priority` of `"high"`, `"URGENT"`, `""`, `1` or null
- **THEN** the response is 400 `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

### Requirement: Todo due date
A `dueDate` SHALL be null or text in the form YYYY-MM-DD naming a date that exists in the calendar, past or future. Anything else SHALL return 400 `Invalid due date. Use YYYY-MM-DD`.

#### Scenario: AC5 Invalid due date
- **WHEN** a client sends POST /todos or PATCH /todos/{id} with an otherwise valid body and a `dueDate` of `"2026-02-30"`, `"2027-02-29"`, `"31-12-2026"`, `"2026-1-5"`, `"2026-12-31T00:00:00Z"`, `""` or `20261231`
- **THEN** the response is 400 `{"error": "Invalid due date. Use YYYY-MM-DD"}`

#### Scenario: AC1 Leap day and past date
- **WHEN** a client sends POST /todos with a `dueDate` of `"2028-02-29"` or `"2020-01-01"`
- **THEN** the response is 201 and returns the same date

### Requirement: Todo category
A `categoryId` SHALL be null or the id of an existing category, as text. Anything else SHALL return 400 `Category does not exist`.

#### Scenario: AC5 Unknown category
- **WHEN** a client sends POST /todos or PATCH /todos/{id} with an otherwise valid body and a `categoryId` that no category has, `""`, or a number
- **THEN** the response is 400 `{"error": "Category does not exist"}`

### Requirement: List todos
GET /todos SHALL return 200 with `{"data": [...], "total": n}`, where `data` holds every todo with its subtasks in the order the todos were created and `total` is their number.

#### Scenario: AC1 List in creation order
- **WHEN** todos A, B and C are created in that order, A is then changed, and a client sends GET /todos
- **THEN** the response is 200, `data` holds A, B, C in that order with their subtasks, and `total` is 3

#### Scenario: AC1 Empty list
- **WHEN** no todo exists and a client sends GET /todos
- **THEN** the response is 200 `{"data": [], "total": 0}`

### Requirement: Get a todo
GET /todos/{id} SHALL return 200 with the todo, or 404 `Todo not found` when the id does not exist.

#### Scenario: AC1 Get
- **WHEN** a client sends GET /todos/{id} for an existing todo
- **THEN** the response is 200 with the todo and its subtasks

#### Scenario: AC5 Unknown todo
- **WHEN** a client sends GET, PATCH with `{}`, or DELETE to /todos/{id} with an id that does not exist, such as `999999` or `abc`
- **THEN** the response is 404 `{"error": "Todo not found"}`

### Requirement: Change a todo
PATCH /todos/{id} SHALL change only the accepted fields that are sent, set `updatedAt` to the current time, and return 200 with the todo. Null SHALL clear `description`, `dueDate` or `categoryId`. `subtasks` SHALL be ignored. A PATCH with no accepted field SHALL still succeed and set `updatedAt`.

#### Scenario: AC3 Only the sent field changes
- **WHEN** a client waits a moment and sends PATCH /todos/{id} with `{"priority": "LOW"}`
- **THEN** the response is 200, `priority` is `LOW`, `updatedAt` is later than before, and every other field, including `createdAt`, is unchanged

#### Scenario: AC3 Null clears optional fields
- **WHEN** a client sends PATCH /todos/{id} with `{"description": null, "dueDate": null, "categoryId": null}`
- **THEN** the response is 200 with those three fields null and the others, apart from `updatedAt`, unchanged

#### Scenario: AC3 Nothing to change
- **WHEN** a client waits a moment and sends PATCH /todos/{id} with `{}` or `{"subtasks": []}`
- **THEN** the response is 200, `updatedAt` is later than before, and every other field, including `subtasks`, is unchanged

### Requirement: A todo with open subtasks cannot be done
PATCH /todos/{id} SHALL return 409 `Complete all subtasks first` when `status` is DONE and any subtask of the todo is not done.

#### Scenario: AC4 Open subtask
- **WHEN** a todo has one done and one open subtask and a client sends PATCH /todos/{id} with `{"status": "DONE", "title": "New"}`
- **THEN** the response is 409 `{"error": "Complete all subtasks first"}` and neither status nor title changes

#### Scenario: AC4 All subtasks done or none
- **WHEN** a todo has only done subtasks, or none, and a client sends PATCH /todos/{id} with `{"status": "DONE"}`
- **THEN** the response is 200 with `status` `DONE`

#### Scenario: AC4 Already done
- **WHEN** a todo is DONE and a client sends PATCH /todos/{id} with `{"status": "DONE"}`
- **THEN** the response is 200

### Requirement: Delete a todo
DELETE /todos/{id} SHALL delete the todo and all its subtasks, whatever their state, and return 204 with no body.

#### Scenario: AC1 Delete
- **WHEN** a client sends DELETE /todos/{id} for a todo with subtasks
- **THEN** the response is 204 with no body, GET /todos no longer lists it, and requests to it or its subtasks return 404 `{"error": "Todo not found"}`
