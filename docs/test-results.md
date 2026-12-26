# Practice ticket results

Both tickets were built with `/build-ticket`. The full suites were run again from fresh clones of each commit on 26 December 2026.

| Ticket | Commit | Pull request | Spec | Tests |
|---|---|---|---|---|
| KAN-6: base Todo API | `2c56405`, `e0b2ab7` | [#1](https://github.com/patoliya-dev/PromptPirates/pull/1) | [Spec](../openspec/changes/archive/2026-12-26-kan-6-base-todo-api/) | 82 passed, 0 failed, 0 skipped |
| KAN-7: search, filters, sorting and pages | `821d046` | [#2](https://github.com/patoliya-dev/PromptPirates/pull/2) | [Spec](../openspec/changes/archive/2026-12-26-kan-7-todo-list-query/) | 114 passed, 0 failed, 0 skipped |

`main` at `5fa5272` has 129 tests, and all pass. To run them: `npm --prefix projects/todo-api test`.

The tables below come from the report the command posted on each Jira ticket.

## KAN-6
| Criterion | Covered by | Result |
|---|---|---|
| AC1: endpoints | 22 tests | Pass |
| AC2: defaults | 3 tests | Pass |
| AC3: PATCH and `updatedAt` | 8 tests | Pass |
| AC4: business rules | 13 tests | Pass |
| AC5: errors | 33 tests | Pass |
| AC6: data after a restart | 2 tests and a manual restart | Pass |
| AC7: start and test commands | Manual check from a fresh copy on port 8080 | Pass |
| AC8: tests cover AC1 to AC5 | Full suite | Pass |

One more test checks that the `X-Powered-By` header is gone.

## KAN-7
| Criterion | Covered by | Result |
|---|---|---|
| AC1: filters alone and together | 11 tests | Pass |
| AC2: case is ignored | 3 tests | Pass |
| AC3: priority order | 1 test | Pass |
| AC4: missing due dates and ties | 2 tests | Pass |
| AC5: pages and totals | 4 tests | Pass |
| AC6: invalid values | 9 tests | Pass |
| AC7: unknown category | 2 tests | Pass |
| AC8: new and existing tests | Full suite | Pass |

Two existing tests were updated to expect `page` and `limit` in list responses, as the approved spec required.
