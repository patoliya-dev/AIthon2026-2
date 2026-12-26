# Spec Delta

## MODIFIED Requirements

### Requirement: List todos
GET /todos SHALL return 200 with `{"data": [...], "total": n, "page": n, "limit": n}`. `data` SHALL hold one page of the matching todos, each with its subtasks, and `total` SHALL be the number of matching todos across all pages. Without query parameters, every todo matches, the order is the order the todos were created, `page` is 1 and `limit` is 20. Query parameters the endpoint does not know SHALL be ignored.

#### Scenario: AC1 List in creation order
- **WHEN** todos A, B and C are created in that order, A is then changed, and a client sends GET /todos
- **THEN** the response is 200, `data` holds A, B, C in that order with their subtasks, `total` is 3, `page` is 1 and `limit` is 20

#### Scenario: AC1 Empty list
- **WHEN** no todo exists and a client sends GET /todos
- **THEN** the response is 200 `{"data": [], "total": 0, "page": 1, "limit": 20}`

#### Scenario: KAN-7 AC5 More todos than the default limit
- **WHEN** 21 todos exist and a client sends GET /todos
- **THEN** `data` holds the first 20 created, `total` is 21, `page` is 1 and `limit` is 20

#### Scenario: KAN-7 AC1 Unknown query parameters
- **WHEN** a client sends GET /todos?colour=red&status[]=DONE
- **THEN** the response is 200 and is the same as for GET /todos

## ADDED Requirements

### Requirement: Filter todos
GET /todos SHALL return only todos that match every filter sent. `status` and `priority` SHALL match the todo's value, ignoring case. `categoryId` SHALL match the exact id of the todo's category; an id no category has, including an empty or malformed one, SHALL match nothing.

#### Scenario: KAN-7 AC1 Each filter alone
- **WHEN** todos differ in status, priority and category and a client sends GET /todos with only `status=IN_PROGRESS`, only `priority=LOW`, or only `categoryId` with an existing category's id
- **THEN** the response is 200, `data` holds only the todos with that value, and `total` is their number

#### Scenario: KAN-7 AC1 Filters together
- **WHEN** a client sends GET /todos with `status`, `priority`, `categoryId`, `search` and `overdue=true`, and some todos match all of them while others miss exactly one
- **THEN** `data` holds only the todos that match all of them

#### Scenario: KAN-7 AC2 Status and priority in another case
- **WHEN** a client sends GET /todos?status=in_progress&priority=High
- **THEN** the response is the same as for `status=IN_PROGRESS&priority=HIGH`

#### Scenario: KAN-7 AC7 Unknown category
- **WHEN** todos exist, some without a category, and a client sends GET /todos with a `categoryId` of `999999`, `abc`, an empty value, or the id of a deleted category
- **THEN** the response is 200 `{"data": [], "total": 0, "page": 1, "limit": 20}`

### Requirement: Search todos
`search` SHALL match todos whose title or description contains the text, ignoring case in any alphabet and treating equivalent Unicode encodings of a letter as the same. Spaces around the search text SHALL be ignored and spaces inside it kept. An empty search, or one of only spaces, SHALL mean no filter. Every character SHALL be matched as itself; none is a wildcard.

#### Scenario: KAN-7 AC1 Title or description
- **WHEN** one todo has `milk` in its title, another in its description, a third only in a subtask title, and a client sends GET /todos?search=milk
- **THEN** `data` holds only the first two

#### Scenario: KAN-7 AC2 Search in another case
- **WHEN** todos titled `Buy MILK`, `École` and `ΟΔΟΣΗ` exist and a client searches for `milk`, `éCOLE`, `e` followed by U+0301 and `cole`, or `οδος`
- **THEN** each search finds the matching todo

#### Scenario: KAN-7 AC1 Special characters
- **WHEN** todos titled `50% off`, `500 off`, `a_b` and `axb` exist and a client searches for `50%` (sent as `50%25`), `a_b` or `\`
- **THEN** the results are only `50% off`, only `a_b`, and nothing

#### Scenario: KAN-7 AC1 Spaces around and inside
- **WHEN** todos titled `Buy milk` and `Buymilk` exist and a client sends GET /todos?search=%20buy%20milk%20
- **THEN** `data` holds only `Buy milk`

#### Scenario: KAN-7 AC1 Blank search
- **WHEN** a client sends GET /todos?search= or GET /todos?search=%20%20
- **THEN** the response is 200 and is the same as for GET /todos

### Requirement: Overdue todos
`overdue=true` SHALL match todos with a due date before today in UTC whose status is not DONE. `overdue=false` SHALL have no effect.

#### Scenario: KAN-7 AC1 Overdue
- **WHEN** todos are due yesterday, today and tomorrow in UTC, one has no due date and one due yesterday is DONE, and a client sends GET /todos?overdue=true
- **THEN** `data` holds only the todo due yesterday that is not DONE

#### Scenario: KAN-7 AC1 Overdue is false
- **WHEN** a client sends GET /todos?overdue=false
- **THEN** the response is the same as for GET /todos

#### Scenario: KAN-7 AC1 Overdue and done
- **WHEN** a client sends GET /todos?overdue=true&status=DONE
- **THEN** the response is 200 with `data` `[]` and `total` 0

### Requirement: Sort todos
`sort` SHALL be `createdAt` (default), `dueDate` or `priority`, and `order` SHALL be `asc` (default) or `desc`. Priority SHALL rank LOW, MEDIUM, HIGH. Sorting by `createdAt` SHALL follow the exact order of creation, or its exact reverse. Todos without a due date SHALL come last by `dueDate` in both orders. Ties SHALL stay in the order they were created in both orders.

#### Scenario: KAN-7 AC3 Priority
- **WHEN** todos A HIGH, B LOW, C MEDIUM and D LOW are created in that order and a client sends GET /todos?sort=priority, then with `order=desc`
- **THEN** the orders are B, D, C, A and then A, C, B, D

#### Scenario: KAN-7 AC4 Due date
- **WHEN** todos A without a due date, B due 2030-02-01, C due 2030-01-01, D due 2030-02-01 and E without a due date are created in that order and a client sends GET /todos?sort=dueDate, then with `order=desc`
- **THEN** the orders are C, B, D, A, E and then B, D, C, A, E

#### Scenario: KAN-7 AC4 Newest first
- **WHEN** todos A, B and C are created in that order and a client sends GET /todos?order=desc or GET /todos?sort=createdAt&order=desc
- **THEN** the order is C, B, A, even if they were created in the same millisecond

### Requirement: Page through todos
`page` SHALL be a whole number from 1 (default 1) and `limit` a whole number from 1 to 100 (default 20). Filters and sorting SHALL apply to all todos before the page is taken. The response SHALL return the `page` and `limit` used as numbers. A page past the end SHALL return an empty `data` with the full `total`.

#### Scenario: KAN-7 AC5 Pages of a filtered and sorted list
- **WHEN** 5 of 7 todos have status TODO and a client sends GET /todos?status=TODO&sort=dueDate&limit=2 with `page` 1, 2 and 3
- **THEN** the pages hold 2, 2 and 1 todos, together they are the 5 matching todos in due date order with none repeated, and each has `total` 5, `limit` 2 and its own `page`

#### Scenario: KAN-7 AC5 Page past the end
- **WHEN** 3 todos exist and a client sends GET /todos?page=2 or GET /todos?page=9007199254740991&limit=100
- **THEN** the response is 200 with `data` `[]`, `total` 3, and the `page` and `limit` requested

#### Scenario: KAN-7 AC5 Limit boundaries
- **WHEN** 101 todos exist and a client sends GET /todos with `limit=1`, then with `limit=100`
- **THEN** the responses are 200 with 1 and 100 todos and `total` 101

### Requirement: Invalid list parameters
GET /todos SHALL return 400 with the parameter's message when `status`, `priority`, `overdue`, `sort`, `order`, `page` or `limit` has a value that is not allowed, is empty, or is sent more than once. Except for the case of `status` and `priority`, values SHALL match exactly. `page` and `limit` SHALL be digits only, where leading zeros are allowed, and `page` SHALL be at most 9007199254740991.

#### Scenario: KAN-7 AC6 Invalid status
- **WHEN** a client sends GET /todos with a `status` of `OPEN`, an empty value or `%20TODO`
- **THEN** the response is 400 `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`

#### Scenario: KAN-7 AC6 Invalid priority
- **WHEN** a client sends GET /todos with a `priority` of `URGENT`, an empty value or `LOW,HIGH`
- **THEN** the response is 400 `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

#### Scenario: KAN-7 AC6 Invalid overdue
- **WHEN** a client sends GET /todos with an `overdue` of `TRUE`, `1`, `yes` or an empty value
- **THEN** the response is 400 `{"error": "Invalid overdue. Allowed values: true, false"}`

#### Scenario: KAN-7 AC6 Invalid sort
- **WHEN** a client sends GET /todos with a `sort` of `title`, `duedate` or an empty value
- **THEN** the response is 400 `{"error": "Invalid sort. Allowed values: createdAt, dueDate, priority"}`

#### Scenario: KAN-7 AC6 Invalid order
- **WHEN** a client sends GET /todos with an `order` of `DESC`, `up` or an empty value
- **THEN** the response is 400 `{"error": "Invalid order. Allowed values: asc, desc"}`

#### Scenario: KAN-7 AC6 Invalid page
- **WHEN** a client sends GET /todos with a `page` of `0`, `-1`, `1.5`, `1abc`, `1e1`, `%2B1`, `9007199254740992` or an empty value
- **THEN** the response is 400 `{"error": "Invalid page. Use a number from 1"}`

#### Scenario: KAN-7 AC6 Invalid limit
- **WHEN** a client sends GET /todos with a `limit` of `0`, `101`, `-1`, `1.5`, `1abc` or an empty value
- **THEN** the response is 400 `{"error": "Invalid limit. Use a number from 1 to 100"}`

#### Scenario: KAN-7 AC6 Repeated parameter
- **WHEN** a client sends GET /todos with any one of these seven parameters twice, such as `status=TODO&status=TODO` or `page=1&page=2`
- **THEN** the response is 400 with that parameter's message

#### Scenario: KAN-7 AC5 Leading zeros
- **WHEN** a client sends GET /todos?page=01&limit=010
- **THEN** the response is 200 with `page` 1 and `limit` 10

### Requirement: Repeated search or category
When `search` or `categoryId` is sent more than once, GET /todos SHALL use the first value, even if it is blank, and ignore the rest without an error.

#### Scenario: KAN-7 AC1 Repeated search
- **WHEN** todos titled `apple` and `pear` exist and a client sends GET /todos?search=apple&search=pear
- **THEN** the response is 200 and `data` holds only `apple`

#### Scenario: KAN-7 AC1 First search is blank
- **WHEN** a client sends GET /todos?search=&search=pear
- **THEN** the response is 200 and is the same as for GET /todos

#### Scenario: KAN-7 AC7 Repeated category
- **WHEN** categories 1 and 2 have todos and a client sends GET /todos with `categoryId=1&categoryId=2`, then with `categoryId=unknown&categoryId=1`
- **THEN** both responses are 200, the first holds only the todos of category 1, and the second has `data` `[]` and `total` 0
