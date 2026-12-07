---
description: Propose a durable fix for a recurring mistake
---

A mistake keeps recurring: $ARGUMENTS

Propose the strongest durable fix. Do not edit anything yet.

Pick the first that applies, in this order:
1. Architecture: change the structure so the mistake cannot be expressed.
2. Types: make the wrong state unrepresentable.
3. Lint rule: the message names the fix, not only the violation.
4. Test.
5. A docs or instruction line, only when nothing above can enforce it.

Show that the new check would have failed on a real past instance (commit, diff or transcript); if you cannot find one, say so.

Name the target: the current repo's code or AGENTS.md, or a global instruction file in `~/.config/opencode/` (edit its source if that config is generated, e.g. from a dotfiles repo). Then wait for approval before editing.
