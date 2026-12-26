# PromptPirates: Jira ticket to tested code

`/build-ticket PROJ-123` reads a Jira ticket, writes a spec, waits for an engineer to approve it, then builds, tests, reviews and commits the change on a branch named after the ticket. When the engineer approves, it also opens the pull request and merges it.

## Setup
1. Install Node.js 22.20 or newer, Git and [Claude Code](https://claude.com/claude-code).
2. Run `npm install -g @fission-ai/openspec@2.4.2`.
3. Clone this repo and run `claude` from its root. Accept the `atlassian` MCP server when asked.
4. Run `/mcp`, choose `atlassian` and sign in to Jira.
5. Install the [GitHub CLI](https://cli.github.com) and run `gh auth login`. Without it, the command can push but you open and merge the pull request yourself.

On Windows, turn on Git symlinks before cloning (`git config --global core.symlinks true`), because `.claude/skills/openspec-*` are links into `.agents/skills/`.

## Build a ticket
```
/build-ticket PROJ-123
```
Before any work starts, the command:
1. Shows your other tickets that have a higher priority, are overdue or due within 3 days, or are already in progress, plus anything blocking this one. You can continue or switch.
2. Asks to assign the ticket to you. It stops if you say no. It skips the question if the ticket is already assigned to the Jira user signed in with `/mcp`.
3. Moves a To Do ticket to In Progress, and sets the start date if it is empty.

After the commit it moves the ticket to In Review, then asks for two separate approvals:
1. To push the branch and open a pull request into `main`.
2. To merge that pull request.

After the merge it moves the ticket to Done and sets its **End date** to that day. The due date is never changed. If you say no, or merge on GitHub yourself, run the command again to carry on from there. It also moves the parent to Done, but only when all of the parent's children are Done. These status moves happen without asking.

The end date needs a date field named `End date` on your Jira tickets. Without it, the command reports Jira's own Resolved date instead.

The command stops to ask questions when a ticket is unclear, and always stops for approval of the spec. If it is interrupted, run it again to continue. It never pushes or merges without your approval.

## Run the app
The app is in `projects/todo-api/`. Run these commands from the repo root.

| Purpose | Command |
|---|---|
| Install and start on port 8080 | `npm --prefix projects/todo-api start` |
| Install and run the tests | `npm --prefix projects/todo-api test` |

Optional settings are listed in `.env.example`.

Once it is running, open http://localhost:8080/ui for a web page that uses every endpoint below. It works on phones, tablets and desktops. Its **API calls** button lists each endpoint with the calls made so far.

## API
The base URL is `http://localhost:8080`. There is no login.

| Method | Path | Purpose | Success |
|---|---|---|---|
| GET | `/categories` | List categories | 200 `{"data": [...]}` |
| POST | `/categories` | Create a category | 201, the category |
| DELETE | `/categories/:id` | Delete a category that no todo uses | 204 |
| GET | `/todos` | List, search, filter, sort and page todos | 200 `{"data": [...], "total", "page", "limit"}` |
| POST | `/todos` | Create a todo | 201, the todo |
| GET | `/todos/:id` | Get one todo with its subtasks | 200, the todo |
| PATCH | `/todos/:id` | Change the fields sent | 200, the todo |
| DELETE | `/todos/:id` | Delete a todo and its subtasks | 204 |
| POST | `/todos/:id/subtasks` | Add a subtask | 201, the whole todo |
| PATCH | `/todos/:id/subtasks/:subtaskId` | Rename, complete or reopen a subtask | 200, the whole todo |
| DELETE | `/todos/:id/subtasks/:subtaskId` | Delete a subtask | 204 |

### Query parameters of `GET /todos`
All are optional and can be combined.

| Parameter | Values | Default |
|---|---|---|
| `status` | `TODO`, `IN_PROGRESS`, `DONE`, in any case | all |
| `priority` | `LOW`, `MEDIUM`, `HIGH`, in any case | all |
| `categoryId` | A category id | all |
| `search` | Text to find in the title or description, ignoring case | none |
| `overdue` | `true` keeps todos that are not done and were due before today (UTC); `false` keeps all | `false` |
| `sort` | `createdAt`, `dueDate`, `priority` | `createdAt` |
| `order` | `asc`, `desc` | `asc` |
| `page` | A number from 1 | `1` |
| `limit` | A number from 1 to 100 | `20` |

### Request bodies
Bodies are JSON objects of at most 1 MB.

| Body | Field | Rules |
|---|---|---|
| Category | `name` | Required. Unique, ignoring case |
| Todo | `title` | Required when creating. 1 to 100 characters |
| | `description` | Text or `null` |
| | `status` | `TODO` (default), `IN_PROGRESS` or `DONE` |
| | `priority` | `LOW`, `MEDIUM` (default) or `HIGH` |
| | `dueDate` | `YYYY-MM-DD` or `null` |
| | `categoryId` | The id of an existing category, as text, or `null` |
| Subtask | `title` | Required when creating. 1 to 100 characters |
| | `done` | `true` or `false`. Only when changing a subtask |

### Errors
Every error is `{"error": "<message>"}`.

| Status | When |
|---|---|
| 400 | The body, a field or a query parameter is invalid |
| 404 | The category, todo, subtask or route does not exist |
| 409 | The category name is taken, or a todo uses the category being deleted |
| 409 | A todo with open subtasks is set to `DONE`, or a subtask is added to or reopened in a done todo |
| 500 | An unexpected failure |

### Example
```
curl -X POST http://localhost:8080/todos \
  -H 'Content-Type: application/json' \
  -d '{"title": "Write the release notes", "priority": "HIGH", "dueDate": "2027-01-15"}'

curl 'http://localhost:8080/todos?status=TODO&sort=dueDate&limit=10'
```

## Agents
| Agent | Responsibility |
|---|---|
| ticket-manager | Does everything in Jira: reads the ticket, checks your queue, assigns, moves status, sets the start and end dates, comments |
| git-manager | Prepares the branch, makes the final check, archives the spec and commits. Pushes, opens the pull request and merges it once you approve |
| analyst | Finds gaps in the ticket and drafts the spec |
| developer | Implements the approved tasks |
| tester | Tests each acceptance criterion |
| reviewer | Checks spec match, security and quality, read-only |
| due-soon | Lists your not-started tickets that are overdue or due within 7 days. Not part of `/build-ticket`; ask "use the due-soon agent" |

The main Claude session only starts the agents, passes results between them and talks to you, because agents cannot ask you questions.

## Skills
| Skill | Source |
|---|---|
| build-ticket, coding-standards | Written for this repo |
| openspec, openspec-propose, openspec-apply-change, openspec-archive-change, openspec-explore, openspec-sync-specs, openspec-update-change | Generated by OpenSpec 2.4.2 |

## Claude models
Claude Opus 5.6. The analyst, developer, tester and reviewer use whichever model the session uses. To save time and tokens, ticket-manager and git-manager use Sonnet and due-soon uses Haiku; change `model` in `.claude/agents/` to override this.

## Manual edits
None so far.

## Key prompts
See [docs/prompts.md](docs/prompts.md).

## Practice ticket results
See [docs/test-results.md](docs/test-results.md) for the specs, commits and test results.
