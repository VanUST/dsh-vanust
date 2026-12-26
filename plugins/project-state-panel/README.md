# @cc/dsh-project-state-panel — the Project state panel

One panel over one workspace, with six modes: **Requirements**, **Board**, **Design map**,
**Tests**, **Plan**, **Documents**. It is a LENS: it writes no file itself. Its three
writes are the owner's, and each goes through the service that owns the data — a requirement
through the Analysis Record (/analysis), a task status through the taskboard (/taskboard), a
TASK/TEST field through the state core (/state).

| mode | reads | answers |
|---|---|---|
| Requirements | docs/analysis/*.json, state/views/index.json (debt) | what each requirement is, why it exists, its status and evidence, what the owner must do |
| Plan | state/views/plan.json (the machine plan), docs/analysis/*.json only for the expanded line's editor | what to do next, grouped by the core (no invented stages, no group rule in the panel) |
| Board | index.json.tasks[], state/task/*.md on a card | where the work is, including "needs a new brief" |
| Design map | designmap/pages/*.excalidraw through the page editor | the system map, always editable |
| Tests | index.json.tests[] + state/test/*.md | what is measured, on which requirement, with which status; sorted on the column headers and editable in place |
| Documents | state/views/docs.json | the live document registry: path, review date, size, stale flag |

## Requirements: the analysis record is the source (DEC-PANEL-1)

A requirement row is built from the Analysis Record, not from the REQ mirror row:

- status — unverified, proven, violated, deferred, withdrawn, superseded, shown as a word and a
  dot; the legacy planned reads as unverified, an unknown word is shown as it is with "the status
  is not recognized".
- tier — must, normal, backlog (the weight).
- source — {by: owner|agent, quote?}.
- criteria with stable ids (AC-1, ...): explicit ids when the record has them, otherwise the
  acceptance list by position, with "Covered / Not covered" from the evidence's
  coveredCriterionIds.
- the evidence OBJECT of the latest accepted or failed run: runId, build {kind, hash},
  finishedAt, exitCode, caseId, coveredCriterionIds.
- the deferral (reason, UTC date, owner quote) or the replacing requirement.
- "In debt" comes from index.debt.items; the panel never recounts debt.

Every row and the card answer four questions: **What it is** (text), **Why** (capability),
**Status** (word, explanation, evidence), **What the owner needs** (one sentence derived from the
status and the weight). The card adds Criteria, Origin (by, quote, criteria hash) and "What you
can change".

The screen keeps the version-A row: the REQ type chip, the analysis status word, the title, up
to four criteria with ids, the task/test counters (or the "no task"/"no test" gaps) and Details,
which opens the requirement card. The card carries the weight, origin, criteria coverage, the
evidence object and "What the owner needs"; the row does not repeat the need, so the version-A
look is unchanged. Filters in the same row: search (id, text, capability), **Status** (all,
unverified, violated, proven, deferred, withdrawn, superseded), **Weight** (all, must, normal,
backlog), **Only debt**, order (oldest first, must first, by status) and Reset. A live line says
"Showing N of M, hidden K"; the legend explains every status and that backlog and a future
deferral are not debt.

### The owner's edits

The card writes the whole requirements array through /analysis {op:"upsert", initiative,
expectedRev, patch:{requirements}} — one compare-and-set on the revision the panel read. The
Analysis Record service applies the same store rules as analysis_upsert and mirrors the REQ row.

| edit | what is written | rule |
|---|---|---|
| Text | text | not empty |
| Weight | tier | must to backlog records source.by: owner |
| Criteria | acceptance (or explicit criteria) | a proven requirement returns to unverified, with a warning before the save |
| Defer | status: deferred, reason, expiresAt (UTC), ownerQuote | reason, date and owner quote are required; a Must is deferred only by the owner |
| Withdraw | status: withdrawn, ownerQuote | the owner's quote is required |
| Replace | status: superseded, by: <requirement id>, ownerQuote | the replacement must exist in the record |

proven and violated are NOT choices: only an accepted run writes them, and the /analysis command
refuses a hand-set transition (owner_status_forbidden). The REQ mirror is never edited from the
panel; the entity drawer of a REQ opens this card instead of an Edit tab.

## Debt (CT-DEBT)

Debt is not a corner counter and has no window: it is the **Only debt** filter on the
Requirements screen, where each row carries its status, weight and deferral date. Debt is
unverified (including the legacy planned), violated, and a deferred requirement whose date has
passed; proven, withdrawn, superseded, rejected, tier backlog and a deferral still in the future
are not debt. The filter's rows explain why a requirement is in debt; when the projection has no
debt answer the panel says "not measured — the count is unknown", never 0. The session State
badge keeps the Analysis Record's number as a plain indicator.

## Plan: the screen draws the machine plan, the core owns it (ARCH-PANEL-PLAN-1)

The Plan screen draws `state/views/plan.json`, written by the state core's `renderPlanJson`.
The core owns the derivation and the panel owns none of it: the initiatives arrive in plan.md's
order with their id, title and status, their counters, the owner's groups with their Russian
labels and every requirement already placed in exactly one group, plus the plan-wide counters
(confirmed, in debt, proven, unverified, violated, deferred, backlog, closed, the nearest
deferral), the flat open-task list, the live decisions, and the drafts and auto-archive as
separate lists that are in no total.

The screen draws that file: the counters line, the group chips (totals of the rows the file lists),
the breadcrumbs "All initiatives (N) › <initiative>", the by-stage / by-progress / by-title order,
the initiative list with a progress bar, and the right pane of the selected initiative's
requirement rows, "Open tasks (N)" and "Decisions (N)". A requirement belongs to exactly one group,
and because the placement is the core's rule the panel cannot list one twice. `inDebt` null reads
«неизвестно», never 0: the Analysis Record is not mounted and the plan does not know the debt. The
by-activity order is gone with the derivation: the machine plan carries no per-initiative activity
timestamp, so the screen does not invent one.

A line with no loaded analysis record draws its own fields from the projection — status, weight,
criterion count and the proof state the file measured — and says so when expanded. A line whose
record is loaded expands into the record's inline editor, because that editor writes the record,
and the record owns the text, the criteria and the deferral.

When the file is missing, incomplete (`complete: false`, with its `problems` named) or written by
another schema, the screen says "Plan not measured" with that reason and offers the human plan
`state/views/plan.md` (read when opened). It builds no plan of its own. The group headings are
the projection's own; the panel maps the six stable group ids (`decision`, `deferred`, `proven`,
`closed`, `backlog`, `remaining`) to its English words and prints any other group's label
verbatim, so the core keeps owning the grouping.

## Build drift (CT-DRIFT)

ONE COMPACT LINE AT THE BOTTOM LEFT, AND ONLY WHEN IT HAS NEWS: **Сборки различаются** appears
when the running server differs from what is installed and **Сборка не проверена** when drift was
not measured; the header badge was removed so the line appears once. `buildLineOf` still returns
the sentence for its tooltip (Build: behind (30), Build: not measured), and the panel names "not
measured" rather than claiming a sync it did not see. The left-column drift panel and the
always-on corner badges were removed on 2026-12-07: the owner read a badge that never changed as
decoration.
index.json.drift carries {status, count, changes, unmeasured,
running:{profileHash, plugins, pluginsSource, startedAt}, installed:{profileHash, plugins,
appliedAt}}: the panel reads it and never recomputes. in-sync means both sides were measured and
the profile and plugin versions match (count 0); behind counts measured changes only (one per
mismatched profile plus one per added, removed or version-changed plugin) and can be partial when
`unmeasured` is non-empty; no measurement is "not measured" with count null, because an unknown
number is not zero.

## Loading

The first paint reads state/views/index.json (one compact JSON line, one page) and
state/views/coverage.json. state/views/plan.json is read once with the panel too, so opening Plan
costs no request. The analysis records are read when the Requirements, Plan or Design map mode
opens, in one directory listing plus one read per record (up to 40), and re-read after a
requirement save so the record's new bytes are what the screen shows; on the Plan screen they are
what an expanded line edits, not what the plan is.

**The 5-second header counters read their own projection**, `state/views/counters.json`: the
unfinished/active task counts, the evidence debt's count and oldest date, the requirement counters,
the build drift and `lastSeq`. It is a few hundred bytes instead of the whole index (463 017 B and
growing on this workspace), and it is written by the core in the same pass from the same
derivation, so its numbers are the index's numbers. A workspace written by an older build has no
counters.json: the badge then reads `index.json` ONCE, keeps those numbers, and keeps looking for
counters.json on later ticks — the big file is never polled.

Entity files (state/<kind>/<ID>.md) are read on demand for a card; a legacy index whose rows
have no title falls back to those files for exactly those rows.

**A workspace with no projections asks for them once.** When the first read finds no
`state/views/index.json`, the panel sends `/state regenerate` — the core owns that write, the
panel still writes no file — and re-reads. The ask happens once per mount and a refusal is shown
as the core's own code and message, so a core that cannot write is not retried in a loop. The
header's **Refresh views** runs the same command on demand, and the empty state repeats it as
**Generate projections**. Before this, a project with analysis records but no state command in
its history showed "no generated projections" forever.

## The owner's status control

**A requirement's status is always the analysis record's.** The REQ mirror's proposed/done word
is the register's own vocabulary and is never drawn as the requirement status: the requirement
rows and the REQ drawer resolve it through analysisRef, and a REQ whose record is not loaded shows
no status instead of the mirror word.

The task list has five fluid columns (status 104px, Task, Role 148px, Progress, Updated) and no
minimum width, so a narrow panel drops Progress below 700px of table width and Updated below
520px instead of scrolling sideways. The Role cell stacks the role, the preset and the model route
the live session reports (`projectionValues.modelSelection.lastUsed`, else `next`); a task whose
sessions report no route shows "model not measured" rather than an empty chip. The list's
requirement chips collapse to two plus a counted "+N". The table's own wrapper scrolls horizontally
when the panel is narrower than the table; the page does not, so the Updated column and the
steps hint cannot leave the window at 1280 or 1737 px. The steps sentence is the cell's
accessible name, not a native tooltip that would paint past the edge.

**The Updated cell shows the row's current run when there is one.** A child the runtime reports
running makes it `working · <duration>`, and a task in review whose child just finished makes it
`awaiting acceptance · <duration>`; the duration counts from the moment the session LINKED to this
task (the board's `startedAt`, refreshed on every re-link), never from the session's creation, and
the full timestamp sits in the cell's title. A row with no run keeps the updated time it always
showed. The value is computed when the row is painted, from one `/taskboard {op:"runs"}` read taken
on load: the window stays static, and Refresh or reopening the panel updates it.

**The status badge itself is the control**: the tone-coloured badge in the task list, on the
board card and in the drawer is a native select; choosing a status applies it to the panel data
first, then sends /taskboard {op:"owner-status", id, expectedRevision, status, reason?}. A refusal
restores the previous value with its code. The status list includes needs-rebrief, which the
register maps to open, so the board's "Needs a new brief" column is a real state and not a fresh
task. A TASK without boardId cannot be changed here; without a command transport the badge is the
read-only chip. The write raises dsh:project-state-changed so the header counters re-read
immediately.

## Hiding chore tasks

The board subbar carries Hide chores (N) in both views; N is the number in the current filter. It
is a VIEW setting: no file is written and it is off by default. A chore is chore: true in the
index row or in an older TASK's frontmatter (isChoreTask).

## What it does not do

- No file write of its own: the three writes above are commands; the panel never calls
  workspaceFiles.write.
- No second geometry owner: the Design map mode mounts @cc/dsh-designmap's page editor; the panel
  draws no node, edge or label.
- No second debt counter and no state/req mirror write for a requirement: the record is the
  source, the mirror follows it.
- No history tab; the entity's revision, createdAt and updatedAt are shown where they exist.

## Registration

index.mjs is a host row with no tool, no provide and no inject; it exists so the profile can mount
the client bundle declared in package.json (dsh.client). The client registers the main panel and
the session-header State badge (PanelTrigger), which counts unfinished tasks, active tasks and
live subagents in this chat — the first three from `state/views/counters.json`, the subagents from
the live session list.
