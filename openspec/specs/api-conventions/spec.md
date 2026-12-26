# api-conventions Specification

## Purpose
Rules shared by every endpoint of the Todo API: the error format, which error wins, how request bodies are read, how data is kept, and how the app is started and tested.

## Requirements

### Requirement: Error format
Every error response SHALL be JSON of exactly the form `{"error": "<message>"}`. An unknown route, or a method a route does not support, SHALL return 404 `Not found`. An unexpected failure SHALL return 500 `Internal server error` without exposing details.

#### Scenario: AC5 Error body has only the message
- **WHEN** a client sends GET /todos/{id} with an id that does not exist
- **THEN** the response is 404 and the whole body is `{"error": "Todo not found"}`

#### Scenario: AC5 Unknown route
- **WHEN** a client sends GET /unknown or PUT /todos
- **THEN** the response is 404 `{"error": "Not found"}`

#### Scenario: AC5 Unexpected failure
- **WHEN** a request fails for a reason the API does not anticipate
- **THEN** the response is 500 `{"error": "Internal server error"}`

### Requirement: Request bodies
Every POST and PATCH endpoint SHALL require a body that is a JSON object of at most 1 MB, and SHALL otherwise return 400 `Invalid request body`. The body SHALL be read as JSON whatever the Content-Type header says. A body sent with GET or DELETE SHALL be ignored.

#### Scenario: AC5 Body is not valid JSON
- **WHEN** a client sends POST /todos with the body `{"title": `
- **THEN** the response is 400 `{"error": "Invalid request body"}`

#### Scenario: AC5 Body is not an object
- **WHEN** a client sends POST or PATCH to any endpoint that accepts it, with the body `[]`, `null`, `"text"`, `5` or no body
- **THEN** the response is 400 `{"error": "Invalid request body"}`

#### Scenario: AC1 Content-Type is missing or different
- **WHEN** a client sends POST /todos with `{"title": "A"}` and Content-Type `text/plain`
- **THEN** the response is 201

### Requirement: Unrecognised fields are ignored
The API SHALL ignore body fields that an endpoint does not accept, whatever their value, including `id`, `createdAt` and `updatedAt`.

#### Scenario: AC1 Client sends fields set by the app
- **WHEN** a client sends POST /todos with `{"title": "A", "id": "999", "createdAt": 5, "colour": "red"}`
- **THEN** the response is 201, `id` and `createdAt` are set by the app, and there is no `colour` field

### Requirement: Error order
When several errors apply, the API SHALL return the first in this order: a body that is not a JSON object; 404 for the resources in the path, the todo before the subtask; 400 for fields, in the order title, description, status, priority, dueDate, categoryId for todos and title, done for subtasks; then 409. For GET /todos, 400 SHALL follow the order status, priority, overdue, sort, order, page, limit.

#### Scenario: AC5 Unreadable body before missing resource
- **WHEN** a client sends PATCH /todos/{id} with an unknown id and a body that is not valid JSON
- **THEN** the response is 400 `{"error": "Invalid request body"}`

#### Scenario: AC5 Missing resource before invalid field
- **WHEN** a client sends PATCH /todos/{id} with an unknown id and `{"title": ""}` or `{"description": 5}`
- **THEN** the response is 404 `{"error": "Todo not found"}`

#### Scenario: AC5 Several invalid fields
- **WHEN** a client sends POST /todos with `{"title": "A", "priority": "X", "status": "X", "dueDate": "X"}`
- **THEN** the response is 400 `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`

#### Scenario: AC5 Invalid field before conflict
- **WHEN** a todo has an open subtask and a client sends PATCH /todos/{id} with `{"status": "DONE", "categoryId": "unknown"}`
- **THEN** the response is 400 `{"error": "Category does not exist"}`

#### Scenario: KAN-7 AC6 Several invalid query parameters
- **WHEN** a client sends GET /todos?limit=0&sort=title&priority=X
- **THEN** the response is 400 `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

### Requirement: Rejected requests change nothing
A request that returns an error SHALL leave all stored data unchanged, including `updatedAt`.

#### Scenario: AC5 One valid and one invalid field
- **WHEN** a client sends PATCH /todos/{id} with `{"title": "New", "priority": "X"}`
- **THEN** the response is 400 and a later GET /todos/{id} returns the todo exactly as it was before

### Requirement: Data survives a restart
The API SHALL keep all categories, todos, subtasks and tags when the app stops and starts again with the same database.

#### Scenario: AC6 Restart
- **WHEN** a category, a todo in that category and a subtask are created, and the app is stopped and started again
- **THEN** GET /categories and GET /todos return the same data as before, with the same ids and timestamps

#### Scenario: AC6 Ids are not reused
- **WHEN** a todo is deleted, the app is restarted and a new todo is created
- **THEN** the new todo's `id` differs from the deleted one's

#### Scenario: MPP-1 AC7 Tags survive a restart
- **WHEN** tag `Technology` is created, the app is stopped and started again with the same database, and a client sends POST /tags with `{"name": "technology"}`
- **THEN** the response is 409 `{"error": "Tag already exists."}`

#### Scenario: MPP-1 Existing database gains tags
- **WHEN** the app starts on a database created before tags existed, holding categories, todos and subtasks
- **THEN** GET /categories and GET /todos return the same data as before, and POST /tags with `{"name": "News"}` returns 201

### Requirement: Start and test commands
From a fresh clone, one command SHALL install and start the app on port 8080, and one command SHALL install what is needed and run all tests. Both SHALL work from the repo root without other setup and be documented in the README.

#### Scenario: AC7 Start from a fresh clone
- **WHEN** a developer runs `npm --prefix projects/todo-api start` in a fresh clone
- **THEN** the app installs its dependencies and answers GET http://localhost:8080/todos with 200 `{"data": [], "total": 0, "page": 1, "limit": 20}`

#### Scenario: AC7 Test from a fresh clone
- **WHEN** a developer runs `npm --prefix projects/todo-api test` in a fresh clone
- **THEN** the dependencies are installed and all tests run

#### Scenario: AC7 README
- **WHEN** a developer reads the README
- **THEN** it gives both commands and does not say that they do not work yet

#### Scenario: AC8 Automated tests
- **WHEN** the test command runs
- **THEN** each of AC1 to AC5 is covered by at least one test and every test passes
