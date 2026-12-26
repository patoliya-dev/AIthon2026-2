# Spec Delta

## MODIFIED Requirements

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
