# PLAN — one programme plan

**Initiative:** harness-workflow. **Rewritten:** 2026-12-15, from the tree as it is on that day. **Updated:** 2026-12-16 after the P3/P5 wave. **Language:** English; owner quotes verbatim.
**Status:** the one plan of record at the repository root. This revision replaces the 2026-12-14 programme text and its stale status rows (counts of drafts, cases, board rows and wave states that the tree no longer supports). Old wave ids (`W*`, `E-W*`) stay in their task records; this file no longer keeps rows for them. A new plan fragment is merged here, not written beside it.

## What is done (re-derived from the tree, 2026-12-16)

| area | state | evidence |
|---|---|---|
| Plan item entity | done: kind `plan`, `state/plan/PLAN-nnn.md`, statuses `proposed|approved|rejected`, execution fields `verification`, `completionCondition`, `stopReasons[]`, `batchId`, links `req|test|task`; identity `plan-item:<recordId>#<itemId>` | `plugins/project-state/lib/state-base.mjs:71`, `plan-fields.mjs:4-5,34-49`, `merge.mjs:70` |
| Plan item authorship | done: architect proposes (`role:'architect'`), owner confirms or edits (`origin:'human'`); a non-owner cannot set a status other than `proposed` | `plan-fields.mjs:8-15`, `state-service-edit.mjs:28,35-49` |
| Plan item links and CAS | done: owner-only link/unlink, target must exist, `revision_required`/`revision_conflict` | `state-service-link.mjs`, `plan-fields.mjs:97-111`, `state-service-edit.mjs:7,51-61` |
| Plan intake from a document | done: preview/commit, plan items committed through the state core in the owner's name; a work item with unresolved links stays `proposed` | `plugins/analysis/lib/analysis-document-intake.mjs:268-317,360-364`, `scripts/lib/plan/intake-plan.mjs:130-135,178-274` |
| Plan item in completion | done: approved plan item bytes enter the plan fingerprint and a changed plan refuses completion (`plan_fingerprint_stale`) | `plugins/project-state/lib/completion-context.mjs:11-25,39-45`, `plugins/analysis/lib/analysis-completion-rules.mjs:18-40` |
| Plan projection v2 | done: `state/views/plan.json` schemaVersion 2 with approved and proposed items, `groups`, `anchor`, `counts`, link-based requirement join; project-state 0.1.74; tests 90/90 (89/89 at P1), portability 25/25 | `plugins/project-state/package.json`, `plugins/project-state/lib/views-data.mjs`, `views-plan-rows.mjs` |
| Plan screen | done: chronology screen and plan-window reading `plan.json` v2; panel 0.1.150 with the `PlanItemCrud` create/edit/reject forms; 2000-item window 0.5–0.8 ms printed by the test; tests 84/84 | `plugins/project-state-panel/src/plan.mjs`, `plan-window.mjs`, `package.json` |
| Plan item CRUD (P3) | done: `/state` create/reject for kind `plan` with owner role and CAS — owner create writes `approved`, architect create leaves `proposed`, a stale revision is refused `revision_conflict`, reject keeps the item and writes the reason; tests `plugins/project-state/test/plan-command.test.mjs`; TEST-037 verified (`tests/cases/plan-item-crud.test.mjs`) | `plugins/project-state/index.mjs`, `lib/plan-fields.mjs`, `plugins/project-state-panel/src/plan.mjs`, `src/store/commands.mjs`, `state/test/TEST-037.md` |
| Owner/document intake and architect answer (P5) | done: analysis 0.1.93 — document-intake commit sets `draft: false` and `source.by: owner` (the record stays ready); the full answer fixture parses with zero unrecognized; TEST-038 verified; GUIDE row and TERMINOLOGY «Приём требования» | `plugins/analysis/lib/analysis-document-intake.mjs`, `plugins/analysis/test/architect-answer-fixture.test.mjs`, `state/test/TEST-038.md`, `docs/GUIDE.md` |
| Z3 scope budget | done: S1 taskboard 0.153 (`budget.mjs`), S2 orchestrator 0.152, S3 docs `ARCHITECTURE.md` CT-BRIEF; TEST-035 and TEST-036 verified | `plugins/taskboard`, `plugins/orchestrator`, `docs/ARCHITECTURE.md`, `state/test/TEST-035.md`, `state/test/TEST-036.md` |
| Plugin versions | done: project-state 0.1.74, project-state-panel 0.1.150, analysis 0.1.93, taskboard 0.154, orchestrator 0.152, state-feed 0.39 | `plugins/project-state/package.json`, `plugins/project-state-panel/package.json`, `plugins/analysis/package.json`, `plugins/taskboard/package.json`, `plugins/orchestrator/package.json`, `plugins/state-feed/package.json` |
| Chain header rollout | done: check-chain 60 modules pass, 0 frozen; 25 plugins repacked | chain check, 2026-12-16 |
| Inline docs | done: baseline 0, stale 0 | inline-docs check, 2026-12-16 |
| Compaction limits | done: R-COMPACT — all 11 presets identical; Codex 0.8 → 78 464, Flash → 524 288 | R-COMPACT, 2026-12-15 |
| 3.3 wall-clock duration | done: R-DURATION — 173 sessions, totalMs 9399592421, `baseline1_4.comparable:false` | R-DURATION, 2026-12-15 |
| B-41 devops-lane driver | done: `node --test tests/devops-lane/driver.mjs` 20/20 checks, exit 0 | `tests/devops-lane/driver.mjs` |
| Data repair | done: R-1..R-6 and REQ-* references repaired; 290 reasonless cancels reported, not invented; the repair command moved into `plugins/taskboard/repair-refs.mjs` | `.dsh/taskboard.json`; `plugins/taskboard/repair-refs.mjs` |
| Hindsight memory daemon | done: the daemon answers HTTP 200 on 127.0.0.1:18888 | `curl http://127.0.0.1:18888/health`, 2026-12-16 |
| Proof pack (proven requirements) | done: 31 requirements proven through verified cases and fresh runs; record rev 325 ready (review rev 324): 46 requirements, 31 proven, 15 deferred by the owner, 0 unverified; case library 56 cases: 49 verified, 6 unverified, 1 superseded, 0 stale | `docs/analysis/harness-workflow.json`; `docs/cases/`; `state/test/TEST-035.md`..`TEST-056.md` |
| Analysis record | done: rev 325 ready (review rev 324) — 46 requirements, 31 proven, 15 deferred (owner 2026-12-16, `ownerQuote`: «принять батчем все 15», `expiresAt`: 2027-06-30), 0 unverified, 17 decisions, 0 errors, 4 warnings; 15 deferred carry the owner basis; 2 requirements remain drafts (`draft: true`: `R-AUTH`, `R-WRITE`); owner-basis hash, owner-only fields, evidence admission, verdict roles hold | `docs/analysis/harness-workflow.json`; `docs/ARCHITECTURE.md` CT-AUTHORITY, CT-INDEPENDENCE |

**Not there:** P4 (optional `reason` on a plan item) is not needed — the rejection reason stays in the body per P3, so no field was added. P6 upkeep is done in this revision. The 15 remaining requirements are deferred by the owner until 2027-06-30 (`ownerQuote`: «принять батчем все 15»), 0 unverified. Completion still reports `registry_invalid` (the analysis checker has no project-state core) and `architect_verdict_required`; `architectVerdict` is not recorded. Open items of the earlier programme are in Leftovers below.

## Risks and what would break

- Projection v2 shipped without the matching panel is refused by an old panel (the panel refuses unknown schemaVersion); projection and panel ship in one release row, and the panel accepts 2 and 1.
- Completion fingerprint includes only approved items: showing proposed items does not change it; an edit to an approved item refuses completion (`plan_fingerprint_stale`).
- A missing link shows "link unresolved" on the item, and the item stays `proposed` if it was never approved.
- Budgets are test targets: the 2000-item window measured 0.5–0.8 ms; the 500-item repaint ≤ 100 ms is not measured.
- The 236 px card fits two lines of ≤ 26 characters with "…"; longer titles are truncated.
- Compaction limits are per provider+model: R-COMPACT shows all 11 presets identical, Codex 0.8 → 78 464, Flash → 524 288; a global limit or a model change needs each preset updated.

## Leftovers from the earlier programme

| item | status | evidence (2026-12-16) |
|---|---|---|
| G1–G3 chain header rollout | DONE | check-chain 60 modules pass; 25 plugins repacked |
| Header for the one frozen module `plugins/project-state/index.mjs` | DONE | check-chain 60 modules pass, 0 frozen |
| Z3 scope budget — design ARCH-SCOPE-1 | DONE | analysis record rev 279 |
| Z3 scope budget — S1 taskboard | DONE | taskboard 0.153 (`budget.mjs`); TEST-035 verified |
| Z3 scope budget — S2 orchestrator | DONE | orchestrator 0.152; TEST-035, TEST-036 verified |
| Z3 scope budget — S3 docs | DONE | `docs/ARCHITECTURE.md` CT-BRIEF; TEST-036 verified |
| 3.3 wall-clock duration | DONE | R-DURATION: 173 sessions, totalMs 9399592421, `baseline1_4.comparable:false` |
| Data repair R-1..R-6 and REQ-* refs | DONE except 290 reasonless cancels reported, not invented; the repair command moved into `plugins/taskboard/repair-refs.mjs` | `.dsh/taskboard.json`; `plugins/taskboard/repair-refs.mjs` |
| B-41 devops-lane driver | DONE | `node --test tests/devops-lane/driver.mjs`: 20/20 checks, exit 0 |
| Inline-doc baseline | DONE | baseline 0, stale 0 |
| GUIDE row for the architect answer and owner confirmation | DONE | `docs/GUIDE.md`; TERMINOLOGY «Приём требования» |
| Proving the record (proof pack) | DONE: 31 proven, 15 deferred by the owner, 0 unverified | record rev 325 ready: 46 requirements, 31 proven, 15 deferred (owner 2026-12-16, `ownerQuote`: «принять батчем все 15», `expiresAt`: 2027-06-30), 0 unverified; 56 cases (49 verified, 6 unverified, 1 superseded, 0 stale); proven through TEST-035..056 and fresh runs; includes R-PLANVIEW AC-3, R-NAV/R-NAV2 AC-2, R-SEAT AC-2, 7 panel UX browser criteria, R-LANG, R-LEAN, R-SPLIT, R-CHATLOAD; `architectVerdict` is not yet recorded |

## Design of the plan view — ARCH-PLANVIEW-1

**Decision (owner confirms):** the plan screen draws the plan as an ordered sequence of plan items grouped by batch, with planned items in the same sequence; requirements are nodes linked to items (many-to-many); cases and tasks are lists opened from a requirement, not graph columns; the screen shows one window of at most 8 items, centred on the current item, and collapses the rest; no state field is added; the projection becomes schemaVersion 2 in the same release as the panel.

### Data model — no new field

The model already carries everything the chronology needs: `order` (integer position in the plan), `batchId` (group of items executed together; may be empty), `status` (`proposed|approved|rejected`), `createdAt` (when the item was written) and `updatedAt` (last change), `verification`, `completionCondition`, `stopReasons`, and `links[]`. No entity, merge or journal change.

- **Order of the sequence:** `order` ascending, then `id` ascending (PLAN-nnn). Stable across edits and restarts; no layout is stored anywhere.
- **Groups:** `batchId` ascending by the smallest `order` in the batch; items without a batchId form the group of their own position (label "No batch"). A batch is a semantic block of the plan (notes/TODO.md 9) — the two-level hierarchy requested by 4в, without a parent field.
- **Dates:** shown as a caption on the selected item only: "created <createdAt>, changed <updatedAt>". There is no separate approval date; adding `approvedAt` is rejected for now because the chronology is `order`, not time, and every edit would make a time axis lie.
- **Planned items:** `proposed` items are part of the same sequence with their links; `rejected` items are left out of the rows and counted in `counts.rejected`.
- **Links are many-to-many already:** an item names requirements, tests and tasks in `links[]`; a requirement may be linked by several items (several mirror links or several records); cases join a requirement by `case.reqId`, tasks by `task.reqIds` or by a `task` link from the item. A requirement linked from three items is one node with three incoming edges, not three nodes.
- **Unit of work (notes/TODO.md 19):** the plan item is the unit — its own title, body, `verification`, `completionCondition`, `stopReasons`, `batchId`; requirements are capabilities linked to it. The projection stops requiring `itemId` to be a requirement id: the mirror (`recordId#itemId`) is a fallback only when no `req` link exists and the itemId names a requirement. A guideline of at most 7 linked requirements per item goes in the owner-facing text; it is not a gate.

### Projection v2 — `state/views/plan.json`

`plugins/project-state/lib/views-data.mjs` (`planItemRows`) and `views-plan-rows.mjs` (`planProjection`):

- `schemaVersion: 2`.
- `items[]`: all plan items with status `approved` or `proposed`. Row fields: today's `{id,title,order,status,source,recordId,itemId,counts,requirements,cases,tasks}` plus `planned` (`status === 'proposed'`), `batchId`, `verification`, `completionCondition`, `stopReasons`, `createdAt`, `updatedAt`. Requirement rows keep `{id,reqId,recordId,itemId,title,status,criteria}`; case rows `{id,reqId,status}`; task rows `{id,title,status}`.
- `groups[]`: `[{batchId, order, items:[PLAN-nnn]}]` in chronology order.
- `anchor`: `{planId, order}` — the first approved item that has at least one linked task in `open|active|review|blocked`, else the last approved item, else `null`. Derived, never stored.
- `counts`: adds `approved`, `proposed`, `rejected`; `initiatives` keeps its shape as the fallback for a ledger without plan items; `complete`, `problems`, `generatedAt` unchanged.
- `plan.md` and `state/plan.yaml` (`views-plan-render.mjs`) render the same `items`/`groups`, so the three outputs carry one model (the "0 of 0" disagreement is closed here).
- Panel `validatePlan` (`plugins/project-state-panel/src/store/projection.mjs:371-404`) accepts `schemaVersion` 2 and still accepts 1 (drawn as before). Projection and panel ship in one release row, as before (the panel refuses unknown versions).

### Screen

`plugins/project-state-panel/src/plan.mjs`, `plan-graph.mjs`, new pure `plan-window.mjs`:

- **Chronology strip:** one row per plan item in `order`, grouped under a batch header (`batchId` or "No batch") with its item counts. Card 236×72 px; title clamped to two lines of 52 characters (the current `truncate(…, 34)` cuts the meaning); a status chip; "N of M proven" from the linked requirements; a planned item is drawn dashed. Cards are laid out by index (row 96 px, width 1084), not by dates.
- **Requirements:** second column, nodes 236×72 px, only the requirements linked by visible items; one edge per (item, requirement), lanes offset per target so several items into one requirement do not overlap; a requirement's node shows "K items" when K > 1.
- **Focus:** selecting an item shows its body, `verification`, `completionCondition`, `stopReasons`, `batchId`, links and tasks in the side panel. Selecting a requirement lists its cases and tasks with status (they are not graph nodes anymore) and offers "show in timeline" — every plan item linking it, including ones outside the window.
- **Window (only current):** at most 8 plan items: up to 2 before the anchor, the anchor, rest after. Earlier items collapse to one button "Earlier: N items"; items after the window to "Later: N planned". Requirements column at most 12 nodes, with "More N" opening the list. Edges at most 80.
- **Narrow screens (<760 px, existing `useNarrow`):** the list fallback in the same order, one open item with its requirements; no graph.
- **Adaptation:** the screen stores nothing. `plan.json` is recomputed by the core on a journal change and re-read on `reloadToken` (`page-state.mjs:196-206`); a new plan item appears at its `order` position on the next read, a changed case/requirement/task status comes from its owner through the projection, a removed link shows "link unresolved" on the item and the item stays `proposed` if it was never approved. Selection is kept by `PLAN-nnn`; if it disappears, selection falls back to `anchor`.
- **Budgets to prove by check (not measured yet):** window computation over 2000 items < 16 ms; drawn elements ≤ 8 item cards + 12 requirement cards + 80 paths = ≤ 200 SVG elements; `plan.json` for 500 items ≤ 400 KB; repaint after a re-read ≤ 100 ms on a 500-item fixture. These numbers go into `plan-window.test.mjs`; the measured value is printed by the run.

### Rejected alternatives

1. **Time as the axis** (x = createdAt/updatedAt) — rejected: items are written ahead of time and edited after; a time axis reorders on an edit and shows a false history. `order` is the plan's own sequence; dates are captions.
2. **A parent field and a plan tree** — rejected now: `batchId` is a block already; a third level and a new concept (the glossary has none) wait for a stated need.
3. **New "plan" entity above plan items** — rejected: the Analysis Record owns the set of items; several records are several plans, grouped by batch.
4. **Cases and tasks always drawn as nodes** (current graph) — rejected: every requirement pulls its cases and tasks into the picture, which is the n×m clutter the owner sees. They are lists under a focused requirement.
5. **Storing the window or the layout in the state** — rejected: one writer per rule; the projection is recomputed and the view derives the window from data.
6. **One plan item per requirement** (the mirror join) — rejected: it is notes/TODO.md 19. Items link requirements many-to-many.
7. **`approvedAt`/`startedAt` fields** — rejected for now: no rule would write them truthfully on every transition; no chronology need.

### Rollback

No state file changes shape, so rollback is a code rollback of the one release row (projection v2 + panel that reads it): restore the previous projection, regenerate views (`/state regenerate`), the panel accepts schemaVersion 1 again; plan items in `state/plan/` are untouched. Risk of the change: the panel accepting version 2 but the core still writing version 1 (or the reverse) — ruled out by shipping them in one row and by `validatePlan` accepting both.

## Answers to notes/TODO.md

| # | answer |
|---|---|
| 1–3 | PLAN.md is this file; review and backend bugs are tasks, not design rows. |
| 4a Requirements | CRUD already has one writer (analysis `upsert`, document intake); add nothing to the data. Proposal: one requirements screen reading `index.json` plus the record, counters from the same read (proven/unverified/drafts/debt), filter by status and tier; delete = status change with a reason, never a physical delete. Separate UX task on the flash model. |
| 4b Cases | done: the panel has the case create/edit form from the library fields (title, requirement, steps, expected, command, test path, reason), written through the case library; edit carries `expectedRevision`; the counters (verified/stale/unverified, last run) come from the case library projection | `plugins/project-state-panel/src/requirements/case-form.mjs:37-51`, `src/store/commands.mjs` (`saveCase`) |
| 4в Plan | This design: sequence and batches, planned items, window, CRUD through `/state` (create, edit with revision, reject; reject replaces delete and keeps the journal), one open item with its requirements and tasks. |
| 4г Taskboard | Keep. A UX pass is a separate task on deepseek-flash; no model change here. |
| 4д Map | Keep the Excalidraw map owner-only. |
| 4е Bugs | The theme tokens exist for light and dark (`src/styles/base.mjs`); duplicate buttons and visual defects need one screenshot example each. L0/L1 UX task on the flash model. |
| 5 Prompts | One measured source, `PRESET-PROMPTS.md`; a prompt task edits it and re-measures. Not part of this design. |
| 6 Orchestrator speed | Measure first: tool calls per completed requirement and the share of the context spent on tool results; then batch prompts and one batch session. Rejected: more parallel seats before the numbers exist. |
| 7 Architect checkpoints | A checkpoint is a batch boundary: the batch header shows how many of its items are done; the architect plan verdict stays where it is (`analysis-completion-rules.mjs`). No new entity, no new field. |
| 8 Workflow entities | Already owned: requirements/decisions in the Analysis Record, cases in the case library, tasks on the board, documents in the registry, plan items in the state. The client reads owners' statuses and stores none. Rejected: one more entity model. |
| 9 Scaling and types | Block = `batchId`, unit = plan item (guideline ≤ 7 requirements), capability = requirement. Greenfield, legacy, research and content use the same entities: a hypothesis is a decision, an unproven claim has `verification: proof`; no per-type workflow until a real case shows a missing field. |
| 10 Load lag | Performance study, not this design. |
| 11 Librarian | Accept the merge of context gatherer and the docs preset into one role that owns documents (the registry and `check-documentation` already enforce truth); its own task, not a dependency of the plan view. |
| 12 Ponytail | Part of 5: measure that its block survives the prompt edit. |
| 13 Test speed and invalidation | Batch: one case run serves all tasks it covers; invalidation stays by `surfaceFiles` and the coverage input digest (`coverage.mjs:199`); a shared failing test is one fix task, not N testers. Rejected: "invalidate nothing". |
| 14 Linearization | Plan items are written for a flash worker: one outcome, `completionCondition`, `stopReasons`; detailed steps live in the task brief, not in the item. One item may still be a large batch in one delegation. |
| 15 Web-quality-skills | Optional input for the UX pass. |
| 16 Personal discipline | Not a design topic (owner's own words). |
| 17 One source of requirements | Accept: a requirement from the owner or from a document is confirmed at intake (the owner's commit is the confirmation; the record stays ready), with `source.by: owner`; a case's author is the tester, the owner or the document. Proof is still required. |
| 18 Parseable architect answer | The intake parser already reads `Requirement|Case|Decision|Item|Plan item` blocks with fields (`scripts/lib/plan/intake.mjs:15-17`); the architect answers in that format, the owner previews and commits. Add a fixture test: the full answer parses with zero unrecognized. |
| 19 One item, many requirements | Covered by this design: the plan item is the unit; requirements are links; the mirror join is dropped. |

## Remaining work, in order

Each step is one task with its own checks; all checks are commands with exit codes.

1. **P1 — plan projection v2 (BACKEND, project-state).** Files: `views-data.mjs` (`planItemRows`), `views-plan-rows.mjs` (`planProjection`), `views-plan-render.mjs`, `views.mjs`. Emit approved and proposed items with the fields above, `groups`, `anchor`, `counts`, link-based requirement join. Check: `node --test plugins/project-state/test/views-plan.mjs plugins/project-state/test/views.test.mjs`; a proposed item is present, a rejected one is absent, a requirement linked by two items appears under both, two runs on the same input are byte-identical, `plan.md`/`plan.yaml`/`plan.json` count the same items. **DONE (2026-12-15):** project-state 0.1.73 (now 0.1.74); tests 89/89 at P1 (90/90 now); portability 25/25.
2. **P2 — panel validator and window (FRONTEND, deepseek-flash).** Files: `src/store/projection.mjs` (`validatePlan` accepts 2 and 1), new `src/plan-window.mjs` (pure window slice and capacities), `src/plan-graph.mjs` (chronology layout, focus, collapse rows), `src/plan.mjs`, `src/styles/layout.mjs`. Check: `node --test plugins/project-state-panel/test/plan-screen.test.mjs plugins/project-state-panel/test/plan-window.test.mjs`; 2000-item fixture: window ≤ 8 items, ≤ 12 requirement nodes, ≤ 80 edges, computation < 16 ms; one requirement linked by two items yields one node and two edges; narrow width yields the list. **DONE (2026-12-15):** panel 0.1.149 (now 0.1.150); tests 84/84; 2000-item window 0.5–0.8 ms printed by the test.
3. **P3 — plan item CRUD in the panel (FRONTEND + BACKEND).** Files: `plugins/project-state/index.mjs` (`/state` ops create/reject for kind plan with owner role and CAS), `src/plan.mjs` and a form, `src/store/commands.mjs`. Check: plugin-state plan entity tests; create as owner, edit with `expectedRevision`, reject with reason; a non-owner create leaves the status `proposed`; a stale revision is refused `revision_conflict`. **DONE (2026-12-16):** project-state 0.1.74, panel 0.1.150; `plan-command.test.mjs` green; TEST-037 verified.
4. **P4 — optional `reason` on a plan item (BACKEND, only if P3 needs it).** File: `plan-fields.mjs`, `state-model.mjs`. Without it the rejection reason goes in the body; add the field only when the form needs it as data. **NOT NEEDED (2026-12-16):** P3 keeps the reason in the body; no `reason` field was added.
5. **P5 — owner/doc requirement and architect-answer format (BACKEND + DOCS).** Files: `plugins/analysis/lib/analysis-document-intake.mjs`, `scripts/lib/plan/intake.mjs`, a fixture; a docs role row in `docs/GUIDE.md` describing the answer format. Check: an owner/document requirement lands with `draft: false` and `source.by: owner`; the fixture parses with zero unrecognized. **DONE (2026-12-16):** analysis 0.1.93; TEST-038 verified; GUIDE row and TERMINOLOGY «Приём требования»; the full answer fixture parses with zero unrecognized.
6. **P6 — PLAN.md upkeep (DOCS).** After each wave the docs role replaces the affected "What is done" row with its evidence; no status row outlives its artifact. **DONE (2026-12-16):** PLAN.md registered in docs/INDEX.md; proof-status rows match the record (rev 325; review rev 324): 46 requirements, 31 proven, 15 deferred, 0 unverified; 56 cases, 49 verified. Remaining completion findings: `registry_invalid` and `architect_verdict_required`.

The panel visual round stays on deepseek-flash (owner's constraint); this design is the brief for P1–P3.

## Not approved — do not build

- A plan tree with a parent field; a separate "programme" entity; per-project-type workflows; an `approvedAt` field; a stored layout.
- Rewriting old analysis records or owner quotes; physical deletion of plan items (reject instead).

## Verification

Every claim in this file is checked by a command with its exit code or by the file and line it names. The live :3080 is not restarted from inside a session; no kit-update, no commit in the design task.
