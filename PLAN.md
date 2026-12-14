# PLAN — one programme plan

**Initiative:** harness-workflow. **Merged:** 2026-12-14, twice that day; the second merge carries PLAN-EXTRA.md and the model review of the orchestrator workflow into this file. **Language:** English; owner quotes stay verbatim.
**Status:** the one plan of record. This file replaces six documents — the earlier PLAN.md text, OWNER-ADDENDUM.md, notes/changes/PLAN_EXTRA_2.md, notes/changes/PLAN_EXTRA_3.md, plan_extra_5.md and PLAN-EXTRA.md. Those five files are deleted after the id grep in the last section; every id they carried is below.

**This is the only plan file.** A new plan fragment is merged here, not written beside it: a second plan is the "rule in two places" failure this programme exists to remove.

Status words, used strictly: **DONE** — an artifact in the tree proves the item's own acceptance; **PARTIAL** — part of it exists and the missing part is named; **NOT STARTED** — no artifact; **DROPPED** — a later revision withdrew it, cited; **DECIDED** — an owner decision, no artifact owed, its implementation is a named item; **OPEN** — stated but not proven; **CONFIRMED** — re-checked in this merge, with the artifact; **APPLIED** / **CARRIED** / **STANDING** — the revision took effect here. A closed task is not evidence.

## Outcome

Measured on the tree of 2026-12-14:

- The host adapter exists (plugins/host-kit 0.1.2). The panel builds from src/ (plugins/project-state-panel/build-client.mjs, client.js 0.1.118) and its plan screen draws the projection's items, criteria coverage and tasks (src/plan.mjs).
- The plan projection carries items with each criterion's covering case and accepted run, and the traced tasks (plugins/project-state/lib/views.mjs); the schema is still version 1.
- Analysis: the owner basis is quote-hash checked; the agent field mask refuses owner_only_field; impact re-readies through resolveImpacts; an empty acceptance is refused req_criteria_required.
- The cast: 10 cases under docs/cases (verified, with runs); 16 requirements in docs/analysis/harness-workflow.json — **all 16 still drafts**, so no requirement is proven and the plan screen shows 16 draft rows with 0 confirmed.
- The board holds 642 task rows (526 when the plan was written): no triage has run.

What is not there: the plan entity kind, the intake coordinator and the proof journal; scripts/parse-plan.mjs exists but scripts/plan-parse-proof.mjs does not; the consultation gate still decides on a declared flag; architectureDrift is report-only and measure-duplication does not exist.

Of the 69 PLAN.md items: 16 DONE, 43 PARTIAL, 9 NOT STARTED, 1 DROPPED. The 2026-12-11 audit counted 27 confirmed, 15 partial, 21 not started, 6 not found; this merge re-derived every row from the artifact it names and the counts moved because a closed task is not evidence. Five items the audit found closed without an artifact stay marked so: W1-T4, W3-T2, W7-T1, W7-T2, and CHANGE ORDER 1 section 4's claim that analysis_schema and analysis_debt had shipped.

## Current state

| area | state | artifact |
|---|---|---|
| Plugins and roster | 30+ plugin directories, roster in the profile patch | profile/cordis.patch.yml |
| Host adapter | shipped | plugins/host-kit 0.1.2 |
| Panel | build step, shell, plan screen | plugins/project-state-panel/build-client.mjs, src/, client.js 0.1.118 |
| Plan projection | items with criteria, case, run, tasks; schemaVersion 1 | plugins/project-state/lib/views.mjs |
| Requirement record | 16 requirements, all draft: true; 2 proven statuses, 14 unverified | docs/analysis/harness-workflow.json |
| Case library | 10 cases, 8 verified, runs under docs/cases/runs/ | docs/cases/ |
| Board | 642 rows; no triage | .dsh/taskboard.json |
| Baseline | one JSON report | reports/w0-baseline.json |

## Precedence and conflicts

The order is: **CHANGE ORDER 1 wins over ADDITION 5 where they conflict; ADDITION 5 over the addendum; the addendum over PLAN.md.** Where a later revision withdraws an item, the item is not built. Each conflict is named, not silently resolved.

| # | conflict | earlier statement | later revision | wins |
|---|---|---|---|---|
| 1 | Orchestrator write/edit | PLAN D18 removes write/edit (37 to 30) | CHANGE ORDER 1 section 2 keeps them, scoped; only analysis_upsert, case_record, map_edit, map_render, present leave | CHANGE ORDER 1 |
| 2 | W1-T2 mask shape | patch filter over fields | ADDITION 5 E-W2: the mask is the set of verbs an origin may call, designed with W5-T2 | E-W2 on design; W1-T2 stands as shipped until then |
| 3 | Baseline format | ADDITION 2 F0.2: scripts/conformance-baseline.json | CHANGE ORDER 1 section 4.1: extend the TEST_QUARANTINE pattern | CHANGE ORDER 1; F0.2 DROPPED |
| 4 | Machine rule copy | ADDITION 2 F4.2: build-conformance.mjs plus copies | CHANGE ORDER 1 section 4.2: parse section 7 on demand | CHANGE ORDER 1; F4.2 DROPPED |
| 5 | analysis_schema tool | ADDITION 2 E-W1 and its DoD: the tool exists | CHANGE ORDER 1 section 4.3: extend refusal payloads first | CHANGE ORDER 1; E-W1 PARTIAL |
| 6 | analysis_debt tool | ADDITION 2 E-W3: a tool | CHANGE ORDER 1 section 4.4: withdraw it, add a cheap read selector | CHANGE ORDER 1; E-W3 PARTIAL |
| 7 | W7-T4 named-check gate | a new gate | CHANGE ORDER 1 section 4.5: reduce to a no-op; req_criteria_required already refuses an empty acceptance | CHANGE ORDER 1; W7-T4 DROPPED |
| 8 | W8-T2 orphaned cases | linked cases orphaned and reported | CHANGE ORDER 1 section 4.6: withdraw "orphaned cases"; keep the evidence-bearing refusal | CHANGE ORDER 1; W8-T2 PARTIAL |
| 9 | C-2 reuse-first rule | ADDITION 2 F6.1/F6.2: a proof-guard rule | CHANGE ORDER 1 section 4.7: extend research-first with a repo-source mode | CHANGE ORDER 1; F6.2 becomes that extension |
| 10 | Plan-completion gate | ADDITION 2 F12.1 plus a new gate | CHANGE ORDER 1 section 4.8: use the existing goal/analysis_incomplete hook | CHANGE ORDER 1 |
| 11 | Definition of done | 24-item gate; ADDITION 2 DoD 17-24; ADDITION 5 DoD 25-29 | CHANGE ORDER 1 section 7: withdrawn as a gate, kept as a per-subject evidence checklist | CHANGE ORDER 1 for all three lists |
| 12 | Wave structure | 18 waves (PLAN W0-W12 plus E and F) | CHANGE ORDER 1 section 6: three waves and a release chore | CHANGE ORDER 1 |
| 13 | ADDITION 5 N1-N6 | proposals with "yes" recommendations | ADDITION 5 section 8 marks them **not approved** | not built; listed apart below |

## Remaining order

Blocks 0-3 are the order of 2026-12-14 (second merge). Each exists because the one before it makes the next possible: a red signal or a broken build is not a starting condition to work around, it is a defect to remove, and the plan cannot carry batches it has no field for.

**Block 0 — the running build can run this workflow at all. Nothing starts before it.** B-9 and B-10 are fixed in the tree and absent from the running build, so the authority chain (draft, then confirm, then record) is inert right now, and B-3 makes an install unsafe.

- **0.1 · Apply-guard · BACKEND.** `scripts/kit-update.mjs` refuses `--apply` while a server runs on that profile, naming the PID and the restart step. Oracle: refused against a live profile, accepted against a stopped one. This precedes any install.
- **0.2 · Install and deliberate restart · DEVOPS, from outside the session.** Ships B-9 and B-10. Oracle: one draft confirmed through the panel and one record written by a delegated architect, both quoted.
- **0.3 · Board triage · owner-approved (W0-T3).** Export first, then prune the 642 rows through board verbs and triage the non-terminal rows. Oracle: `task_list` matches the kept set; `.dsh/taskboard.json` is never hand-edited.
- **0.4 · The 24 deleted analysis records · owner (W0-T2).** Restore them, or record the decision not to. Oracle: a restore report or an owner quote.
- **0.5 · Un-poison the signals · BACKEND.** B-5 (`DSH_HOME` against `~/.dsh`) and B-6 (fixtures naming `REQ-103` and `TASK-226`). Oracle: both suites green on their own subject.
- **0.6 · B-7 · ARCHITECT, then owner.** 47 tools against a 45 budget, and `diagram` unregistered for the orchestrator: register it, remove it, or raise the budget with a reason — never a silent patch.

**Block 1 — the view is truthful, and no close without an artifact.**

- **1.1 · One plan derivation, three renderers · BACKEND.** B-8: `plan.md` and `plan.yaml` print "0 of 0" while `plan.json` counts sixteen. Oracle: all three agree on one model and two runs are byte-identical.
- **1.2 · Artifact existence at close · BACKEND.** Five items were closed with no artifact (W1-T4, W3-T2, W7-T1, W7-T2, CO1 section 4), because `resultArtifacts` is an unverified string array. Oracle: a close naming a missing path is refused by name.
- **1.3 · Confirm the sixteen · owner, through the panel.** Oracle: zero drafts, `provable: N/M` printed.
- **1.4 · Measure the batching baseline · GATHERER.** From the session corpus (`make session-analysis`): tool calls per completed requirement, and the share of the orchestrator's context spent on tool results rather than on work. Oracle: one number per metric, taken before any change.

**Block 2 — the contract amendments (M1-M4 below).** The owner's three confirmations are the input; nothing here is built before they are answered.

- **2.1 · M1 requirement purity.** A requirement that names an implementation choice is redirected to architecture instead of recorded; one probe each way.
- **2.2 · M2 plan authorship.** Plan items become architect-proposable and owner-confirmable; the field mask (`plugins/analysis/store.mjs`) and CT-PLAN are amended in the same change.
- **2.3 · M3 the SPEC carries the architecture.** Extend `scripts/parse-plan.mjs` to fill `architecture`, `data`, `contracts` and `invariants`; write the missing `scripts/plan-parse-proof.mjs` against `tests/fixtures/plan-autolabel.md` and `tests/fixtures/plan-kit.md` (W7-T2, W7-T6).
- **2.4 · Batches and procedures in the plan.** Each item declares its verification, its completion condition, its block triggers (when to stop and ask the architect, when to ask the owner) and its batch id. `blocked` plus `reason` and `ask_user_question` already exist; the plan supplies the trigger.
- **2.5 · G1 derived consultation.** The gate stops trusting the declared flag and derives escalation from the scope (G1, G1.1, G1.2).

**Block 3 — the batch path becomes cheaper than the single path.**

- **3.1 · Compact `task_update` · BACKEND.** Reuse the `compact()` the batch path already uses. Oracle: bytes before and after for the same edit (B-12).
- **3.2 · Close by reference (E-D4).** The orchestrator closes with the tester's run ids; no `case_run` in the root (E-W5).
- **3.3 · One session per declared batch.** One implementer seat, one tester batch, one reviewer batch. Oracle: the 1.4 metrics re-measured; tool calls per requirement and wall-clock both down.

**Block 4 — resume R2 and R3 as written.** Note B-11: the panel refuses any `schemaVersion` but 1, so projection v2 and the panel ship in one release row.

**R1 — unblock and measure (after Block 0).** The read-compatibility fix on the live close blocker (E-W1); owner basis and origin mask (W1-T1, W1-T2); baseline through the existing pattern (F0.1, F-D4); fixtures and the API probe (W0-T5, W0-T6); the record drafted and confirmed by the owner (W1-T4, W1-T6). Restore and triage are Block 0.3 and 0.4. Inline chores: the dead designmap entry (W2-T1), the declared dependency check (W2-T2), pack-list drift (W2-T4). Recount the live allow-list (ADD5 section 2).

**R2 — collapse and fence.** Host-kit and the seam table in section 7 (W5-*, F4.1); one refusal-prose owner (W2-T5); the registered-docs guard and docs scope (W6-T1, W6-T3); orchestrator unloading as amended (W6-T2); the design map read-only for agents (W6-T4); critic per requirement and architect at plan completion (W6-T5, W6-T6); the drift ratchet on the existing pattern (F6.6, A2); the derived consultation signal (G1, G1.1, G1.2); the write-tier rules (G3, G3.1, G3.2); the proof journal and its regression gate (G2.1, G2.2). Inline chores: approved test deletions (W3-*), English conversion of touched docs (W4-*).

**R3 — workflow surface.** Plan entities, parser, intake (W7-T1, W7-T2, W7-T5, W7-T6); projection v2 with the items spine (W7-T3); manual CRUD and delete aligned with section 4 (W8-*); panel build step, plan screen, intake mode, dialogs and tabs (W9-*); delta verbs, cheap reads, class preview, close-by-reference, resilient wait (E-W2, E-W3, E-W4, E-W5); module anchors and required output (G2.3, G2.4); outline PURPOSE and the inline-doc gate (W10-*). Inline chores: mechanical monolith extraction (W11-*).

**Release.** One DEVOPS chore plus the conformance verdict: bump, repack, reconcile, converge a second server, report (W12-T1, W12-T2, F12.1). Never restart the live :3080.

## Amendments — M1 to M4, three confirmations are the owner's

The model review of 2026-12-14 (carried here from PLAN-EXTRA.md) found the bottleneck is structural, not advisory: **batching is an architectural decision**, so the SPEC carries the batches and the ARCHITECT names them; the orchestrator executes them. Four amendments follow.

| # | now | amended | effect | state |
|---|---|---|---|---|
| M1 | a requirement carries `capability`, which refuses file, command and tool names | a requirement states product behaviour only; a technology choice is architecture | a requirement that names an implementation choice is redirected to the architect instead of recorded | owner direction, Block 2.1 |
| M2 | plan items are owner-authored (D3, CT-PLAN) | the ARCHITECT authors the architecture and the plan; the owner approves | plan items become architect-proposable and owner-confirmable; D3 and the field mask are amended | **owner confirmation 1 pending** |
| M3 | the parser emits requirements, the plan and cases | the SPEC also carries the architecture | the parser fills `architecture`, `data`, `contracts`, `invariants` | owner direction, Block 2.3 |
| M4 | the TESTER authors cases from the requirements | the oracle is declared in the SPEC before implementation, the TESTER implements the driver | an oracle cannot be copied from code that does not exist yet; the `review` pile-up disappears | **owner confirmation 3 pending**, Block 2.4 |

**Three confirmations, recommendation yes to each:** (1) M2 — plan authorship moves to the ARCHITECT and the owner approves; (2) the batches are declared in the SPEC by the ARCHITECT; (3) M4 — the oracle is declared before implementation. They change contracts already settled, so they are the owner's to give.

**The adaptability loop exists except its trigger.** An implementer reports a blocker; the orchestrator delegates ONE ARCHITECT with the evidence; `analysis_impact` reopens the record; the architect amends architecture and plan; the delta arrives through intake; the owner confirms; `resolveImpacts` re-readies; work resumes. What was missing is the plan declaring *when* to enter that loop — that is Block 2.4's block triggers.

## Prompt layer — PLAN-EXTRA carried

The prompt layer was PLAN-EXTRA's subject. P1.1 re-measured its claims on 2026-12-14 before any edit; where the plan and the tree disagreed, the tree won.

| id | claim in the plan | what the tree held | consequence |
|---|---|---|---|
| D1 | `preset-critic` is missing and the per-requirement critic run is impossible | `PRESET_IDS` has ten entries; `critic` resolves to `tester` (`plugins/orchestrator/orchestrator.mjs:226`, R-SEAT's owner quote) | **O4 is withdrawn.** No critic preset is added: the critic is the tester seat attacking. The playbooks gate, which demanded a `critic` persona row, was the defect — see P2.9 |
| D2 | two runs per requirement against one case for many requirements | both sentences were live, in the persona and the case section | fixed in the persona: a measured case plus one critic run, batches, never per requirement (P2.1) |
| D3 | tool budget 45 against 51 | one live row only: `profile/cordis.patch.yml:402-417`, `tools: 51`, `recommended: 42`; `45` survives in a stale dump `.dsh/dump-web-playbooks.yml:1495` | one number, one row; B-7's 47 numbers nothing current |
| D4 | B-10's fix contradicts the persona's one-writer clause | the fix lets a delegated architect write; the persona said the root writes | **O2 adopted**: the architect writes the record as a draft, the owner confirms, nothing self-approves (P2.4) |
| D5 | ponytail carries an undeclared local `Review mode` | the local section exists in `plugins/skills/skills/ponytail.md` and is declared nowhere | **O3 stays open**: declare it in `NOTICE` and `rules/DEPLOYMENT.md` |
| D6 | stale line anchors throughout the plan | re-derived 2026-12-14: `ROOT_POLICY` `:588`, registered `:2368`, `freezePerTurn` `:459`, 2476 lines | no edit by a remembered line number |
| D7 | `research-first`'s prompt section will lie after F6.2 | today the text and the rule agree (`research-first.mjs:151-159` against the `deny` default) | P2.7 changes both in one commit |
| D8 | the documentation block is hand-copied into 11 personas | it is in **10** personas; the orchestrator omits it on purpose (`profile/cordis.patch.yml:1346-1350`) | the generator and the byte-equality gate, if built, cover ten rows (P2.3) |
| D9 | `standard` composition unmeasured | a harness built-in with no recorded session | excluded from every allow-list arithmetic |
| O1 | Ponytail: `ultra` for the orchestrator and the architect, the ladder for implementers | the six-rung ladder already rides `ROOT_POLICY` for the orchestrator only; the skill is the long form | implementer placement waits for the architect's 220 B (P2.8) |
| N1-N6 | six proposals of ADDITION 5 | not approved | listed apart, not work |
| §6.2 | the persona prefix fits 4800 B | `architect` is 4580 B (220 B spare), `tester` 4366 B, `orchestrator` 2896 B | every added paragraph is paid from 220 B in the architect row; a shared-block change needs a trim first |

| item | status | evidence / reason |
|---|---|---|
| P1.1 | Verify before touching anything | DONE | read-only GATHERER report 2026-12-14: no `preset-critic`; `check-prompt-playbooks` exit 1 (three claims); live budget row `:402-417`; `ROOT_POLICY` at `plugins/orchestrator/orchestrator.mjs:588`, registered `:2368`, `freezePerTurn` `:459`, 2476 lines |
| P1.2 | Adopt the prompt floor | PARTIAL | `PRESET-PROMPTS.md` is registered in `docs/INDEX.md` as the measured prompt floor; the probe itself (`node notes/prompts/probe.mjs`) has not been re-run after the edit, so the table is still the 2026-12-14 pre-edit measurement |
| P2.1 | Orchestrator persona: case plus critic, batches, product versus architecture, map opening | DONE in the source | `profile/cordis.patch.yml` preset-orchestrator; not in force until Block 0.2 restarts the build |
| P2.2 | Backend persona and allow row: the implementer authors no acceptance case | DONE in the source | persona sentence, `families.backend.allow`, `DEFAULT_ROLE_TOOLS`, the test-cases README row |
| P2.3 | One owner for the shared documentation block | NOT STARTED | needs §7 of `docs/ARCHITECTURE.md` as the owner text, a generator, and a trim of the architect prefix for the added bytes |
| P2.4 | Architect persona: record as a draft, execution plan | PARTIAL | the record clause and one plan sentence are in; the full plan-authoring paragraph waits for M2 and the SPEC fields (Block 2.2 and 2.3) |
| P2.5 | Tester persona: the four things before the implementation, oracle integrity | DONE in the source | addition, not replacement: the definitions stay until the SPEC declares them (M4) |
| P2.6 | Reviewer persona: four bounded subjects | DONE in the source | the reviewer judges the diff, moves to the reviewer row |
| P2.7 | `research-first` text and the repo-source mode (F6.2) | NOT STARTED | the section text and the rule are one commit; the repo-source mode is a design question (which reads count as research), not a text edit |
| P2.8 | Ponytail placement: `ultra` for the orchestrator and the architect, the ladder for implementers | PARTIAL | the ladder's rungs 1-4 and the deletion rule now ride `CHILD_POLICY` (paid once per child step, not from the architect's 220 B), and `ultra`'s "question the request" line is in `ROOT_POLICY`; the architect's own copy waits for its byte budget |
| P2.9 | Make the playbooks gate name a role alias as a role, not a missing preset | DONE in the source | `scripts/check-prompt-playbooks.mjs` resolves every `DEFAULT_ROLE_TOOLS` key through `presetForRole` and no longer lists `critic` as a preset |
| P2.10 | The retired "three files" rule survives in `ROOT_POLICY` where no gate reads it | DONE in the source | the paragraph is replaced by the registry rule; `scripts/check-prompt-budget.mjs` now reads `ROOT_POLICY` and `CHILD_POLICY` too |
| P3.1 | SPEC schema: steps, verification, completion, block triggers, batch ids | NOT STARTED | Block 2.4 |
| P3.2 | The brief compiler attaches the declared batch and the scope's rules (F6.3/A5) | NOT STARTED | follows P3.1 |

**Measured after the batch, 2026-12-14** — every line is a command the tester ran, with its exit code:

| command | result |
|---|---|
| `node scripts/check-prompt-playbooks.mjs` | exit 0; eleven personas, plus "8 presets with case tools have a persona row". **Exit 1 before** (`no persona row for critic`), the red that made `make verify` fail |
| `node scripts/check-prompt-budget.mjs` | exit 0; `max 4755 B, budget 4800 B, 11 prefixes` — the architect row is 4755 B, 45 B under the ceiling; no retired-rule finding, in the profile or in the policy blocks |
| `node scripts/check-role-table.mjs` | exit 0 after the backend surface change |
| `node scripts/audit-preset-composition.mjs --surface-lint` | exit 0; `surface lint: ok — 11 presets`. **Exit 2 before** (`no allow row for critic`): the audit kept its own stale copy of the roster |
| `node --test plugins/test-cases/test/policy-docs.test.mjs plugins/orchestrator/test/role-spellings.test.mjs` | exit 0, 8/8. The policy test was **amended deliberately**: it asserted the old rule that the implementer owns its case |
| `node scripts/check-portability.mjs` | exit 0, 25/25 after repacking `orchestrator` 0.1.128 and `test-cases` 0.1.74 |
| `make verify` | **still red, four findings outside this batch**: `check-boundaries` I-ONE-WRITER on `scripts/owner-basis.mjs`, `schema-lint` RED on `analysis/analysis_upsert` (1746 B), `context-budget` 0/11 presets within budget (orchestrator 55 tools against 42; architect schema 33411 B against 20000), `check-documentation` on the unregistered `PRESET-PROMPTS.md` (fixed by the docs row) |

The four reds are not this batch's: none of them names a file it touched, and each is a decision (B-7 names two of them). They are Block 0.6 and Block 1 material, not a tail of P2.

## Architect decisions of 2026-12-14

- **B-7 (Block 0.6).** Keep `tools: 51` and `schemaBytes: 20000` as the acceptance for the architect; `recommended: 42` stays a recommendation. Cut four tools from the orchestrator's request header and shrink the architect's schemas by 13 411 B. Raising the budgets to the measurements is rejected: it freezes the growth without showing its benefit. `diagram` absent from the orchestrator is the expected result of the registration check, not a defect. The separate check that counts 45 lines in the list does not measure the request header and must read a fresh header against the profile budgets instead (`scripts/context-bounds-proof.mjs:319-330`, `scripts/context-budget.mjs:313-338`).
- **R-CLOSE AC-1.** The same tester (the one acceptance seat, R-SEAT) records per requirement what was checked and where a reproducible failure is or what stayed untested. The verdict names the analysis record, the requirement, the task, the case and the run; role and session are stamped by the harness. One case may cover several requirements, but a neighbour's verdict does not count; a verdict does not replace the measurement, and an objection on a live criterion returns the requirement to work. It is an operation on the existing observation record (`case_verify` next to its exact run), and the analysis record checks the verdict on both confirming paths — task close and direct confirmation — so the direct path cannot bypass it (`plugins/analysis/store.mjs:3758-3788`, `:3841-3875`).
- **R-CLOSE AC-2.** The ARCHITECT checks the whole plan and the document registry once and stores the findings in the analysis record with the fingerprint of the plan and registry version checked. Completion re-checks staleness through the core calculation (not the stored projection), shows path, reason and fix on refusal, and passes when the registry is current, the check names the current version and the other conditions hold (`plugins/project-state/lib/docs-registry.mjs:89-124`, `plugins/analysis/store.mjs:2740-2746`). The owner decides on the architect's findings.
- **Record work outstanding:** `ARCH-CLOSE-1` in `docs/analysis/harness-workflow.json:869-878` and the old B-7 numbers in this file's current state need the docs role's update; the confirmation contract and the registry rule in `docs/ARCHITECTURE.md:45` and `:110` are the docs role's.

**Blocker recorded 2026-12-14:** the analysis record is `draft` and not ready, because requirement `R-WAIT` was added through intake without a capability and acceptance criteria and carries an unresolved impact (`impact-mxn1p7t7-229sg`). Only the owner writes those fields (the agent gets `owner_only_field`). Until the owner adds one capability sentence and at least one criterion to `R-WAIT` in the panel (or removes the requirement), every L1/L2 delegation is refused `analysis_required` / `analysis_stale`; single-file L0 work still passes.

## Reviewer order, 2026-12-14 — Blocks A–E

The reviewer's answer to the defects found on 2026-12-14. It supersedes the block order for the deadlock, the four red checks and the remaining traps; the state plugin is NOT switched off (the board mirrors before it answers, CT-RESTORE lives there, and mount cycles are what broke sessions — B-3, B-11).

**Block A — make evidence valid again (first).**
- **A1 · Baseline commit on a branch.** `git switch -c harness-workflow-baseline`, commit the working tree. Defect 2.2 (HEAD is not the previous version) makes every prompt-layer red/green comparison unreliable until this lands; nothing is lost, nothing is published.
- **A2 · Install and restart from outside · DEVOPS.** Use the apply-guard from Block 0.1. Ships B-9, B-10 and 1.1–1.10. Until it runs, `:3080` keeps the old prompt and `orchestrator 0.1.129` / `test-cases 0.1.74` are not installed.

**Block B — break the deadlock cycle (F1–F4).** The cycle: intake draft without capability/criteria → `owner_only_field` → `pending_impact` → record `draft` → every L1/L2 refused → rows stick in `review` on `authority_approval_required` → board 10/10 → no new work.
- **B1 · F1 — intake produces a complete draft and does not reopen the record.** Capability and acceptance come from the SPEC parse; if absent the intake is refused instead of writing half a requirement; the trace row is created with it; appending a requirement with `contractImpact: 'none'` must not push a `pending_impact`. Oracle: one intake → record stays `ready`, trace row exists, `delegate_task` accepts.
- **B2 · F2 — a mechanical resolve action, zero new tools.** `analysis_intake` gains `resolve`: `{action:'resolve', initiative, expectedRev, resolveImpacts:'all'}`, allowed for the orchestrator, authoring no field; when the last impact resolves with `readiness.ok`, status returns to `ready` without an explicit `status` patch. Oracle: the orchestrator re-readies its own record; a patch with any authored field is still `owner_only_field`.
- **B3 · F3 — measurement is not admission (highest value).** `task_close` accepts the run, writes the evidence and closes the row; the requirement's move to `proven` still needs the owner basis. `authority_approval_required` belongs on the `proven` transition, not on the close gate. Oracle: a traced task on a proposal-basis requirement closes with its run; the requirement stays `unverified` and says why.
- **B4 · F4 — WIP counts actionable work.** Rows blocked on an owner decision do not count against `BOARD_WIP_LIMIT`; print both counts ("10 unclosed, 4 actionable, 6 waiting on the owner"). Oracle: six owner-blocked rows no longer refuse a BACKEND delegation.
- **B5 · `analysis_check` for architect, tester, reviewer** — a read; they should return an exit code, not "checked on save".

**Block C — the four red checks.**
- **C1 · `scripts/owner-basis.mjs`.** Verify the panel intake works after A2, then delete the script; if it must stay it moves to `plugins/analysis/bin/`, never an exception in `check-boundaries`.
- **C2 · tool count.** 55 registered against `tools: 51` means four tools are registered that the allow row does not grant: enumerate, diff, remove the ungranted four; do not raise the budget.
- **C3 · schemas.** Shrink the `analysis_upsert` description and property prose first — it feeds both `schema-lint` (1746 B) and the architect's `schemaBytes` (33411 against 20000).
- **C4 · `scripts/context-bounds-proof.mjs:319-330`** counts 45 rows; measure the fresh request header instead. Same commit as C2/C3.

**Block D — the persona budget, by cutting the shared block.** Compress the shared documentation block from ~700 B to ~200 B (keep the binding sentence and a pointer to GUIDE); that frees ~500 B in each of the ten presets, pays for P2.3 and P2.4, and the block is then generated from one owner. Do not raise 4800; do not cut role-specific rules.

**Block E — the remaining traps.**
- **E1 · ops class (3.6, E-D5).** A manifest version bump is not a contract change; repack and restore stop demanding an Analysis Record.
- **E2 · wrong-product compares trees, not HEADs (3.7).** Compare `surfaceHashOf` of the two trees; removes the forced commit in the clone (`aa5d028`, `48d2f8a`).
- **E3 · `README.md:80` (2.3).** Docs role corrects the intake-subset claim; `policy-docs` extends to it.
- **E4 · `task_wait` evidence (1.2).** `child-wait.mjs` reads `task.resultEvidence`; the board writes `task.result.evidence`. Fix the field path; the metric `named_wait_evidence_count` must become non-zero.

**Not to do:** raise any budget; add a `check-boundaries` exception for a script a working panel makes redundant; disable the case gate or the ledger; run another red/green comparison against HEAD before A1 lands. The implementation window (§2 of the review) is unnecessary if B1–B4 land; if they slip, it is the four refusals as named, owner-approved, expiring warnings with debt — never a plugin switch.

## Items — PLAN.md (69)

| id | item | status | evidence / reason |
|---|---|---|---|
| W0-T1 | Re-measure | DONE | reports/w0-baseline.json |
| W0-T2 | Restore state and docs/analysis (D16) | PARTIAL | docs/analysis holds one record; 24 tracked analysis records are deleted in the working tree and no restore report exists |
| W0-T3 | Board triage (D17) | PARTIAL | .dsh/taskboard.json holds 642 rows; no prune or triage report |
| W0-T4 | Measurement script | NOT STARTED | scripts/measure-duplication.mjs absent |
| W0-T5 | Fixtures and API probe (D20) | DONE | tests/fixtures/plan-autolabel.md, tests/fixtures/plan-kit.md |
| W0-T6 | Bootstrap record | DONE | docs/analysis/harness-workflow.json, 16 requirements |
| W1-T1 | Owner basis (R-AUTH) | DONE | plugins/analysis/store.mjs (quoteHash, authorityOf), tests/w1/authority-basis.mjs |
| W1-T2 | Field mask (R-WRITE) | DONE | owner_only_field in plugins/analysis; tests/w1/write-mask.mjs |
| W1-T3 | Readiness mechanics (S4) | DONE | resolveImpacts in plugins/analysis/store.mjs |
| W1-T4 | Re-base and confirm | PARTIAL | 16/16 requirements still draft: true; closed by a task without an artifact |
| W1-T5 | Standing case | DONE | docs/cases/agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b.json with runs/ |
| W1-T6 | DOCS row (CT-AUTHORITY, CT-WRITE) | PARTIAL | contracts are in docs/ARCHITECTURE.md; no DOCS-row artifact |
| W2-T0 | Standing case | DONE | docs/cases/design-map-five-tools-…, docs/cases/a-long-brief-drops-the-tail-… |
| W2-T1 | Dead designmap entry | NOT STARTED | plugins/designmap/index.js still exists |
| W2-T2 | Declared dependency | DONE | plugins/orchestrator/orchestrator.mjs references delegation-brief in 27 places |
| W2-T3 | Bundle freshness gate | DONE | scripts/check-portability.mjs rebuilds dist/index.mjs and client.js |
| W2-T4 | Pack-list drift | NOT STARTED | no measurement artifact |
| W2-T5 | Refusal prose (R-PROSE) | PARTIAL | no single exported refusal map in plugins/test-cases |
| W2-T6 | Case-library weight | NOT STARTED | no records-vs-runs report |
| W2-T7 | DOCS row (CT-PACK, CT-PROSE) | PARTIAL | no artifact |
| W3-T1 | Classify | PARTIAL | two panel tests deleted (board-layout.test.mjs, panel-filters.test.mjs); no section 4 table |
| W3-T2 | Delete and re-point | PARTIAL | deletions landed; no table naming a live check per row; closed by a task without an artifact |
| W3-T3 | One fake host | PARTIAL | no shared fake-host fixture found |
| W3-T4 | DOCS row | PARTIAL | no artifact |
| W4-T1 | Convert repo text | PARTIAL | Cyrillic in docs/ARCHITECTURE.md, docs/GUIDE.md, docs/INDEX.md, AGENTS.md, rules/DEPLOYMENT.md |
| W4-T2 | Glossary aliases | PARTIAL | scripts/emit-language-rules.mjs exists; no alias proof |
| W4-T3 | Registry refresh | PARTIAL | no artifact |
| W5-T0 | Standing case | DONE | docs/cases/one-host-adapter-defines-the-four-decisions-and-twelve-plugi.json |
| W5-T1 | Create @cc/dsh-host-kit | DONE | plugins/host-kit 0.1.2 |
| W5-T2 | Migrate plain-gate plugins | PARTIAL | host-kit exists; no roster diff |
| W5-T3 | Migrate service consumers | PARTIAL | no artifact |
| W5-T4 | Migrate designmap | PARTIAL | no artifact |
| W5-T5 | One owner (variant caps) | NOT STARTED | scripts/measure-duplication.mjs absent |
| W5-T6 | DOCS row | PARTIAL | no artifact |
| W6-T1 | Documentation guard (R-DOC, S6) | PARTIAL | plugins/proof-guard enforces registered paths; no roles.docs.allow row |
| W6-T2 | Orchestrator unloading (D18) | PARTIAL | profile/cordis.patch.yml still lists analysis_upsert (:597) and case_record (:626) in role rows |
| W6-T3 | Allow-list reconciliation | PARTIAL | case_record still appears in a role list |
| W6-T4 | Design map read-only (D8) | DONE | profile/cordis.patch.yml: allow rows grant no map_edit/map_render |
| W6-T5 | Critic/architect split | PARTIAL | no artifact |
| W6-T6 | Notes convention | NOT STARTED | notes/ux-handover.md lacks the untrusted-note header |
| W6-T7 | DOCS row | PARTIAL | no artifact |
| W7-T1 | Plan entities | NOT STARTED | plugins/project-state/lib/core.mjs:73 DIRS has no plan kind; closed by a task without an artifact |
| W7-T2 | Parser | PARTIAL | scripts/parse-plan.mjs exists; scripts/plan-parse-proof.mjs absent; closed by a task without an artifact |
| W7-T3 | Plan projection v2 | PARTIAL | items and evidence.criteria in plugins/project-state/lib/views.mjs; schemaVersion still 1 |
| W7-T4 | Named-check gate | DROPPED | CHANGE ORDER 1 section 4.5; req_criteria_required already refuses an empty acceptance |
| W7-T5 | Intake coordinator | NOT STARTED | no artifact |
| W7-T6 | Record skeleton proposal | NOT STARTED | no artifact |
| W7-T7 | DOCS row | PARTIAL | no artifact |
| W8-T1 | Owner CRUD | PARTIAL | panel PANEL_OPS verbs exist; the full edit surface is not verified |
| W8-T2 | Hard delete (R-CONTROL) | PARTIAL | removeInitiative exists in plugins/analysis/store.mjs; deleteRequirement absent; orphaned cases withdrawn |
| W8-T3 | Owner case override | PARTIAL | no artifact |
| W8-T4 | DOCS row | PARTIAL | no artifact |
| W9-T1 | Build step and module split | DONE | plugins/project-state-panel/build-client.mjs, src/, client.js 0.1.118 |
| W9-T2 | Plan screen | DONE | plugins/project-state-panel/src/plan.mjs; client.js rebuilt; panel suite 66/66 on 2026-12-11 |
| W9-T3 | Intake mode | PARTIAL | intake sheet in src/page.mjs; the four-write-points test is not amended |
| W9-T4 | CRUD/delete dialogs | PARTIAL | no artifact |
| W9-T5 | Docs/map tabs | PARTIAL | src/docs.mjs exists; map tab read-only for agents |
| W9-T6 | DOCS row | PARTIAL | no artifact |
| W10-T1 | Outline attaches the block | DONE | plugins/outline/outline.mjs PURPOSE_SECTIONS (:441) |
| W10-T2 | Inline-doc gate | PARTIAL | scripts/check-inline-docs.mjs exists; no Makefile target, no ratchet |
| W10-T3 | Apply the standard | PARTIAL | no artifact |
| W10-T4 | DOCS row (CT-INLINE) | PARTIAL | no artifact |
| W11-T0 | Standing case | PARTIAL | no standing case for delegation plus board batch found |
| W11-T1 | orchestrator.mjs extraction | PARTIAL | plugins/orchestrator/lib holds child-wait.mjs only; 2476 lines |
| W11-T2 | taskboard.mjs extraction | PARTIAL | plugins/taskboard/lib holds store.mjs, journal.mjs |
| W11-T3 | test-cases.mjs extraction | PARTIAL | plugins/test-cases/lib holds five modules |
| W11-T4 | DOCS row | PARTIAL | no artifact |
| W12-T1 | Release chore | PARTIAL | panel 0.1.118, host-kit 0.1.2; no repack or converge report |
| W12-T2 | DOCS row | PARTIAL | no artifact |

## Items — the addendum (13)

| id | item | status | evidence / reason |
|---|---|---|---|
| E-D1 | Facade over the existing stores | DECIDED | implemented by E-W1..E-W5 |
| E-D2 | Server computes specHash, class, provability, debt | PARTIAL | analysis_meta exists; specHash is not removed from client inputs |
| E-D3 | Merge-by-id writes | NOT STARTED | no per-field delta verb |
| E-D4 | Close by reference to TESTER runs | NOT STARTED | task_close does not accept resultRuns |
| E-D5 | An ops class | NOT STARTED | no ops class in the class rule |
| E-D6 | One id space: resolver first | PARTIAL | the panel resolves ids; no resolver service |
| E-D7 | human only on owner writes | PARTIAL | the mask exists; the rule is not total |
| E-D8 | Readers tolerate unknown keys | OPEN | the tolerant reader is not proven |
| E-W1 | Schema-first validation and read compatibility (R-SCHEMA) | PARTIAL | analysis_schema deferred by CHANGE ORDER 1 section 4.3; refusals carry code and path |
| E-W2 | Intent-based deltas (R-DELTA) | NOT STARTED | designed with W5-T2 |
| E-W3 | Server-computed facts and cheap reads (R-COMPUTE) | PARTIAL | analysis_meta exists; analysis_debt withdrawn by section 4.4 |
| E-W4 | Class and gate arithmetic (R-CLASS) | PARTIAL | computeChangeClass exists; classPreview and the ops class absent |
| E-W5 | Close by reference, waiting, feeds, one id (R-FLOW) | PARTIAL | task_wait absent (audit 2026-12-11); close-by-reference absent |

## Items — ADDITION 2 (23)

| id | item | status | evidence / reason |
|---|---|---|---|
| A1 | Carrier is section 7 of docs/ARCHITECTURE.md | DECIDED | section 7 exists at docs/ARCHITECTURE.md:112; no machine form |
| A2 | Drift becomes a blocking ratchet | NOT STARTED | scripts/check-boundaries.mjs:329 architectureDrift is report-only |
| A3 | Extend reviewer, no new preset | PARTIAL | reviewer preset exists; charter not written |
| A4 | Remove write/edit from architect | PARTIAL | profile/cordis.patch.yml:418-425 records architect as edit-less; persona unverified |
| A5 | Brief compiler is deterministic code | NOT STARTED | no conformanceFor in the brief assembly |
| A6 | Enforcement tiers warn-first | NOT STARTED | no per-call conformance rules |
| F-D1 | Per-call rules at tools/pre-execute | NOT STARTED | plugins/proof-guard has no conformance rule |
| F-D2 | Section 7 byte budget 2,500 B | NOT STARTED | docs/ARCHITECTURE.md is 24,427 B; section 7 is not measured |
| F-D3 | Brief excerpt 1,200 B, dropped before the contract | NOT STARTED | no excerpt in the brief |
| F-D4 | Deliberate clone is a registered exception | PARTIAL | scripts/run-fingerprint-copies.mjs exists; no exception record |
| F-D5 | Exception carries owner, reason, expiry | PARTIAL | TEST_QUARANTINE names file, reason, task; no expiresAt |
| F-D6 | Extend existing rows where the work is the same | DECIDED | applied in the R1/R2/R3 order |
| F0.1 | Measure and inventory the conformance floor | PARTIAL | reports/w0-baseline.json; measure-duplication absent |
| F0.2 | Freeze the floor in a baseline file | DROPPED | CHANGE ORDER 1 section 4.1; extend the TEST_QUARANTINE pattern |
| F4.1 | Section 7 rule table | PARTIAL | section 7 exists in Russian; table, budget and English form not done |
| F4.2 | Generator and copies | DROPPED | CHANGE ORDER 1 section 4.2 |
| F6.1 | Per-call conformance rules | NOT STARTED | no C-3/C-4 rule at the write |
| F6.2 | Reuse-first | NOT STARTED | research-first not extended with the repo-source mode |
| F6.3 | Brief compiler | NOT STARTED | no excerpt |
| F6.4 | Reviewer charter | PARTIAL | reviewer preset exists; charter not written |
| F6.5 | Architect write removal | PARTIAL | architect is edit-less in the profile; persona unverified |
| F6.6 | Drift becomes a ratchet finding | NOT STARTED | report-only drift |
| F12.1 | Conformance verdict | NOT STARTED | no final metric table |

Contracts and requirements of ADDITION 2:

| id | contract | status | evidence / reason |
|---|---|---|---|
| ARCH-SEAM-1 / CT-SEAM | One owner per decision | OPEN | no variant cap enforced |
| ARCH-STYLE-1 / CT-STYLE | One rule carrier | PARTIAL | section 7 exists; no machine form |
| ARCH-RATCHET-1 / CT-RATCHET | Drift is a finding on increase | NOT STARTED | report-only drift |
| ARCH-BRIEF-1 / CT-BRIEF-CONF | Rules arrive by scope | NOT STARTED | no brief excerpt |
| ARCH-REUSE-1 / CT-REUSE | Look before you write | NOT STARTED | research-first not extended |
| ARCH-REVIEW-2 / CT-REVIEW | Judgement is bounded | PARTIAL | reviewer preset exists; charter not written |
| R-SEAM | A maintainer can find the one place a decision is made | OPEN | no cap enforced |
| R-STYLE | One rule set for people and machines | OPEN | section 7 only |
| R-RATCHET | Drift is visible before it compounds | OPEN | report-only |
| R-BRIEF | A worker receives the rules for its scope | OPEN | no excerpt |
| R-REUSE | A new file names the mechanisms checked | OPEN | not extended |
| R-REVIEW | A judgement has a bounded subject | OPEN | charter not written |

Rule table (Appendix F-A), carried for the section 7 work:

| id | rule | owner / check | mode | status |
|---|---|---|---|---|
| S-1 | Seat resolution has one implementation | host-kit presetOf / variants | deny | host-kit shipped; cap not enforced |
| S-2 | Per-agent tool gating has one implementation | host-kit installPresetGate / variants | deny | same |
| S-3 | Workspace resolution has one implementation | host-kit workingDir / variants | deny | same |
| S-4 | Surface allowance has one implementation | host-kit surfaceAllows / variants | deny | same |
| S-5 | One refusal sentence has one owner | case library REASONS / CT-PROSE | deny | NOT STARTED (W2-T5) |
| S-6 | The brief's required-output map has one owner | delegation-brief required-output | deny | DONE (plugins/delegation-brief/lib/required-output.mjs) |
| S-7 | Activation spec shape lives at the seam | harness-seam.mjs / I-SEAM-ONLY | deny | DONE (plugins/orchestrator/harness-seam.mjs) |
| S-8 | Run fingerprint is a deliberate byte-equal clone | make verify equality | deny | PARTIAL (scripts/run-fingerprint-copies.mjs) |
| C-1 | Every exported class/function carries the four-field block | check-inline-docs | ratchet | PARTIAL (script exists, no ratchet) |
| C-2 | A new file names the mechanisms checked | reuse-first at pre-execute | deny | DROPPED as a new rule; extends research-first (CHANGE ORDER 1 section 4.7) |
| C-3 | A new runtime dependency needs an ARCH- decision | pre-execute on the manifest | deny | NOT STARTED |
| C-4 | A module that only forwards is a finding | wrapper scan | warn | NOT STARTED |
| C-5 | Net LOC per wave is reported, never refused | measurement | report | NOT STARTED |
| B-1 | No component path without an owner row | architectureDrift | ratchet | PARTIAL (report-only) |
| B-2 | No function over its frozen length budget | measurement | ratchet | NOT STARTED |

Appendix F-B (generated artifact) is DROPPED with F4.2; Appendix F-C (brief excerpt) is not built and follows F6.3.

## Items — the change order (sections 1-9)

| id | item | status | effect |
|---|---|---|---|
| CO1 section 1 | Why this order exists | APPLIED | the plan is reduced to this file |
| CO1 section 2 | The one reversal: D18 amended, write/edit kept | APPLIED | profile/cordis.patch.yml keeps write and edit in the root row |
| CO1 section 3 | Corrections to stated facts | APPLIED | the 14 corrections are carried as facts below |
| CO1 section 4 | Reuse before build | APPLIED | the nine withdrawals are carried into the item statuses |
| CO1 section 5 | Claims of mine to verify | APPLIED | six claims, each confirmed or left open below |
| CO1 section 6 | Reduced structure: R1, R2, R3, release | APPLIED | the remaining order above |
| CO1 section 7 | The composite verdict is withdrawn | APPLIED | the definition of done is a checklist, not a gate |
| CO1 section 8 | Verification protocol | APPLIED | the rule below |
| CO1 section 9 | Net effect | APPLIED | three waves and a release chore replace eighteen waves |

The 14 corrections of section 3:

| id | claim | status | evidence |
|---|---|---|---|
| CO1 section 3.1 | human required on every edit | OPEN | not re-verified in this merge |
| CO1 section 3.2 | findings arrive one field at a time | OPEN | not re-verified in this merge |
| CO1 section 3.3 | debt is unreadable without a refusal | CONFIRMED | state/views/plan.json carries counts.inDebt and nearestDeferral |
| CO1 section 3.4 | item 8 needs a new named-check gate | CONFIRMED | req_criteria_required exists in plugins/analysis/mirror.mjs |
| CO1 section 3.5 | requirements carry criteria | CONFIRMED | the record carries acceptance[]; the REQ mirror carries criteria |
| CO1 section 3.6 | hard delete is new work | CONFIRMED | removeInitiative exists in plugins/analysis/store.mjs |
| CO1 section 3.7 | plan yaml lives in state/views | CONFIRMED | state/plan.yaml lives at the state root |
| CO1 section 3.8 | the panel needs its grouping rule removed | CONFIRMED | no PLAN_GROUPS in the panel source |
| CO1 section 3.9 | a style detector must be built | CONFIRMED | scripts/design-audit.mjs exists |
| CO1 section 3.10 | the fingerprint clone only has an equality check | CONFIRMED | scripts/run-fingerprint-copies.mjs has --write |
| CO1 section 3.11 | exceptions with owner must be invented | CONFIRMED | TEST_QUARANTINE in plugins/project-state/lib/views.mjs |
| CO1 section 3.12 | research-first needs a repo variant | CONFIRMED | research-first exempts reports, docs, .dsh and never blocks edits |
| CO1 section 3.13 | the plan document is the largest addition | CONFIRMED | five documents, 975 lines before this merge |
| CO1 section 3.14 | the wave structure is 18 waves | CONFIRMED | W0-W12 plus E and F |

The nine withdrawals of section 4:

| id | proposed | status | effect in this plan |
|---|---|---|---|
| CO1 section 4.1 | conformance-baseline.json plus ratchet logic | APPLIED | F0.2 DROPPED; extend the TEST_QUARANTINE pattern |
| CO1 section 4.2 | build-conformance.mjs and rules copies | APPLIED | F4.2 DROPPED; parse section 7 on demand |
| CO1 section 4.3 | analysis_schema tool | APPLIED | E-W1 PARTIAL: extend refusal payloads first |
| CO1 section 4.4 | analysis_debt tool | APPLIED | E-W3 PARTIAL: cheap read selector instead |
| CO1 section 4.5 | W7-T4 named-check gate | APPLIED | W7-T4 DROPPED |
| CO1 section 4.6 | W8-T2 hard-delete semantics | APPLIED | W8-T2 PARTIAL; orphaned cases withdrawn |
| CO1 section 4.7 | C-2 reuse-first as a proof-guard rule | APPLIED | F6.2 becomes extending research-first |
| CO1 section 4.8 | a new plan-completion gate | APPLIED | use the existing goal/analysis hook |
| CO1 section 4.9 | new baseline and artifact formats | APPLIED | zero new formats; the plan keeps none |

The six claims of section 5:

| id | claim | status | evidence |
|---|---|---|---|
| CO1 section 5.1 | baselineThreshold helper | CONFIRMED | plugins/test-cases/lib/checks.mjs |
| CO1 section 5.2 | delegation step threshold over 42 sessions | OPEN | no measured artifact in the tree |
| CO1 section 5.3 | legacy_fingerprint compatibility warning | CONFIRMED | plugins/analysis/store.mjs |
| CO1 section 5.4 | exec.actor as the human/agent discriminator | OPEN | not re-verified; origin is the visible signal |
| CO1 section 5.5 | invariant_unproven gate | CONFIRMED | plugins/analysis/store.mjs and plugins/orchestrator/orchestrator.mjs |
| CO1 section 5.6 | fan-out contradiction | OPEN | mechanism limit vs policy limit; no second passage found |

## Items — ADDITION 5 (18 + sections)

| id | item | status | evidence / reason |
|---|---|---|---|
| G1 | Consultation gate derives its signal from the scope | NOT STARTED | the gate still decides on the declared flag (plugins/orchestrator/orchestrator.mjs:645) |
| G2 | Requirement to code to proof chain is machine-checkable | NOT STARTED | no ACCEPTS/PROOF header, no proof journal |
| G3 | Drift is refused at the write | NOT STARTED | no file-local length or doc-block rule at pre-execute |
| ARCH-IMPACT-1 | Derived impact | OPEN | contract stated; the gate is flag-based |
| ARCH-ANCHOR-1 | Module anchors | NOT STARTED | no header convention |
| ARCH-PROOFLOG-1 | Proof journal | NOT STARTED | no journal |
| ARCH-TIER-1 | Write-tier drift | NOT STARTED | no per-call rule |
| R-IMPACT | An architectural change cannot pass undeclared | OPEN | flag-based gate |
| R-ANCHOR | A reader finds which requirements a module serves | OPEN | no anchors |
| R-PROOFLOG | Regression is a question about proofs | OPEN | no journal |
| R-TIER | Oversized code is refused where it is written | OPEN | no per-call rule |
| G1.1 | Derive the signal | NOT STARTED | same as G1 |
| G1.2 | Policy and section 4 row | NOT STARTED | no artifact |
| G2.1 | Proof journal | NOT STARTED | no artifact |
| G2.2 | Regression gate over the journal | NOT STARTED | no artifact |
| G2.3 | Module anchors | NOT STARTED | no artifact |
| G2.4 | Required output names the proof | NOT STARTED | required-output.mjs does not name a PROOF step |
| G3.1 | Two rules at the write | NOT STARTED | no per-call rule |
| G3.2 | Net LOC report | NOT STARTED | no LOC report at close |

Sections of ADDITION 5:

| id | section | status | effect |
|---|---|---|---|
| ADD5 section 1 | Reuse first: do not build these | CARRIED | seven mechanisms exist; no item builds them |
| ADD5 section 2 | Corrections to the analysis | CARRIED | the allow-list recount stays open at R1 |
| ADD5 section 3 | Contracts and requirements | OPEN | four contracts and four requirements, all unproven |
| ADD5 section 4 | Tasks | CARRIED | the eleven tasks are in the table above |
| ADD5 section 5 | Hard constraint: the prompt cache | STANDING | conformance text rides the brief, never a per-step section |
| ADD5 section 6 | Red-first proofs | OPEN | no proof exists for CT-IMPACT, CT-ANCHOR, CT-PROOFLOG, CT-TIER |
| ADD5 section 7 | Definition of done additions | CARRIED | DoD 25-29 below |
| ADD5 section 8 | Not yet decided: do not build | NOT APPROVED | N1-N6 are listed apart and are not work |

## Not approved — do not build

ADDITION 5 section 8, kept apart as it demands. These are proposals, not work; nothing below may be built until the owner approves it.

| id | proposal | recommendation | state |
|---|---|---|---|
| N1 | Compiler attaches the section 2 and 4 rows for the scope | yes | not approved |
| N2 | Compiler attaches the nearest sibling symbols' PURPOSE lines | yes | not approved |
| N3 | realism must name a real source | yes | not approved |
| N4 | The red's captured output matches a pattern tied to failsWhen | yes, narrow | not approved |
| N5 | Monotone verdicts: a reviewer may worsen, never improve | yes | not approved |
| N6 | KEYWORDS drawn from the glossary vocabulary | yes | not approved |

## Definition of done — a checklist, not a gate

CHANGE ORDER 1 section 7 withdraws the 24-item definition of done as a gate. It survives as per-subject evidence; the architect pass at plan completion reports findings and the owner decides.

| # | check | status |
|---|---|---|
| DoD 17 | Every registered seam has one owner or a registered equality exception; caps read from the artifact | OPEN |
| DoD 18 | Section 7 exists, within budget, English, DOCS-written, owner-confirmed; copies byte-equal | OPEN |
| DoD 19 | Every conformance metric at or below its floor, deltas printed | NOT STARTED |
| DoD 20 | Every brief carries a scope-derived excerpt, byte-stable, dropped before the contract | NOT STARTED |
| DoD 21 | Architect has no write/edit and its persona says so | PARTIAL |
| DoD 22 | Reviewer's charter names four bounded subjects; no new preset | PARTIAL |
| DoD 23 | Every exception has owner, reason, expiry; none expired at completion | PARTIAL |
| DoD 24 | Every deny rule has a red-first proof with both exit codes | NOT STARTED |
| DoD 25 | An architectural change cannot pass undeclared; the residual is named | OPEN |
| DoD 26 | Every module declares resolvable ACCEPTS and a PROOF obligation | NOT STARTED |
| DoD 27 | Regression answers from the proof journal; the record wins | NOT STARTED |
| DoD 28 | Oversized function or missing block refused at the write; net LOC printed | NOT STARTED |
| DoD 29 | No conformance text, anchor or journal content enters a per-step prompt section | STANDING |

The addendum's four additions (E.4) join the same checklist: no refusal in the delegation path asks an agent to compute a hash, guess a class or resend an entity; analysis_schema exists and every refusal embeds schema, path and hint (deferred by CHANGE ORDER 1 section 4.3); provable: N/M and debt are readable without a refusal; the orchestrator closes a traced row by reference; an older reader against a newer record warns, reads and closes.

## Verification protocol

Every correction and every claim above is verified by a command with an exit code, or by reading the named file and quoting the line. Nothing is implemented on a remembered fact. Where a claim is withdrawn, the wave report says so; a withdrawn claim is a result, not a failure. The live :3080 is never restarted from inside a session.

## Sources deleted, and the id grep

Every id of the five deleted documents is carried above. The files were deleted only after each id from each source was found in this file; the grep and its output are quoted in the change record. The deleted files are OWNER-ADDENDUM.md, notes/changes/PLAN_EXTRA_2.md, notes/changes/PLAN_EXTRA_3.md, plan_extra_5.md and PLAN-EXTRA.md.

Follow-up for the docs role: done on 2026-12-14 — the registry row for `OWNER-ADDENDUM.md` was removed and `docs/GUIDE.md` now points at this file; `check-documentation` exits 0.

## Harness bugs found and still not fixed

Found while doing the work above; none of them is a plan item, and each one is a defect in the running product, not an unfinished feature. A row says where the evidence is and what a fresh install does to it.

| # | bug | evidence | state |
|---|---|---|---|
| B-1 | The session journal rebuilds its generation list by reading whole transcript files; one session read 370 GB, and a second listing cost 18.6 MB where 47 KB is enough | `dsh-session-persistence-jsonl/lib/index.js`, measured 2026-12-11 | **patched in the installed package only** — a reinstall of `dsh` overwrites the patch; needs the upstream fix |
| B-2 | The snapshot job captures the project root every minute, so `.git` and the working tree are copied all day | profile snapshot settings, measured 2026-12-11 | fixed by configuration, not by code: a fresh profile loses the exclusion |
| B-3 | Installing a profile while a server runs on it leaves the process on the old build: the taskboard answers `the taskboard is reloading` and subagent activation fails until a restart | observed 2026-12-11, the incident that stopped sessions | **open** — `scripts/kit-update.mjs` has no guard that refuses an apply while a server is up on that profile |
| B-4 | `--apply` writes `mcp-servers.json` into the profile and the file then disappears | DEVOPS report, 2026-12-11: `files.installed items=…mcp-servers.json…`, then `ls` finds it absent | **open** — cause not established; the profile hash now ignores the file, which hides the symptom rather than explaining it |
| B-5 | The destructive-guard test expects `~/.dsh` while `DSH_HOME` points elsewhere, so two tests fail on a correctly configured machine | `orchestrator 109/112`, reproduced with and without `DSH_HOME` | **open** — the guard and its test disagree about the home root |
| B-6 | Tests depend on state rows that are no longer in the tree: `state/req/REQ-103.md` and `state/task/TASK-226.md` | `test-cases 98/99`, "the batch rule is closed in the register" | **open** — a fixture that does not exist makes a suite red for a reason unrelated to the code |
| B-7 | Two proofs are red for pre-existing reasons: `tool-surface-proof` ("diagram is not registered for the orchestrator") and `context-bounds-proof` (the orchestrator holds 47 tools against a 45 budget) | both quoted in the reports of 2026-12-11 | **open** — each needs a decision: register the tool, or lower the count, or raise the budget with a reason |
| B-8 | The human plan views keep printing "0 of 0" while `plan.json` counts sixteen draft requirements: two generators, one of them stale | `state/views/plan.md` against `state/views/plan.json` | **open** — the projection was fixed, the markdown and YAML views were deliberately left alone |
| B-9 | The analysis service could not confirm any draft: the intake route required `expectedRev` and `patch`, `confirm` refused a proposal basis, and a rewrite reverted an owner basis to a proposal | three defects proved by a driver, 2026-12-11 | **fixed in the tree**; the running build carries it only after install and restart |
| B-10 | A delegated architect could not write the analysis record: the tool registered for root agents only | measured with a policy stub, 2026-12-11 | **fixed in the tree**, same restart caveat |
| B-11 | The plan view's schema version cannot move: the panel hard-refuses any version but 1, so generator and panel must ship in one row | `plugins/project-state-panel/src/store.mjs` version gate | **open** by design — a coupling that needs a coordinated release, not a patch |
| B-12 | `task_update` returns the whole row plus its baseline where a compact answer would do | CHANGE ORDER 1 section 2.4 | **open** — cost, not breakage |
| B-13 | The test suite is larger than the plan recorded: 189 steps where the plan said 183 after the test-deletion wave | `node scripts/test-all.mjs --list` | **open** — recorded as W3-T2 PARTIAL, listed here so the number is not silently agreed with |
