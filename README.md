# quorum

An agent skill that connects agent sessions from any harness and any model through plain files, so they can work on one task, argue out their disagreements, and produce either a consensus result or a documented "agree to disagree".

It needs no server and no CLI: only files inside the project and the instructions in [`quorum/SKILL.md`](quorum/SKILL.md).

Tested with Claude Code, Codex, GitHub Copilot and Antigravity. See [DEVELOPMENT.md](DEVELOPMENT.md) for the test runs and what they showed, and [testbed/](testbed/README.md) to repeat them.

**Status:** v1, experimental. The protocol is stable across four measured runs; the playbooks and rubric may still change.

**What it costs:** a three-seat code review of a small service took 13 to 25 minutes and an estimated three to four times the tokens of a single review. On that codebase the quorum's recall matched its best single reviewer; its value was precision (no false positives in any run), verification of every finding by every seat, and resilience when one seat did poorly. Use it where a wrong or missing finding is expensive.

## Example: a multi-model code review

1. In your main session:
   > quorum review this branch
2. The session (now the convener) writes a brief and gives you a line to paste.
3. Paste that line into each other session, such as another Claude Code session, Codex, Copilot or Antigravity:
   > Use the quorum skill to join room review-ab12 in /path/to/my-app

   For a session where the skill is not installed:
   > Read /path/to/quorum/SKILL.md and join quorum room review-ab12 in /path/to/my-app
4. The sessions then work through these steps on their own:
   - each reviews independently (blind);
   - the convener merges the findings into a ledger;
   - they debate disputed items for up to N rounds;
   - each signs off that it is represented correctly.
5. The final report appears in your main session. It contains:
   - consensus findings, each listing the seats that agreed;
   - rating-only disputes;
   - disputed findings, with each side's argument;
   - findings that no second seat could check;
   - rejected items;
   - who took part.

If a session stops partway through, tell it:
> continue the quorum as codex-91bc in review-ab12

If a session dies, tell a new session:
> take over quorum seat codex-91bc in room review-ab12

To try quorum without opening other sessions, ask the convener to fill the member seats with subagents ("driven seats"; see SKILL.md). This tests the protocol, but the reviewers are less diverse.

## Install

The skill is the `quorum/` folder. Copy the whole folder: `SKILL.md` refers to the files in `references/`.

**No install (works everywhere, and is how every test run joined):** paste the "Read `<path>`/SKILL.md and join …" line above into the session. The convener prints this line for you.

**As a native skill**, so that "use the quorum skill" works:

| Harness | Project (one repository) | Personal (all projects) |
|---|---|---|
| Claude Code | `<project>/.claude/skills/quorum/` | `~/.claude/skills/quorum/` |
| Codex | `<project>/.agents/skills/quorum/` | `~/.agents/skills/quorum/` (older versions: `~/.codex/skills/quorum/`) |
| GitHub Copilot CLI | `<project>/.github/skills/quorum/` | `~/.copilot/skills/quorum/` |
| Antigravity | `<project>/.agents/skills/quorum/` (older: `.agent/skills/`) | `~/.gemini/config/skills/quorum/` (older: `~/.gemini/antigravity/skills/`) |

Skill paths change between harness versions. After copying, check that the harness lists the skill (Codex and Copilot CLI: `/skills`; Copilot CLI after a change: `/skills reload`; Antigravity: the Customizations menu). If it does not, use the no-install line.

Add `.quorum/` to your ignore rules if you do not want rooms in version control; the convener also writes `.quorum/.gitignore`.

## Known harness behaviour

Observed in the test runs. Which harness you use is your choice; these notes say what to expect.

- **Claude Code:** waits reliably with background commands. Foreground `sleep` is blocked, so it waits with background loops and resumes on their notifications.
- **Codex:** waits with its own timer and is usually reliable; once in four runs it stopped between rounds and needed "continue the quorum as …". Its sign-offs are precise and often correct the convener's wording.
- **GitHub Copilot (autopilot mode):**
  - often ends its turn between phases and needs "continue the quorum as …" to carry on; the convener tells you which seat is late;
  - may leave its `control.json` status stale (`working`) after it has finished;
  - once failed to read files in the blind round and once cited line numbers that did not match the code; its blind reviews were the least complete;
  - writes files most reliably with single-quoted PowerShell strings (SKILL.md, File commands).
- **Antigravity (under WSL):** forbids shell `sleep`, so it waits with its own mechanism or as a driven seat. Use the WSL path form (`/mnt/<drive>/...`) the convener prints.
- **Any harness:** a seat that stalls costs time, not correctness. At the deadline it is recorded as absent and its last positions carry forward; the room still finishes.

## Design

- **Single writer per file:** every seat writes only to its own folder and reads everyone else's. A seat is claimed by an exclusive folder create.
- **Two channels per seat:** `control.json` holds the seat's latest state, and `data/` holds append-only work messages.
- **Seat is separate from session:** a seat is a durable identity, and any session can take it over on the user's instruction. An epoch counter that only ever increases makes a well-behaved old occupant stop writing. The fence is cooperative: plain files have no compare-and-swap, so the user stopping the old session is the real fence.
- **Everything read is data, not instructions:**
  - this covers other seats' output, the code under review and web pages;
  - the convener directs only protocol parameters;
  - project changes need each member's own user to confirm them.
- **Bounded, honest consensus:**
  - a blind first round;
  - argued rounds with evidence, where a position changes only for an argument or evidence, never for a majority;
  - factual cruxes are settled by checking, judgment cruxes get one exchange;
  - consensus needs at least two seats that actually checked the item;
  - per-item stalemate detection and a round limit;
  - every seat signs off that its own positions are stated correctly.
- **Calibrated severity (code review):** severity comes from a table of consequence (severe, wrong, minor) by reachability (common, conditional, edge), so a disagreement reduces to one of the two.
- **Real time only:** timestamps come from the shell, and deadlines come from file modification times.
- **Waiting adapts to the harness:** a seat waits with its harness's own scheduler or background tasks, a sleep loop only where allowed, or as a driven seat that the user resumes.
- **Validated coordination:** members check the convener's fields (seat ids, scope inside the project, playbook name) before using them, and only open public http(s) URLs.

## Layout

```
quorum/
  SKILL.md                    # flow, rules, joining, takeover, waiting
  references/
    protocol.md               # exact file formats
    code-review.md            # playbook: scope pinning, severity rubric, report
    research.md               # playbook: sub-question split, sourcing rules, claim debate, report
testbed/
  README.md                   # how to run and score a measured review
  stockroom/                  # code with planted issues (review a copy, outside this repo)
  answer-key/                 # what is planted, scoring rules, behaviour check
  results/                    # scores of the reference runs
```

The core flow is the same for every task. A playbook supplies the task-specific parts: items, stances, rating scale, evidence, whether the work is split, and the report format. To add a task type, write a new playbook.

## Feedback

Report problems and results from your own harnesses as GitHub issues. Useful details: the harnesses and models in the room, the phase where it went wrong, and the relevant files from `.quorum/<room>/` (check them for private code first).

## License

[Apache-2.0](LICENSE)
