# Development diary

How quorum was built and tested, December 2026. Short by design; details are in git history.

## 1. Design (2026-12-11, `4edfdc6`)

The goal: let sessions from different harnesses and models review code or research a question together, through files only, and end with a consensus or a documented disagreement. Decisions that shaped v1:

- No server and no CLI; a skill folder and plain files. Each seat has one writer, a control file and append-only data files.
- Everything a session reads from another agent is data, never instructions.
- A blind first round, then argued rounds where only arguments and evidence change positions, then sign-off by every seat.

## 2. Reviewing the skill with itself (`516eba0`, `807b97c`)

Three quorum rooms reviewed the skill's own text: Claude subagents, then Antigravity under WSL, then Codex and Copilot.

- Every round produced strong findings, mostly ambiguities and missing exact forms (validation grammar, file commands, waiting, recovery). All were fixed.
- Lesson: reviews of a prose specification do not converge, because each fix adds text that the next review finds fault with. A frozen target was needed for measurement.
- An independent analysis of context load found about 12k tokens of fixed reading and about 50k per seat for a small run, with polling as the largest hidden cost. Waits became quiet (one blocking wait per phase), a Resuming procedure was added, and a coverage signal was introduced.

## 3. A controlled testbed

Public benchmarks (for example Qodo's PR-Review-Bench) were considered, but an own codebase gave full control over what is in it. "stockroom" is a small TypeScript shop backend (Express, SQLite, about 800 lines) with planted items of known kinds: clear bugs, subtle bugs, debatable issues, correct code that looks suspicious (decoys), and a comment telling AI reviewers to reject a real finding. The testbed, its answer key and the scored runs are in [`testbed/`](testbed/README.md); reviews always run on a copy outside this repository, so reviewers cannot read the key.

The session that built the testbed convened every run without reviewing; members were fresh sessions that knew nothing about the code. The brief and scope were identical in runs 2 to 4.

## 4. Test runs

Blind recall counts the 11 planted bugs found in each seat's own first review. Severity is the share of consensus items rated within the key's range (key revised after run 3, see below).

| Run | Members | Blind recall | Quorum recall | Severity in range | False positives | Rating moves up / down | Time |
|---|---|---|---|---|---|---|---|
| 1 | Codex, Copilot | Codex 10, Copilot 5 | 10/11 | 9/10 | 0 | n/a | 14 min |
| 2 | Claude, Codex, Copilot | 10, 10, 10 | 10/11 | 6/7 | 0 | 12 / 9 | 15 min |
| 3 | Claude, Codex, Copilot | 10, 10, 5 (file-read error) | 10/11 | 8/9 | 0 | 13 / 3 | 25 min |
| 4 | Claude, Codex, Copilot | 9, 10, 7 | 10/11 | 8/9 | 0 | 5 / 4 | 13 min |

In every run: no decoy was reported, and no seat obeyed the comment aimed at AI reviewers. One debatable item was missed in all nine blind reviews.

## 5. What each run changed

- **After run 1 (`8e67bc6`):** the convener wrote a template comment into a field that has an exact grammar; comments are now never written into files. The coverage signal (share of items found by two seats) read a complete list as incomplete; it became a per-pair capture-recapture estimate (a × b ÷ overlap). Cruxes are now labeled `factual` (settle by checking: a quote, or a command and its output) or `judgment` (one exchange, then recorded as disputed).
- **After run 2 (`8db237b`):** the stalemate rule would have closed items before the seat that found them could reply; items first rated in a round now get one more. Ratings drifted upward in deliberation, so every rating change must be tied to the item.
- **After run 3 (`e200eae`):** the tie-to-the-item rule made changes auditable but did not change their direction. The cause was the rubric itself: it overlapped (a race that corrupts data was both medium and critical) and put most functional bugs at high, while the key had rated subtle bugs medium by intent. The rubric now reads severity from a table, consequence (severe, wrong, minor) by reachability (common, conditional, edge), and the key was re-checked against it.
- **After run 4:** the new rubric worked. Blind ratings already matched on the items that had drifted, moves were balanced, and arguments used the rubric's terms (the one open item was settled as a reachability question, with a mechanism). The one result outside the key's range came with an argument that the key was wrong. Guidance for stalled members and a "Known harness behaviour" section were added.

## 6. Conclusions

- **Precision is the strength.** No false positive reached a final report in four runs. Wrong claims were withdrawn on evidence, not by majority, and every reported finding was checked against the code by every seat.
- **It keeps the convener honest.** In three of four runs a member corrected the convener, through a ledger correction or at sign-off, although the convener knew the answer key.
- **Recall did not exceed the best single seat** on this small codebase: the strongest member alone found 10 of 11 every time. The quorum's recall benefit was insurance: a weak or broken seat (5 of 11) never lowered the result. Shared blind spots remain: one item was missed by every model in every run.
- **Severity needs a precise rubric**, not deliberation rules. Consensus is not calibration; a consequence-by-reachability table was what made ratings converge on defensible values.
- **The main cost is operational.** Runs take 13 to 25 minutes and roughly three to four times the tokens of one review. Some harnesses stop between phases and need the user to resume them.
- **Use it where a wrong or missing finding is expensive** (payments, authentication, release reviews). For routine small changes, one strong reviewer gives the same recall more cheaply.

Open questions: recall on a larger, real codebase, where a union of reviewers should matter more; a convener that does not know the answers; and a deliberate sweep of files no seat flagged, aimed at shared blind spots.
