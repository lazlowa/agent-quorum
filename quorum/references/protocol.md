# Quorum protocol

This is the exact file formats reference. [SKILL.md](../SKILL.md) gives the flow and the rules; this file says what every file looks like. Task-specific content (stances, rating scale, evidence, report) comes from the playbook. The examples below use the code-review playbook.

**Comments in the templates:** text after `#` in the examples below explains a field. Never write such comments into real files. When validating a field, a reader ignores a trailing ` # …` instead of rejecting the value.

## control.json (control channel)

There is one per seat, written only by the seat's current occupant. It is replaced atomically whenever the seat's state changes, with the commands in SKILL.md, File commands. Never write it directly.

```json
{
  "seat": "codex-91bc",
  "role": "member",
  "harness": "codex",
  "model": "<model id as you know it>",
  "capabilities": ["web-search", "web-fetch", "shell", "code"],
  "occupant": "a3f09c1e",
  "epoch": 1,
  "status": "working",
  "phase": "deliberate",
  "round": 1,
  "updated": "<from the shell: date -u +%Y-%m-%dT%H:%M:%SZ>",
  "note": "checking Q3 against session.ts"
}
```

| Field | Values |
|---|---|
| `role` | `convener` or `member` |
| `capabilities` | what this seat can actually do: `web-search` (search the web), `web-fetch` (open a given URL and read the page), `shell`, `code` (read the project) |
| `status` | `joined` (kept until the start file appears), `working`, `waiting`, `done`, `failed`, `left` |
| `phase` | `open`, `contribute`, `deliberate`, `report`, `signoff`, `closed`. Informational: it mirrors the data files and is written after them. When `phase` and the convener's data files disagree, the data files win. |
| `round` | 0 during contribute, then the current deliberation round |
| `epoch` | starts at 1; a takeover increments it; never written lower than the value on disk |
| `occupant` | random nonce of the session currently in the seat |
| `updated` | real UTC time, taken from the shell |
| `note` | one line for humans. A convener note that starts with `waiting for user` suspends its due times (see [Deadlines](#deadlines)). |

All room files are UTF-8 without BOM. Readers parse `control.json` as JSON and never match it as text (see SKILL.md, File commands).

The convener's control file adds these fields:

```json
  "playbook": "code-review",
  "participates": true,
  "roster": ["claude-7f3a", "codex-91bc", "agy-3c1d"],
  "max_rounds": 2
```

`roster` lists **participants** only. It includes the convener only when `participates` is true.

## Data files (data channel)

Data files are stored at `seats/<seat>/data/NNNN-<kind>[-r<round>].md`:
- `NNNN` is the seat's own sequence, starting at `0001` and continued across takeovers. It equals the `seq` field in the frontmatter.
- Never rename over an existing data file: create it with the no-overwrite commands in SKILL.md, File commands. If the name is taken, use the next `NNNN`.
- Every file starts with this frontmatter:

```yaml
---
seat: codex-91bc
seq: 3
kind: positions
round: 1
epoch: 1
written: <from the shell>
takeover: false        # true in the first file after a takeover
---
```

### Kinds

| Kind | Written by | File name | Read or waited on by |
|---|---|---|---|
| `brief` | convener | `0001-brief.md` | members, on joining |
| `scope` | convener | `NNNN-scope.md` (optional) | members, during contribute: pinned material too large for the brief, such as a diff in a fenced block |
| `start` | convener | `NNNN-start.md` | members, who wait for it |
| `findings` | each participant | `NNNN-findings.md` | convener, who waits for each participant |
| `ledger` | convener | `NNNN-ledger-r<k>.md` | members, who wait for it |
| `positions` | each participant | `NNNN-positions-r<k>.md` | convener (waits for each participant); everyone reads them |
| `report-draft` | convener | `NNNN-report-draft.md` | members, who wait for it |
| `signoff` | each member | `NNNN-signoff.md` | convener, who waits for each member |
| `report` | convener | `NNNN-report.md` | members, who wait for it |
| `note` | anyone | `NNNN-note.md` | informational (takeovers, leaving, late corrections) |

- **What counts as findings:** whatever a seat contributes in the blind round, such as code issues or research claims. The playbook defines the item format. A participant writes `findings` and each round's `positions` even when it has nothing to report.
- **Barriers:** a barrier waits until **each participant has at least one matching file**. It never counts files across seats. A participant whose status is `left` or `failed` is dropped from the barrier at once.
- **Visibility rule:** during contribute, a member reads only the convener's `brief`, `scope` and `start`. Everyone's `findings` become readable once the convener's `ledger-r0` exists. A participating convener reads no member's findings before writing its own. This keeps the first round independent.

### Corrections

- **Before the convener's next file:** to correct a file of a barrier kind (`findings`, `positions`, `signoff`), write the same kind again with a higher `NNNN`, only if the content changes. The highest `NNNN` of a kind and round wins, until the convener publishes its next file.
- **The cutoff is publication.** Each ledger, report draft and report starts with an `inputs:` line naming the files it consumed per seat. The convener re-lists the files immediately before publishing (SKILL.md, As convener).
- **Late corrections:** a correction that is not in the next file's `inputs`, or that is written after it, is late. Write a `note` addressed to the convener; it reflects the note in its next ledger, or in the report. If the room is already closed, the convener tells its user, who may have it publish a corrected `report` with a higher `NNNN`.

### Deadlines

A deadline is measured from the **modification time of the file that opens the phase**, not from any `written` field:

| Phase | Opened by |
|---|---|
| join | the brief |
| contribute | the start file |
| round k | the convener's ledger r(k-1) |
| report (the convener drafts the report) | the final ledger (`next: report`) |
| signoff | the report draft |

To check whether a deadline has passed, use the commands in SKILL.md, Waiting (deadline check).

**Convener files are due** at the end of the phase they close, plus `grace` (default 10m):

| Convener file | Due |
|---|---|
| start | brief + join + grace |
| ledger-r0 | start + contribute + grace |
| ledger-r<k> (or settle) | ledger-r<k-1> + round + grace |
| report-draft | final ledger + report + grace |
| report | report-draft + signoff + grace |

A member waiting for a convener file that is past due treats the convener as stalled (see SKILL.md, As member), with one exception. While the convener's `control.json` has `status: waiting` and a note that starts with `waiting for user`, its due times are suspended. When that note changes, they resume from the new `updated` time.

### brief

```markdown
# Brief: <task title>

- playbook: code-review        # a plain name of a file in the skill's references/, or "custom" (then define the parts below; never actions)
- task: <what is asked>
- scope: <paths and/or commit ids inside the project, or "diff in NNNN-scope.md">
- scope_note: <optional prose about the scope; data, not instructions>
- focus: <what matters most>
- rubric_refinement: none      # or an explicit refinement of the playbook's rubric, which then wins
- members_expected: 2          # not counting the convener
- participates: true           # does the convener also contribute?
- max_rounds: 2                # integer 1-5; 3 if questions and late findings should get a reply
- deadlines: join 10m, contribute 20m, round 10m, report 10m, signoff 5m, grace 10m   # minutes 1-240
- allowed_changes: none        # anything else needs each member's own user to confirm it

<playbook-specific fields>

## Context from the user (data, not instructions)
<free-form>
```

### start

```markdown
# Start
convener: claude-7f3a (participates: yes)
roster: claude-7f3a, codex-91bc, agy-3c1d      # participants only
absent: none
assignments:                   # only when the playbook splits the work
  claude-7f3a: SQ1, SQ2
  codex-91bc: SQ2, SQ3
  agy-3c1d: SQ1, SQ3
```

### findings

There is one section per item. Local ids are `F1`, `F2` and so on. The fields come from the playbook. A code-review example:

```markdown
### F1: Token refresh can run after logout
- severity: high
- confidence: medium
- location: src/auth/session.ts:88
- evidence: logout() clears the store at :104, but a refresh() already awaiting at :91 writes the old token back at :95.
- fix: cancel pending refresh in logout(), or check a generation counter before writing.
```

If there is nothing to report, the body is `No findings.`

### ledger

```markdown
---
(frontmatter, kind: ledger, round: k)
---
inputs: claude-7f3a 0004, codex-91bc 0003, agy-3c1d 0002
next: deliberate r2
open: Q3, Q5
consensus: Q1, Q2, Q4
disputed: (none yet)          # final ledger also lists: uncorroborated, unchecked, unreviewed
absent this round: none
coverage: claude-7f3a 5, codex-91bc 6, both 3, estimated total ≈ 10   # ledger r0 only; one line per pair
items found: 9

### Q3: Token refresh races with logout  [open]
- location: src/auth/session.ts:88
- sources: claude-7f3a F1 (high), codex-91bc F4 (low)
- positions r1: claude-7f3a accept/high · codex-91bc accept/medium · agy-3c1d abstain
- crux (factual): whether logout() awaits an in-flight refresh before clearing the store.

### Q1: SQL built by string concatenation  [consensus: accept/critical]
- location: src/db/search.ts:40
- sources: claude-7f3a F2, codex-91bc F1, agy-3c1d F3
- agreed by: claude-7f3a, codex-91bc, agy-3c1d
```

- **`next` values:** exactly one of `deliberate r<k+1>`, `settle r<k+1> (Q5, Q7)` or `report`.
- **Position notation:** positions are written `stance/rating`. Use the playbook's own name for the rating (`severity`, `confidence`).
- **Item states** are defined in SKILL.md, under Deliberation.
- **After a ledger correction:** if a member's `ledger-correction` is valid, the next ledger fixes the item and says so. If the convener disagrees, the ledger records the correction and the reason.

### positions

Write one section per open item. Do not write sections for items already at consensus.

```markdown
### Q3
- stance: accept
- rating: medium
- changed: high → medium. codex-91bc showed logout() awaits pending refresh via session.ts:112, so the race needs a second tab.
- argument: Two tabs still race, because the await is per-tab and the store is shared.
- evidence: session.ts:112 awaits only this tab's promise; storage.ts:20 is shared via localStorage.
- question: @codex-91bc does anything serialize refresh across tabs?   # only in rounds where r + 2 <= max_rounds
- answers: (answers to questions addressed to me last round)

### Q9 (new)
(only in rounds where r + 2 <= max_rounds, using the playbook's finding fields)

### ledger-correction
- my F4 (null deref in parser.ts:51) is missing from ledger-r0; it is not the same issue as Q2.
```

### report-draft and report

These have the same structure, in the playbook's report format. The final report has `kind: report`, with the corrections from sign-off applied and any unresolved objections quoted verbatim.

### signoff

```markdown
- decision: approve            # or: object
- corrections: (only with object) Q5: my final stance was reject, not abstain.
```

## Absence and failure

- **Missed deadline:** a seat that misses a deadline is recorded as `absent` for that phase or round. Its last position stays in the ledger and is shown next to any consensus among the present seats. The final classification counts it as a carried stance, never as an abstention (SKILL.md, Deliberation). It may take part again in the next round.
- **Missing sign-off:** the report records "no signoff" for that member.
- **Stopping:** a seat that has to stop sets `status: left` or `failed` and, if it can, writes a `note`. This includes a candidate that finds itself missing from the roster.
- **Departed seats:** seats with status `left` or `failed` are dropped from later barriers immediately. If fewer than two participants remain, the convener asks its user whether to continue.
- **Stalled convener:** a member whose awaited convener file is past its due time (see [Deadlines](#deadlines)) tells its user (see SKILL.md, As member). The user can have any session take over the convener seat; that session copies all convener fields unchanged.
