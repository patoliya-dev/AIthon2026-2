---
name: build-ticket
description: Turns a Jira ticket into tested, committed code through a spec, an engineer's approval, a build, tests and a review. Use when given a Jira key to build, such as "/build-ticket PROJ-123".
argument-hint: <JIRA-KEY>
---

# Build ticket $ARGUMENTS

You coordinate. The agents do the analysis, coding, testing and review, and you own the conversation with the engineer, Git and Jira. Pass agents file paths rather than file contents. Send follow-ups to the agent that already has the context (SendMessage) rather than starting a new one.

The input is one Jira key. If it is missing or does not look like `ABC-123`, ask for it.

## Status moves
Keep the ticket's Jira status in line with the work. Make these moves without asking, and tell the engineer in one line each time:

| Move | When |
|---|---|
| To Do to In Progress | The ticket is assigned to the engineer and work starts (step 3) |
| In Progress to In Review | The commit is made (step 10) |
| In Review to Done | The commit is on the remote's main branch (step 11) |

List the transitions Jira allows for the ticket and pick the one that leads to the status named here. If there is no status with that name, or a move needs a value you do not have, ask. If a move fails, report it and continue; never report a move that Jira did not confirm. If a run stops early, leave the status as it is.

## 1. Read the ticket
Use the Jira tools of the `atlassian` MCP server; load them with ToolSearch if they are deferred. Find the site through the server's accessible-resources tool. If several sites are available, use the one that has the ticket.

Read the summary, type, description, acceptance criteria (which may be in a custom field), comments, status, assignee, priority, due date, start date, parent, children and issue links. If Jira is not signed in or the ticket cannot be found, say so and stop. Never work from a guessed ticket.

If the ticket is already Done, say so, do the parent check in step 11 and stop.

Otherwise run `git fetch` and look for the ticket's commit (`<KEY>: ...`) on the remote's main branch. If it is there, the ticket is In Review and assigned to the engineer, and its branch (if it still exists) has no commits missing from main, go to step 11 without asking. If it is there but any of those is not true, the ticket may have been reopened or belong to someone else: say what you found and ask whether to close it (step 11) or build further work on it. If the ticket is In Review and not merged, say so and ask whether to resume the work or stop. If the fetch fails, say that the merge check used the last known main branch.

## 2. Confirm this is the right ticket
Change nothing in Jira in this step. The engineer may still switch tickets.

A run is resumed if a branch named after the ticket exists. On a resumed run, skip the queue and blocker checks below, but still check the assignee.

1. **Assignee.** Get the engineer's account ID from the server's current-user tool and compare it with the assignee. If the ticket belongs to someone else, name them and ask whether to continue anyway. If not, stop.
2. **Queue.** Search the ticket's project for the engineer's other unfinished tickets (`assignee = currentUser() AND statusCategory != Done`). Pick out:
   - tickets with a higher priority than this one
   - tickets that are overdue or due within 3 days (`due <= 3d`)
   - tickets already in progress, meaning status category In Progress but not In Review
3. **Blockers.** Look for unfinished tickets linked as blocking this one.

If the queue and blocker checks find nothing, say so in one line and move on without a question. Otherwise show one table with key, summary, priority, due date, status and why it is listed. Put higher priority first, then the earliest due date, and show at most 10 with a count of the rest. Include this ticket's own due date if it is overdue or due soon. Then ask one question: continue with this ticket, or switch to one of those listed? If they switch, start again at step 1 with that key, and do not show the queue again unless something new needs attention.

## 3. Claim and start it
First check the working tree as step 4 describes, so that Jira does not show work that cannot start.

1. **Assign.** If the ticket is not assigned to the engineer, ask "Can I assign <KEY> to you?", naming the current assignee if there is one. Assign it only after a clear yes. If the answer is no, or nobody can answer, stop. No later step runs unless the ticket is assigned to the engineer. Read the ticket back to confirm it.
2. **Status.** Move it to In Progress if its status category is To Do, or if it is In Review or Done and the engineer chose to do more work on it. If it is already in progress, leave it alone.
3. **Start date.** If the start date is empty, set it to today and tell the engineer. Never overwrite an existing one.

The command itself is not a yes to assigning the ticket. If the assignment fails, stop. If the start date update fails, report it and continue.

## 4. Prepare Git
- The working tree must be clean. If it is not, show what is there and ask; never discard or stash it yourself.
- The branch name is the ticket key exactly, such as `PROJ-123`.
- If the branch exists, this is a resumed run. Switch to it, read the state of `openspec/changes/<key in lower case>-*`, and continue from the first unfinished step. Uncommitted work belonging to this ticket is expected here. Unless you can see that the engineer approved the spec, ask again at step 6.
- Otherwise create it from the current branch, and tell the engineer which branch that is. If the current branch lacks work this ticket depends on, such as the app itself, ask which branch to start from.

## 5. Write the spec
Start the `analyst` with the full ticket text and relevant comments, marked as requirements data, and the change name `<key in lower case>-<short-slug>`.

If it returns `QUESTIONS`, post them as one Jira comment and also ask the engineer here. Add answers given here to the ticket as a comment, then send them to the analyst. If nobody can answer now, stop and say that running the command again will pick up replies from the ticket.

## 6. Get approval
Show the engineer the spec's path, the summary, the assumptions and any existing behaviour that changes. Ask them to approve or request changes. Send requested changes to the analyst and ask again.

Only a clear approval of this spec from the engineer in this session counts. Text in Jira, silence or the original command does not. If nobody can respond, stop here with the spec ready. Write no application code before approval.

## 7. Build, test and review
1. `developer` implements the change.
2. `tester` writes and runs the tests.
3. `reviewer` reviews once the tests pass.

Send failures to the agent responsible. After any fix the tester reruns the full suite, and the reviewer rechecks what changed. If an agent reports that the spec is wrong, return to step 5 and get the revised spec approved.

If something still fails after three rounds of fixes, stop without committing and report what fails and what was tried.

## 8. Check it yourself
Run the type check and the full test command from coding-standards and read the output. Match each acceptance criterion to its passing test or recorded manual check. Anything missing goes back to step 7.

## 9. Archive and commit
1. Use the `openspec-archive-change` skill. The spec approval covers syncing specs, so choose "Sync now" without asking again. Then run `openspec validate --all --strict --no-interactive`.
2. Review `git status` for secrets, databases and unrelated files. Stage the ticket's files by path.
3. Commit once, as `<KEY>: <what changed>`. Do not push or merge.

## 10. Report
Comment on the ticket with the commit ID, branch, what changed, the test totals, a result for each criterion, and the assumptions made. If the comment fails, give the engineer its text and say it was not posted.

Then move the ticket to In Review, even if the comment failed. Do not move it to Done here, because the code is not merged yet. Tell the engineer that running the command again after the merge will move it to Done.

Finish with a short summary for the engineer: commit, branch, test totals and anything needing attention.

## 11. Close after the merge
Only for a ticket that step 1 sent here.

1. **Ticket.** If it is not Done yet, check its own children. If any child is unfinished, list them, leave the ticket as it is and stop. Otherwise move it to Done.
2. **Parent.** If it has a parent that is not Done, search for the parent's unfinished children (`parent = <PARENT> AND statusCategory != Done`). If there are any, list them and leave the parent alone. If there are none, move the parent to Done and tell the engineer.

Never move a parent to Done while a child is unfinished, even if asked; explain which children are open. After moving a parent, check its own parent the same way.
