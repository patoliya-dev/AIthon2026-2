# Key prompts

The prompts that run the workflow are the files in `.claude/agents/` and `.claude/skills/`. The prompts below were typed by the team on 26 December 2026, in order. Times are IST. They are quoted as typed, with long ones shortened (`[...]`). Status questions and simple approvals such as "yes" are left out.

## Workspace
| Time | Prompt |
|---|---|
| 10:30 | Shared the AIthon challenge definition: "Please check this requirement" |
| 10:32 | "yes, install OpenSpec and create the workspace files" |

## Practice ticket 1: KAN-6
| Time | Prompt |
|---|---|
| 10:55 | `/build-ticket KAN-6` |
| 11:08 | "add my answers to the ticket as a comment" |
| 11:15 | "approved, build it" |
| 11:45 | "remove the X-Powered-By header and push it" |
| 11:47 | "merge PR #1 into main" |

## Practice ticket 2: KAN-7
| Time | Prompt |
|---|---|
| 11:49 | `/build-ticket KAN-7` |
| 11:57 | "yes approve" |
| 11:58 | "push KAN-7 and open a PR when it's done" |
| 12:06 | "merge PR #2 into main" |

## Web page
| Time | Prompt |
|---|---|
| 12:10 | "can you create one page and in this page all api use and make a good UI with fully responsive [...] also write all possible api in readme file" |

## Improving `/build-ticket`
| Time | Prompt | Result |
|---|---|---|
| 13:04 | "task is assign to you if not assign then ask question assign your self first [...] without assign self we can not move next". The same prompt asked for priority and due-date checks, status moves, a start date, and closing a parent only when its children are done | Checks before work starts |
| 14:06 | "Everything should be automatic using build-ticket so please do it" | Automatic Jira status moves |
| 14:10 | "On every possible functionality and step our agent should be use" | `ticket-manager` and `git-manager` agents |
| 14:37 | "Commit and push should be also done [with] agents and also create PR and merge in main [...] but approval is needed" | Approved push, pull request and merge |
| 14:50 | "Yes create", in reply to a proposal to ask before every push, pull request and merge | `.claude/settings.json` |

## Other tickets used to try the command
| Time | Prompt |
|---|---|
| 13:23 | `/build-ticket KAN-8` |
| 14:15 | `/build-ticket KAN-9` |
| 15:06 | `/build-ticket KAN-10` |
