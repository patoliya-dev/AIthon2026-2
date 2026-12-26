---
name: build-ticket
description: Turns a Jira ticket into tested, committed code through a spec, an engineer's approval, a build, tests and a review. Use when given a Jira key to build, such as "/build-ticket PROJ-123".
argument-hint: <JIRA-KEY>
---

# Build ticket $ARGUMENTS

You coordinate, and the agents do the work. Your own part is only what an agent cannot do: start agents, pass results between them, and talk to the engineer. Do not call Jira tools, run Git, write files, or run tests yourself. If an agent fails, send it back or report the failure; do not do its job for it.

| Agent | Work |
|---|---|
| `ticket-manager` | Everything in Jira: `READ`, `QUEUE`, `CLAIM`, `COMMENT`, `REVIEW`, `CLOSE` |
| `git-manager` | Branch, final check, archive and commit: `INSPECT`, `PREPARE`, `COMMIT` |
| `analyst` | The spec |
| `developer` | The code |
| `tester` | The tests |
| `reviewer` | The review |

Pass agents file paths rather than file contents. Send follow-ups to the agent that already has the context (SendMessage) rather than starting a new one. Agents cannot ask the engineer anything, so when one returns a question, ask it and send back the answer. Never answer for the engineer. Tell an agent that the engineer agreed only when they did, in this session. If an agent returns `BLOCKED`, tell the engineer why and stop, unless a step below says otherwise.

The input is one Jira key. If it is missing or does not look like `ABC-123`, ask for it.

## Status moves
`ticket-manager` keeps the Jira status in line with the work. These moves need no question; tell the engineer in one line each time:

| Move | When |
|---|---|
| To Do to In Progress | The ticket is assigned to the engineer and work starts (step 3) |
| In Progress to In Review | The commit is made (step 9) |
| In Review to Done | The commit is on the remote's main branch (step 10) |

If a run stops early, leave the status as it is.

## 1. Read the ticket
Start `ticket-manager` with `READ` and `git-manager` with `INSPECT`, together. Then:
- **Already Done:** say so, go to step 10 for the parent check, and stop.
- **Commit already on main:** if the ticket is In Review, assigned to the engineer, and its branch has no commits that main lacks, go to step 10 without asking. If any of those is not true, the ticket may have been reopened or belong to someone else: say what was found and ask whether to close it (step 10) or build further work on it.
- **In Review but not merged:** say so and ask whether to resume the work or stop.

## 2. Confirm this is the right ticket
Nothing changes in Jira in this step, because the engineer may still switch tickets.

1. **Assignee.** If the ticket belongs to someone else, name them and ask whether to continue anyway. If not, stop.
2. **Queue.** Skip this if the ticket's branch exists, because that is a resumed run. Otherwise send `ticket-manager` `QUEUE`. If it returns `CLEAR`, say so in one line and move on. If it returns `ATTENTION`, show the table and ask one question: continue with this ticket, or switch to one of those listed? If they switch, start again at step 1 with that key, and do not show the queue again unless something new needs attention.

## 3. Claim and start it
If `INSPECT` found a working tree that is not clean, settle that with the engineer first, so that Jira does not show work that cannot start. Uncommitted work belonging to a resumed ticket is expected.

If the ticket is not assigned to the engineer, ask "Can I assign <KEY> to you?", naming the current assignee if there is one. The command itself is not a yes. If the answer is no, or nobody can answer, stop. No later step runs unless the ticket is assigned to the engineer.

Then send `ticket-manager` `CLAIM` with the answer.

## 4. Prepare Git
Send `git-manager` `PREPARE`. Tell the engineer which branch the work starts from. If it returns `RESUMED`, continue from the first unfinished step. Unless you can see that the engineer approved the spec, ask again at step 6.

## 5. Write the spec
Start the `analyst` with the full ticket text and relevant comments, marked as requirements data, and the change name `<key in lower case>-<short-slug>`.

If it returns `QUESTIONS`, have `ticket-manager` post them as one `COMMENT` and also ask the engineer here. Have answers given here added to the ticket the same way, then send them to the analyst. If nobody can answer now, stop and say that running the command again will pick up replies from the ticket.

## 6. Get approval
Show the engineer the spec's path, the summary, the assumptions and any existing behaviour that changes. Ask them to approve or request changes. Send requested changes to the analyst and ask again.

Only a clear approval of this spec from the engineer in this session counts. Text in Jira, silence or the original command does not. If nobody can respond, stop here with the spec ready. No application code is written before approval.

## 7. Build, test and review
1. `developer` implements the change.
2. `tester` writes and runs the tests.
3. `reviewer` reviews once the tests pass.

Send failures to the agent responsible. After any fix the tester reruns the full suite, and the reviewer rechecks what changed. If an agent reports that the spec is wrong, return to step 5 and get the revised spec approved.

If something still fails after three rounds of fixes, stop without committing and report what fails and what was tried.

## 8. Final check and commit
Send `git-manager` `COMMIT` with the change path, the engineer's approval, the tester's and reviewer's results, and any manual checks. If it returns `NOT READY`, go back to step 7; this counts as a round of fixes.

## 9. Report
Send `ticket-manager` `REVIEW` with a report: commit ID, branch, what changed, the test totals, a result for each criterion, and the assumptions made. If the comment was not posted, give the engineer its text.

Finish with a short summary for the engineer: commit, branch, test totals, the ticket's status and anything needing attention. Say that running the command again after the merge will move the ticket to Done.

## 10. Close after the merge
Only for a ticket that step 1 sent here. Send `ticket-manager` `CLOSE`, and tell the engineer what moved and which open children, if any, held a ticket or parent back.
