# Session handover

`STATE.md` holds the project's current state: decisions, evidence, open discussion, next task. It is a snapshot, not a log.

## At session start
1. Read `STATE.md` before anything else.
2. Check it against reality: `git log --oneline -3` and `git status --short`. If they disagree with STATE.md, trust git and tell the user.
3. Treat "User decisions (binding)" as rules. Resume from "Next task". If it says to wait for the user, ask; do not start work on your own.

## Keeping STATE.md current
- **Rewrite it whole; never append.** Replace outdated facts, and drop anything no longer needed to continue: finished tasks, resolved discussions, superseded numbers.
- **Rewrite it when the state changes:** a user decision, a commit, a finished run, a new next task. Always rewrite it before the session ends or the context is about to be compacted.
- **Keep it minimal:** only what a fresh session needs to continue. History belongs in git and in the room files.
- **No personal data or secrets.**
- Update the "Last rewritten" date.

## Scope
- This handover is for Claude Code sessions only.
- There is deliberately no AGENTS.md: other harnesses must not pick up session context.
- STATE.md and CLAUDE.md are working notes for Claude Code sessions, not part of the skill. Quorum members from other harnesses review project files, so keep both out of any review scope.
- `testbed/answer-key/` holds the testbed's answers. Keep it out of every review scope, and during a testbed run never give a reviewing session a path into this repository.
