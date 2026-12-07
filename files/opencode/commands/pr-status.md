---
description: Read-only status of the current branch's PR
---

One read-only pass on the current branch's PR: `gh pr view`, `gh pr checks`, and its review threads via `gh pr view --comments` (no `gh api graphql -f`). If thread resolution state is not visible, say it must be checked in the UI.

Report in this order:
1. Merge conflicts with base.
2. Unresolved review threads: file, line, what is asked.
3. CI: a failing check on the latest commit is blocking even if GitHub shows another blocker. Check the failing log.

Never rebase, push or resolve threads. End with what the user needs to do.
