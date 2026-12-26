# Spec Delta

## MODIFIED Requirements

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
