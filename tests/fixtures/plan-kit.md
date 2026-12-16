All decisions are settled and the three facts you supplied close the last unknowns: H1 confirmed (the board owns its 526 rows in `.dsh/taskboard.json`, only 7 are non-terminal, so CT-RESTORE regenerates at most 7 mirrors — not the cleanup), the tombstone mechanism exists but has never been written, and the docs preset currently has an **unscoped** write surface (15 tools, no proof-guard row) — which is exactly the hole W6 closes.

The final document follows. It is self-contained, English, machine-parseable (it doubles as the kit-plan regression fixture), and covers both the original refactor mandate and the 15 workflow changes. Hand it to the orchestrator as-is.

---

# PLAN — Harness refactor, dedupe, cleanup and workflow change

<!--
PROOF: fixtures for scripts/plan-parse-proof.mjs
Behavior: the plan parser fills architecture, data, contracts and invariants from plan headings and carries each item's declared verification, completion condition, block triggers and batch id.
Fails when: a declared section or procedure field is dropped, or an absent field is invented instead of staying empty and named.
Production path: scripts/parse-plan.mjs -> scripts/lib/plan/parse.mjs -> scripts/lib/plan/spec.mjs
-->

**For:** the orchestrator root session. **Initiative:** `harness-workflow`. **Repo language:** English everywhere; owner quotes stay verbatim in the language the owner wrote them.
**Status of this file:** intermediate artifact (D15). Parse it into entities, then discard it. Do not register it, do not commit it to `docs/`, do not link any entity to it, its path, or its hash. Commit it verbatim as `tests/fixtures/plan-kit.md` (test data only, D20).

## 0. Execution rules

1. One wave at a time. Inside a wave: one TESTER batch authors the wave's cases first, the implementer seat takes rows in order, one REVIEWER batch covers the wave.
2. Every task is a `delegate_task` brief: Objective → objective, Scope/Non-scope → scope/non-scope, Inputs → inputs, Accept → acceptance, Oracle → oracle.
3. **You draft, the owner confirms.** Every requirement and every `ARCH-` decision is confirmed by the owner in the panel. W1 makes this code; until then it is a process rule.
4. **Bootstrap exception (one time, named):** W0-T6 requirements are created via `analysis_upsert` with `proposal` basis — visibly agent-authored, no document link. The record reaches `ready` (authority is a warning). Nothing can be `proven` until the owner re-bases them to `owner` kind in W1-T4. No other exception exists.
5. **You do not write registered documentation.** Every wave carries a DOCS row, ordered after the code it documents. Until W6 enforces this in code, it is a process rule.
6. **Refactor evidence (S2):** every refactor row runs `analysis_change mode:'refactor'` with an `ownerQuote` (the plan entity's quote), criteria unchanged, and a standing case green **before** and **after**. TESTER authors the wave's standing case(s) at wave start; they double as the requirement's named check (D5).
7. Close a task only on evidence: command, exit code, output excerpt, files changed. A child's summary is not a result.
8. Board WIP limit 10 (`orchestrator.mjs:468`). No wave opens more than 6 rows. One DEVOPS lane.
9. A stop condition (§6) means: stop, write the finding with `file:line`, ask the owner. Never work around a gate.
10. Never restart the live `:3080` from inside a session. All runtime proof happens on a second server.

## 1. Owner decisions — all settled 2026-12-10

| # | Decision (final) |
|---|---|
| D2 | Agents propose `ARCH-` decisions; only the owner confirms |
| D3 | Owner edits plan **entities**; `state/views/plan.*` stays generated, never hand-edited |
| D4 | Markdown headings + optional fenced YAML per item; the parser reports what it cannot parse, never guesses |
| D5 | Named check = `criteria[]`: ≥1 required at creation, each naming a check; case link optional at creation, mandatory at proof |
| D6 | Hard delete + append-only tombstone; board TASK closed first; linked cases orphaned and reported, never auto-deleted |
| D7 | True documentation = `docs/**` except `docs/analysis/**` and `docs/cases/**`, plus `rules/**`, `README.md`, `AGENTS.md`. `designmap/pages/**` is registered but **owner-only writes** (S5) |
| D8 | Design map: agents keep `map_list`, `map_read`, `map_lint`; lose `map_edit`, `map_render`. The `/designmap` command keeps all ops for the owner's panel |
| D9 | Keep the `ARCH-` decision gate for architectural change; critic run per requirement; one architect run at plan completion |
| D10 | `project-state-panel` gets a build step (esbuild, as designmap has) |
| D11 | Unload the orchestrator: authoring → owner, docs → DOCS, map → owner, enforcement → services, architect verification → plan completion |
| D12 | Order: cleanup → authority → surface → structure (amended by S1: authority minimum is the first code wave) |
| D13 | Owner documents may be Russian; owner data exempt from English-only; generated labels English |
| D14 | Upload window = a mode of the existing state panel, not a new plugin |
| D15 | The plan document is an intermediate artifact: parsed into entities, discarded. **No persisted entity carries a path, hash, id or span of any source document.** Authority = owner's verbatim quote inline + `quoteHash` + owner submission through the panel |
| D16 | Restore `state/` and `docs/analysis/` from HEAD; keep `docs/cases/` deleted (fresh standing cases); DOCS drops the three root-document registry rows; owner decides the four map pages (recommendation: restore — ARCHITECTURE references them) |
| D17 | Board: H1 confirmed. Prune the 519 terminal rows through board verbs with owner confirmation; triage the 7 live rows; never hand-edit the board file |
| D18 | Orchestrator allow-list: remove `analysis_upsert`, `case_record`, `map_edit`, `map_render`, `write`, `edit`, `present` (37 → 30). Keep `analysis_intake` **draft action only**, `analysis_read/check/impact/change`, `clarity_signal`, delegation, board verbs, case read/gate verbs, map read verbs |
| D19 | Untrusted scratch = `notes/**`; every note starts `Untrusted working note. Not registered documentation.`; registry gate exempts it |
| D20 | Parser fixtures (amended location: `tests/fixtures/`, inside TESTER write scope): `plan-autolabel.md` (acceptance) and `plan-kit.md` (regression, this document verbatim) |
| S1 | Owner basis + human-origin confirm is the **first code wave** (W1), before any requirement is proven |
| S2 | Refactor evidence rule — see §0.6 |
| S3 | The parser proposes the record skeleton (businessOutcome, process, architecture, sizing, contracts, invariants); owner confirms; agents never write it |
| S4 | Orchestrator re-readies via `resolveImpacts` when no owner-authored field changed; owner confirms authorship changes only |
| S5 | `designmap/pages/**`: owner-only writes; DOCS owns the registry row and prose, not the drawing |
| S6 | Add `roles.docs.allow` to proof-guard = exactly the D7 set (minus `designmap/pages/**`); add the global rule "registered path → docs preset only" for every preset |
| S7 | One new proof script authorized: `scripts/plan-parse-proof.mjs`. Every other check extends an existing gate |
| S8 | Restore policy = D16 |

## 2. Baseline

### 2.1 Measured (snapshot A, 422 files) — W0-T1 re-verifies on the current tree

| Fact | Value |
|---|---|
| `presetOf` copies / variants | 14 / **9** |
| `surfaceAllows` / `installPresetGate` / `workingDir`+`agentCwd` | 7/2 · 6/3 · 10/7 |
| `orchestrator.mjs` | 2,421 lines; `apply()` **1322–2418 (1,097 lines)** |
| `taskboard.mjs` / `test-cases.mjs` / panel `client.js` / `cordis.patch.yml` | 5,241 / 2,043 / 6,326 / 2,681 |
| `scripts/*-proof.mjs` | 20 files, 6,846 lines; 13 rebuild a fake `ctx` (5,155) |
| Local `harness()` in tests | 34 files |
| Deliberate clone — **never merge** | `run-fingerprint.mjs`, byte-identical in `test-cases/lib` and `project-state/lib`, checked by `make verify` |
| Undeclared dependency | orchestrator → delegation-brief, `createRequire` probing two specifiers, `orchestrator.mjs:711` |
| Dead entry | `plugins/designmap/index.js` (152 lines), not `main`, not in `files` |
| Drifting refusal prose | `CASE_GATE_REASON` (taskboard) vs `REASONS` (`test-cases/lib/acceptance.mjs`) |

### 2.2 Current tree state (owner-measured, settled)

- **Deletions:** 1,959 uncommitted; HEAD intact. `state/task` 1032, `state/req` 365, `state/test` 276, `docs/cases` 233, `docs/analysis` 24, `state/views` 5, `state/decision` 4, `designmap/pages` 4, `state/events` 2, `state/plan` 1, three root documents. `check-documentation` is red on the three root-doc registry rows. Restore per D16.
- **Board (H1 confirmed):** `.dsh/taskboard.json` 5,933,221 B and `taskboard.rows.json` 221,164 B both hold **526 tasks: done 427, cancelled 92, review 5, open 2** — identical to `task_list`. The board reads its own store (`client.js:9,:12`), not the journal. CT-RESTORE regenerates mirrors only for non-terminal statuses: **at most 7**, not the deleted 1,032. `taskboard.snapshot.json` 5,902,244 B; `scripts/repair-taskboard-size.mjs` exists.
- **Tombstones:** mechanism exists, never used. `store.mjs:2576` comment, `:2597` `appendFileSync` to `docs/analysis/.removed.jsonl`, format `{at, by:'human', reason, initiative, rev, record}`, `:2599` returns `tombstone`; cases equivalent at `test-cases.mjs:1715`. Neither file exists on disk or in history. W8 **extends these verbs**, never invents a parallel journal.
- **Docs preset surface:** allow-list of 15 tools at `cordis.patch.yml:768–769` (HEAD :765–766): `case_get, case_list, case_record, edit, glob, grep, outline, read, skill, task_get, task_note, todo_write, web_fetch, web_search, write`. **No bash** (also `ROLE_OMIT`, `role-tools.mjs:40`), no `case_run`, no `task_create`. **No proof-guard row → docs write scope is currently unbounded.** The only `deny` in the profile belongs to devops (:814). `case_record` in the docs list contradicts item 7 (cases = TESTER + owner) — removed in W6-T3.
- **proof-guard row :340:** `mode: deny`; `roles.tester.allow = docs/cases/, test/, tests/`; `tools/pre-execute` before the tool runs; `WRITE_SCOPE` refusal; path normalized + anchored regex (`proof-guard.mjs:91`), never string prefix; `*.test.*` outside test roots is product; a test inside scope still needs its `PROOF:` header (two gates); unlisted presets are unscoped; shell is detected (:365), not sandboxed.

### 2.3 Anchor map

`orchestrator.mjs`: `POLICY_PRESET` 447 · `ROOT_COMMON_POLICY` 450 · `ROOT_POLICY` 528 (17 bold rules 532–568, Delegation rules 581, FR14 599) · `CHILD_POLICY` 604 · `BOARD_WIP_LIMIT` 468 · `PRESET_IDS` 123 · `apply` 1322–2418.
`role-tools.mjs`: `WORK_TOOLS` 9 · `ROLE_WORK` 24 · `ROLE_OMIT` 40 · `TOOL_KEYS` 43 · `deriveRoleTools` 54 · `checkPresetTools` 80 · `validateRoleTools` 92.
`cordis.patch.yml`: allow orchestrator 401, architect 416, critic 471, tester 489, docs 768 · designmap family 152–161 · proof-guard 340 · default preset 1383 · persona (CRITIC+ARCHITECT per requirement) 1403 · devops deny 814.
`analysis.mjs`: read 340 · upsert 359 · intake 456 (`draft|confirm|archive`) · check 516 · impact 533 · change 561.
`store.mjs`: upsert 2111 · `authorityOf` 514 · draft 2400 · confirm 2421 · archive 2490 · decide 2521 · tombstone 2576–2599 · `DEBT_THRESHOLD` 127 · task-per-requirement limit 133 · statuses 134 · tiers 142 · deferral 144. **No `removeRequirement`** — removal today is `status: rejected|withdrawn`; hard delete is W8.
`views.mjs`: `planSections` 662 · `renderPlanJson` 998 · `renderPlan` 1048 · `renderPlanYaml` 1159. `core.mjs`: `HUMAN_EDITABLE` 92 · `PATCH_KEYS` 99 · `field_not_editable` 937.
Panel `client.js`: `runTaskboard` 346 · `runStateCommand` 540 · `runAnalysisCommand` 589 · `runCaseCommand` 641 · reads 51/53/55 · `mode` 5190 · `setMode` 5562 · tabs 5870–5890 · `__test` 6283 (40 names).
`designmap`: `command.mjs` 29/38/44–76 · `page-tools.mjs` map_list 32, map_read 38, map_lint 54, map_edit 69, map_render 111.
`outline.mjs`: 291/318/339/432/483/630; `code-skeleton-mcp` 0.1.3 returns symbols only — no comment blocks; markdown/JSON/YAML yield nothing.
`docs/INDEX.md`: 21 lines, 9 rows; staleness computed by `docs-registry.mjs` → `state/views/docs.json`; `check-documentation.mjs` 639 lines.

## 3. Contracts and decisions (drafted by orchestrator, confirmed by owner, written by DOCS in the same wave as the code)

| id | Contract | Statement |
|---|---|---|
| `ARCH-AUTH-2` / CT-AUTHORITY amended | Owner basis | New kind `owner`: `{kind:'owner', by:'owner', quote, quoteHash, capturedAt}`. Verified by recomputing `quoteHash` over stored `quote` bytes. No path, span, document id, or external read. Only a human-origin panel submission mints it; agent submission → `proposal` + draft. Legacy kinds read with a warning. Schema rejects unknown source keys (`authority-schema` test extended) |
| `ARCH-WRITE-1` / CT-WRITE | Field mask | Agent-origin patches touch only `requirements[].status`, `trace`, `proofRuns`, `evidence`; else `owner_only_field`. `confirm`/`archive`/`delete` require human origin. Orchestrator re-readies via `resolveImpacts` only when no owner-authored field changed (S4) |
| `ARCH-PLAN-1` / CT-PLAN | Plan spine | Plan items are owner-authored ledger entities (`state/plan/<ID>.md`, kind `plan`), from intake or owner editing only. `planSections` joins items × requirements × cases × tasks. `plan.json` schemaVersion 2; initiative fallback when no items. Determinism and 4,096-byte `plan.yaml` cap unchanged |
| `ARCH-INTAKE-1` / CT-INTAKE | Intake | Pure function text → entities, plus a coordinator. Writes only plan entities; requirements via `analysis`, cases via the case library, owner origin. Preview added/changed/removed; absence never deletes. Id = explicit `id:` else stable slug of the entity's own title. **No document identity persisted** |
| `ARCH-DOC-1` / CT-DOC | Documentation | Registered paths writable only by `docs` preset, enforced at `tools/pre-execute`; `designmap/pages/**` owner-only. Others write `notes/**`. Only registered documentation is trustworthy. Doc debt blocks plan completion |
| `ARCH-CLOSE-1` / CT-CLOSE | Closure | Critic per requirement; one architect pass at plan completion over the plan + doc registry |
| `ARCH-HOST-1` / CT-HOST | Host adapter | `@cc/dsh-host-kit`: pure library owning mechanism (event wiring, seat resolution order live seat → remembered selection → header, cwd, single fallback). `tool-families` keeps policy |
| `ARCH-PACK-1` / CT-PACK | Build products | Committed bundles are build products, never hand-edited; a gate fails when a rebuild differs. designmap `dist`/`client.js`; panel `client.js` after W9 |
| `ARCH-PROSE-1` / CT-PROSE | Refusal prose | One sentence, one owner: case library exports, taskboard imports |
| `ARCH-LANG-1` / CT-LANG | Language | Repo-authored text English; owner data never rewritten; Russian owner words validate as glossary aliases |
| `ARCH-TEST-1` | Test reduction | Deletion classes D1–D4 (§W3); every ARCHITECTURE §4 row names a live check or states "no check" |
| `ARCH-SPLIT-1` | Structure | Split along existing seams only (`harness-seam.mjs`, `lib/child-wait.mjs` precedent); no new abstraction layer |
| `ARCH-INLINE-1` / CT-INLINE | Inline docs | Every exported class/function carries PURPOSE/INPUTS/OUTPUTS/KEYWORDS above and a mechanical docstring inside; `outline` surfaces PURPOSE without bodies |

**Requirements** (each: capability without file names or commands, ≥1 criterion naming a check):

| id | Capability | Named check |
|---|---|---|
| R-AUTH | The owner's own words become a verifiable basis without any file on disk | W1 case: agent-mint refused / owner-mint accepted / tampered quote refused |
| R-WRITE | An agent changes execution state but never authors truth | W1 case: per-field mask, agent vs owner origin |
| R-CONTROL | The owner edits and deletes any plan item, requirement, or case, with a trace | W8 case: delete → tombstone + closed TASK + orphan report |
| R-PLAN | The owner's plan document becomes the plan of record | W7 case: projection joins items × requirements × coverage |
| R-INTAKE | A dropped document is parsed, previewed, and committed without a trace of the document itself | W7 case: double upload idempotent; zero identity hits |
| R-CHECK | Every requirement names how it will be checked at creation | W7 case: `req_check_required` refusal |
| R-DOC | Only the docs seat writes trusted documentation | W6 case: one refusal per preset, docs accepted, notes accepted |
| R-CLOSE | A requirement closes on a critic verdict; the plan closes on an architect verdict | W6 case: plan completion refused without architect verdict / with stale docs |
| R-HOST | A plugin author offers a tool to the right seat without writing seat logic | W5: variant caps = 1 |
| R-PACK | A maintainer trusts a committed bundle equals its source | W2 case: corrupted byte → named finding, exit 1 |
| R-PROSE | A reader gets one refusal sentence from tool and board | W2 case: same code → same sentence |
| R-LANG | Any contributor reads one language across the repo | W4: Cyrillic scan with exclusions; old Russian record validates |
| R-LEAN | A maintainer changes implementation without editing a test that quotes it | W3: zero source-text tests; §4 rows live |
| R-SPLIT | A maintainer reads one gate without reading the whole plugin | W11: `apply()` ≤200 lines; delegation end-to-end green |
| R-INLINE | A reader navigates code by its stated purpose | W10: outline attaches PURPOSE; gate green |

## 4. Waves

### W0 — Baseline, restore, board triage (no product code)

**W0-T1 · Re-measure · GATHERER · L0**
Objective: authoritative baseline. Scope: read-only.
Accept: JSON report reproducing/correcting every §2.1 row with `file:line`; plugin dirs vs inventory vs profile; variant counts; longest functions; Cyrillic count; test classes; debt number **after restore**.
Oracle: `make verify`, `make test`, `check-portability`, `check-documentation`, `check-boundaries --list` — exit codes recorded before any change; the three doc findings quoted verbatim.

**W0-T2 · Restore · ORCH → owner · L0**
Objective: execute D16. Scope: `git restore state docs/analysis` (+ map pages if owner confirms); DOCS removes the three root-doc registry rows.
Accept: `check-documentation` green; nothing discarded without being moved to `notes/archive-<date>/` first; `docs/cases/` stays deleted, with the list of requirements that lose their standing case recorded.
Oracle: `git status --porcelain | wc -l` before/after; gate exit codes.

**W0-T3 · Board triage · GATHERER → owner · L0**
Objective: execute D17 on confirmed H1. Scope: board verbs only.
Accept: owner-approved prune of the 519 terminal rows (archive export first); the 5 review + 2 open rows triaged (close or keep, each with a reason); `repair-taskboard-size` run; `task_list` count matches the kept set; a second-server boot regenerates mirrors only for kept non-terminal rows.
Oracle: histogram before/after; second-server mirror count; no hand-edit of `.dsh/taskboard.json`.

**W0-T4 · Measurement script · BACKEND · L1 · chore**
Objective: duplication as a gate-readable number. Scope: new `scripts/measure-duplication.mjs`.
Accept: `--json` prints `{symbols:{<name>:{sites:[],variants:n}},longestFunctions:[],cyrillicFiles:[],totals:{}}`; two runs byte-identical; `--max-variants <name>=<n>` exits 1 above cap.
Oracle: two runs, diff, exit codes.

**W0-T5 · Fixtures and API probe · TESTER + GATHERER · L0**
Objective: D20 fixtures + real host API knowledge. Scope: `tests/fixtures/plan-autolabel.md` (65,363 B, 497 lines), `tests/fixtures/plan-kit.md` (this document verbatim); probe on a second server.
Accept: SHA-256 of both fixtures recorded; written probe of `toolFamilies.allows/presetFor/factsFor`, `agentPresets`, `agents`, `tools.restrict`, `tools/pre-execute`, `agent/created`, `agent/pre-step`, `agent-preset/selected` against installed `@deepseek-ai/dsh@0.2.2-rc.5`, output quoted.
Oracle: no code written from recall afterwards.

**W0-T6 · Bootstrap record · ORCH drafts · L0**
Objective: the initiative record under the bootstrap exception (§0.4). Scope: `analysis_upsert` with `proposal` basis, all §3 requirements and ARCH decisions drafted.
Accept: record `ready`; `analysis_check` output quoted; debt measured post-restore — if > 10 (`store.mjs:127`), resolve by proof, deferral with expiry, or owner waiver **before W1**.
Oracle: every requirement visibly agent-authored, awaiting owner re-base in W1-T4.

### W1 — Authority minimum (L2, first code wave — S1)

**W1-T1 · Owner basis · BACKEND**
Objective: R-AUTH. Scope: `store.mjs` `authorityOf` 514, source schema, confirm 2421 / archive 2490 origin checks.
Accept: `owner` kind verified by quote-hash recomputation; no path/span/id field accepted (`invalid_record` on unknown keys); agent submission → `proposal` + draft; confirm/archive human-origin only.
Oracle: three probes — agent-minted refused, owner-minted accepted, quote altered one byte refused; record bytes unchanged on every refusal.

**W1-T2 · Field mask · BACKEND**
Objective: R-WRITE. Scope: upsert 2111 origin mask; intake 456 action gating (draft agent-allowed; confirm/archive human-only).
Accept: agent patch outside status/trace/proofRuns/evidence → `owner_only_field` naming the field and the owner path.
Oracle: one patch per field class, both origins, exit codes.

**W1-T3 · Readiness mechanics · BACKEND**
Objective: S4. Scope: `resolveImpacts` path.
Accept: orchestrator re-readies when no owner-authored field changed; authorship change requires owner confirm.
Oracle: impact reported → re-ready without owner; text edited → owner required.

**W1-T4 · Re-base and confirm · ORCH drafts, owner acts**
Objective: close the bootstrap. Accept: every W0 requirement re-based to `owner` kind via panel; every ARCH decision confirmed; `analysis_check` green.
Oracle: record diff showing basis change; no `proposal` requirement remains in this initiative.

**W1-T5 · Standing case · TESTER**
Accept: the R-AUTH/R-WRITE case — red on a byte-verified wrong product, green on the tree; independent (author ≠ implementer ≠ runner).

**W1-T6 · DOCS row** — CT-AUTHORITY amended, CT-WRITE.

### W2 — Hygiene (L1, refactor mode per §0.6)

**W2-T0 · Standing case · TESTER** — designmap tool registration + orchestrator brief degradation + refusal-prose equality, green **before** any row.
**W2-T1 · Dead designmap entry · BACKEND** — delete `index.js` + its test; no reference remains; rosters unchanged on a second server.
**W2-T2 · Declared dependency · BACKEND** — orchestrator → delegation-brief declared or explicitly imported (`orchestrator.mjs:711`); absence behaviour unchanged and logged.
**W2-T3 · Bundle freshness gate · BACKEND** — extend `check-portability`: rebuild designmap into temp, compare committed `dist/index.mjs` + `client.js`; named finding + exit 1 on difference. Oracle: corrupt one byte in a scratch copy → red; restore → green.
**W2-T4 · Pack-list drift · BACKEND** — every `files` list vs disk; `skills` glob resolved explicitly; import probe green.
**W2-T5 · Refusal prose · BACKEND** — R-PROSE: case library exports the map, taskboard imports it; drifted sentences reconciled with the owner's wording chosen explicitly; before/after string table.
**W2-T6 · Case-library weight · GATHERER, report only** — records vs `runs/` split; prune proposal for derived output. Record retirement = per-case owner decision.
**W2-T7 · DOCS row** — CT-PACK, CT-PROSE.

### W3 — Test reduction (L1)

Classes: **D1** source-text assertions; **D2** duplicate fake host, nothing unique asserted; **D3** restates an exported constant; **D4** names a dead module. **KEEP**: §4 invariant checks, real refusal-path exercises.

**W3-T1 · Classify · REVIEWER** — one row per test file: path, class, §4 row guarded, verdict. Allow-list mounting assertions (b13 `analysis_intake`, b16 `clarity_signal`) **migrate into `check-role-table.mjs`**, never silently deleted. **Owner approves the list before T2.**
**W3-T2 · Delete and re-point · BACKEND + DOCS** — every §4 row names a live check or "no check"; `make test` green; counts before/after in the same commit.
**W3-T3 · One fake host · BACKEND** — 13 proof scripts + surviving `harness()` share one fixture; assertions byte-identical; assertion count does not drop; revert any script whose behaviour changes.
**W3-T4 · DOCS row** — amended §4 table, ARCH-TEST-1.

### W4 — English only (L1)

**W4-T1 · Convert repo text · DOCS** — `docs/*.md`, `README.md`, `AGENTS.md`, `rules/*.md`, plugin READMEs, comments, prompt sections, panel strings, TERMINOLOGY, INDEX. Non-scope: `state/**`, record `human` fields, case records, session logs, owner quotes. Accept: zero Cyrillic in repo-authored text; one concept, one name.
**W4-T2 · Glossary aliases · BACKEND** — English canonical; Russian owner words validate as aliases; regenerated `language-rules.json` copies byte-equal. Oracle: one old Russian record + one new English record both pass. Stop if aliases cannot be expressed — never rewrite owner data.
**W4-T3 · Registry refresh · DOCS** — review dates; CT-LANG row.

### W5 — Host adapter (L2, refactor mode)

**W5-T0 · Standing case · TESTER** — per-preset tool rosters byte-identical before/after, green before.
**W5-T1 · Create `@cc/dsh-host-kit` · BACKEND** — `plugins/host-kit/`, inventory row `mounted:false`, README. API frozen: `presetOf(agent, services)`, `installPresetGate(ctx, {tools, allows, onRegister})`, `surfaceAllows(agent, name, services)`, `workingDir(agent)`. Pure functions; services passed in; single fallback. Oracle: table of the nine old variants — which wins, why each difference exists. **Stop:** portability rejects an unmounted row, or installer cannot order a library before consumers → owner.
**W5-T2 · Migrate plain-gate plugins · BACKEND** — diagrams, presentation, papers, codex-signin, rtk, godot-mcp, outline.
**W5-T3 · Migrate service consumers · BACKEND** — test-cases, proof-guard, role-model, delegation-brief, tool-families, orchestrator. `DEFAULT_ROLE_TOOLS` and allow-lists untouched; `policy-docs` + `check-role-table` green.
**W5-T4 · Migrate designmap · BACKEND** — `src/**` only, then rebuild; never hand-edit `dist`.
**W5-T5 · One owner · REVIEWER** — `measure-duplication --max-variants presetOf=1 --max-variants surfaceAllows=1 --max-variants workingDir=1` exit 0; `run-fingerprint.mjs` clone still byte-equal.
**W5-T6 · DOCS row** — §2 component row for `plugins/host-kit/` **before** any case names it in `surfaceFiles` (else `surface_internal`).

### W6 — Access model completion (L2)

**W6-T1 · Documentation guard · BACKEND**
Objective: R-DOC, S6. Scope: `proof-guard.mjs` — global registered-path rule (registry from `docs.json`/INDEX) + `roles.docs.allow` = D7 set minus `designmap/pages/**`; `designmap/pages/**` owner-only for every preset.
Accept: orchestrator/backend/tester/critic/architect refused on `docs/ARCHITECTURE.md` before the tool runs, refusal names path + docs preset + `notes/**`; docs accepted on the D7 set, refused on product code and on `designmap/pages/**`; everyone accepted on `notes/**`; anchored-regex normalization preserved (:91); shell stays a detector (:365).
Oracle: one refusal per preset, quoted.

**W6-T2 · Orchestrator unloading · BACKEND** — D18 removals (37 → 30); `analysis_intake` draft-action gating on arguments; `ROLE_WORK`/`WORK_TOOLS` synced so `checkPresetTools` stays green; map-keeping instruction removed from `ROOT_POLICY` 528–568 and persona. Oracle: a full delegation still completes end to end on a second server.
**W6-T3 · Allow-list reconciliation · BACKEND** — remove `case_record` from docs (item 7: cases = TESTER + owner); `check-role-table`, `policy-docs`, migrated b13/b16 assertions green.
**W6-T4 · Design map read-only · BACKEND** — D8: `map_edit`/`map_render` out of both presets (family 152–161); registration test amended deliberately; `tests/designmap-instruments/*` drivers updated.
**W6-T5 · Critic/architect split · BACKEND** — persona :1403 → critic-only per requirement; one architect pass at plan completion over plan + doc registry; completion refused with stale registered docs.
**W6-T6 · Notes convention · BACKEND + DOCS** — `notes/**` header line; registry gate exempts it.
**W6-T7 · DOCS row** — CT-DOC, CT-CLOSE, amended preset table.

### W7 — Plan spine and intake (L2)

**W7-T1 · Plan entities · BACKEND** — ledger kind `plan`, `state/plan/<ID>.md`; `HUMAN_EDITABLE` extended; agents status-only.
**W7-T2 · Parser · BACKEND** — Appendix A exactly; `scripts/plan-parse-proof.mjs` (S7).
Accept: autolabel fixture — sections 0–13 + appendices A–D, decisions D1–D6, 148 table lines, 4 code blocks skipped, 30 anchors as metadata, 149 Cf + 255 Greek folded for recognition, all 199 homoglyph lines recognized, zero crashes, two runs byte-identical, honest non-empty `unrecognized[]`. Kit fixture — waves and brief fields regression.
Oracle: per-category counts printed, both fixtures, both runs.
Verification: node scripts/plan-parse-proof.mjs
Completion condition: both fixtures parsed with the declared fields and named gaps
Block triggers: architect — a new section kind changes the public output; owner — a contract wording changes
Batch: B1
**W7-T3 · Plan projection v2 · BACKEND** — `planSections` 662 joins items × requirements × cases × tasks; `renderPlanJson` 998 schemaVersion 2 `items[]`; md/yaml follow; initiative fallback; determinism + 4,096-byte cap preserved.
**W7-T4 · Named-check gate · BACKEND** — ≥1 non-empty criterion naming a check at creation; `req_check_required`; drafts exempt.
**W7-T5 · Intake coordinator · BACKEND** — preview/commit; writes plan entities itself; requirements/cases via owning services, owner origin; absence never deletes; idempotent by entity id. Oracle: same text twice → second preview zero added; grep persisted entities for any path/span/document hash → zero hits.
**W7-T6 · Record skeleton proposal · BACKEND** — S3: parser proposes businessOutcome/process/architecture/sizing/contracts/invariants from the document's sections; owner confirms; incomplete proposal leaves the record draft with the gap named in the panel.
Verification: owner confirms the proposed record skeleton
Completion condition: every declared field is present or named as a gap
Block triggers: architect — a component owner is missing; owner — the business outcome is ambiguous
Batch: B2
**W7-T7 · DOCS row** — CT-PLAN, CT-INTAKE.

### W8 — Manual control and deletion (L1)

**W8-T1 · Owner CRUD · BACKEND** — extend existing `PANEL_OPS` verbs (`upsert, intake, initiative.create, initiative.remove, requirement.remove, decision`); full edit of plan items, requirements, cases through owning services, human origin.
**W8-T2 · Hard delete · BACKEND** — R-CONTROL: new `deleteRequirement` reusing the `.removed.jsonl` format (`store.mjs:2597`); plan tombstone → `state/events.jsonl` (state core owns it); cases → `docs/cases/.removed.jsonl` (`test-cases.mjs:1715`); board TASK closed first; linked cases orphaned and reported. Never a second writer into another component's state.
Oracle: delete one of each; tombstone lines, closed TASK, orphan report, replay reconstructs history.
**W8-T3 · Owner case override · BACKEND** — human origin bypasses author-immutability with an audit event; expected/automated/testPath change marks the case stale.
**W8-T4 · DOCS row.**

### W9 — Panel (L2)

**W9-T1 · Build step + module split · BACKEND** — `src/` + esbuild; `client.js` generated; `files` ships it; all 40 `__test` names preserved; freshness gate extended; existing panel tests green; no behaviour change.
**W9-T2 · Plan screen · BACKEND** — spine = plan items; expand → requirements → criteria + coverage (case, last run, verdict) + executing tasks; overall progress: items done / requirements proven / checks covered.
**W9-T3 · Intake mode · BACKEND** — drop document or paste text → preview tree (added/changed/removed) → inline edit/add/delete → commit. **No fifth transport:** composes `runStateCommand` 540, `runAnalysisCommand` 589, `runCaseCommand` 641. The four-write-points invariant restated as "the panel writes only through the four service commands, never a file"; its test amended deliberately.
**W9-T4 · CRUD/delete dialogs · BACKEND** — reason required, tombstone shown, orphan report surfaced.
**W9-T5 · Docs/map tabs · BACKEND** — docs: registry, staleness, owner; map: owner-editable, agent read-only.
**W9-T6 · DOCS row.**

### W10 — Inline docs and outline (L1, parallel with W9)

**W10-T1 · Outline attaches the block · BACKEND** — `buildOutlineResult` 432 scans upward from each declaration for the contiguous PURPOSE/INPUTS/OUTPUTS/KEYWORDS block; attaches PURPOSE (one capped line) and KEYWORDS at depth ≥2; bodies never returned; markdown/JSON/YAML still yield nothing. Accept: byte cost measured on `orchestrator.mjs`; saving stays in the recorded −94% order; two runs byte-identical.
**W10-T2 · Inline-doc gate · BACKEND** — new `scripts/check-inline-docs.mjs`: four fields + mechanical docstring on every exported class/function in kit code; aggregated counts + sampled findings, never one line per symbol.
**W10-T3 · Apply the standard · BACKEND** — only modules this programme touched.
**W10-T4 · DOCS row** — CT-INLINE.

### W11 — Structure (L2, refactor mode)

**W11-T0 · Standing case · TESTER** — delegation end-to-end + board batch semantics, green before.
**W11-T1 · `orchestrator.mjs` · BACKEND** — extract from `apply()` 1322–2418 into `lib/`: delegation gates, brief assembly, route probing, wait/interrupt wiring. `apply()` ≤200 lines; `harness-seam.mjs` still the only place a spec field appears.
**W11-T2 · `taskboard.mjs` · BACKEND** — tool definitions into `lib/tools/`; `lib/store.mjs` single writer; `applyMany` partial-apply semantics unchanged.
**W11-T3 · `test-cases.mjs` · BACKEND** — same shape; `DEFAULT_ROLE_TOOLS` exported where the policy test imports it.
**W11-T4 · DOCS row.**

### W12 — Release (DEVOPS, one task + DOCS row)

**W12-T1** — bump every touched plugin; repack via `scripts/pack-plugin.mjs` (one tarball each); reconcile inventory, profile, plugin count; run every gate in Appendix C; converge a **second** server via `kit-update.mjs`; read its roster; measure drift `{status,count,unmeasured}`. Never restart live `:3080`. Report versions, exit codes, what could not be verified.
**W12-T2 · DOCS row** — README count, GUIDE deltas, registry review dates.

## 5. Evidence protocol

- Close with command, exit code, output excerpt, files changed. The board compares declared vs measured class (`class_mismatch`).
- L2 waves: one independent case per batch — TESTER authors, TESTER runs, implementer is neither; red against a byte-verified wrong product, then green. A red on the current tree is not a red.
- `surfaceFiles` names the §2 component directory, never an implementation file.
- No new test files except the S7 proof script; extend existing gates.
- Every code row is followed by its DOCS row in the same wave.
- Logs are the only completion evidence: structured, through `ctx.logger`, never into model context; change-only logging on per-step hooks; null-safe; success logs read and quoted before close.

## 6. Stop conditions

`debt_limit` · `analysis_required` · `authority_required` · `owner_only_field` · `surface_internal` · `case_criterion_required` · `refactor_green_before_required` / `refactor_green_after_required` / `refactor_criteria_changed` · `brief_too_long` (re-scope, never cut the contract) · `board_full` · `other_chat` · `devops_lane_busy` · portability rejects an unmounted row · installer cannot order dependencies · glossary cannot express aliases · host API differs from the W0 probe · any gate red this change did not cause.

## 7. Definition of done

1. `measure-duplication --max-variants presetOf=1 surfaceAllows=1 workingDir=1` exits 0; `run-fingerprint.mjs` clone intact.
2. `orchestrator.apply()` ≤200 lines; no spec field outside `harness-seam.mjs`.
3. Every ARCHITECTURE §4 row names a live check or "no check"; zero source-text tests.
4. Zero Cyrillic in repo-authored text; owner data byte-unchanged; old Russian records validate.
5. No persisted entity carries a path, hash, id or span of any uploaded document.
6. An agent cannot create or edit a requirement, plan item, or registered document; it changes status and confirms execution. Docs preset writes exactly the D7 set; `designmap/pages/**` owner-only; orchestrator allow-list 30.
7. Every requirement has ≥1 named check; parser passes the autolabel fixture and regresses clean on the kit fixture; double upload idempotent.
8. Plan screen shows per item: requirements, checks, coverage, executing tasks, overall progress.
9. Critic per requirement; architect at plan completion, refused while registered docs are stale.
10. Board pruned to the owner-kept set; second-server boot regenerates only kept non-terminal mirrors.
11. All W12 gates green on a converged second server, exit codes quoted; bundles match rebuilds; one refusal-prose owner.

## Appendix A — Parser specification

**Two representations, never mixed.** `raw` = verbatim span, persisted as `quote` + `quoteHash = sha256(quote bytes)`. `folded` = in-memory only, for recognition, never persisted.
**Folding:** NFKC → strip Cf (U+200B–200F, U+2060, U+FEFF, U+200D, U+FE00–U+FE0F) → confusable skeleton via a committed, versioned table derived from Unicode `confusables.txt` at build time; no runtime network; a fixture asserts the 199 homoglyph lines fold correctly.
**Recognition:** numbered sections 0–13 and appendices A–D at any heading depth; owner decisions D1–D6; pipe tables as candidate item rows; fenced code blocks skipped entirely; `file:line` anchors as metadata, never automatic scope claims; brief field labels English and Russian → `objective, scope, nonScope, inputs, acceptance, oracle`.
**Identity:** explicit `id:` else stable slug of the entity's own folded title; re-upload matches by entity id; absence reported, never applied.
**Output:** `{items[], requirements[], cases[], decisions[], unrecognized[]}`; each entity carries `id`, `raw`, `quoteHash`, own fields; no document identity, no spans, no paths.
**Failure rule:** an unparseable region is reported with heading and extent; never guessed into an entity.

## Appendix B — Code standards

Above every class/function:

```
# PURPOSE:  the system task this solves
# INPUTS:   names, types, nullability
# OUTPUTS:  types, null states, edge-case behaviour (empty array, null, negative)
# KEYWORDS: search terms
```

Inside: a mechanical docstring, distinct from purpose; edge cases in both places. Structured logging via `ctx.logger` (key=value or JSON), entry/exit of critical functions, parameter state before/after, exact failure point in every `catch`, change-only on per-step hooks, aggregated counters, null-safe. Probe the installed harness on a second server and quote output before writing against it.

## Appendix C — Gates

```
node scripts/measure-duplication.mjs --json
node scripts/plan-parse-proof.mjs
node scripts/check-inline-docs.mjs
node scripts/check-portability.mjs
node scripts/check-documentation.mjs
node scripts/check-boundaries.mjs --list
node scripts/check-glossary.mjs
node scripts/check-role-table.mjs
node scripts/check-prompt-budget.mjs
node scripts/check-preset-configs.mjs
node scripts/audit-preset-composition.mjs --surface-lint
node scripts/tool-surface-proof.mjs
node scripts/orchestrator-policy-proof.mjs
make verify
make test
make cases
node scripts/kit-update.mjs --check --json
```

---

**First actions for the orchestrator:** W0-T1 and W0-T4/T5 in parallel; W0-T2 restore and W0-T3 board prune need the owner's confirmation click; W0-T6 drafts the record; then W1 begins. Nothing else starts until the board histogram and the restore are confirmed by logs, not by assumption.

## Appendix D — Architecture, data, contracts and invariants

### Architecture
The parser entry stays `scripts/parse-plan.mjs`; the grammar lives in `scripts/lib/plan/parse.mjs` and the SPEC and procedure readers in `scripts/lib/plan/spec.mjs`.

### Data
The parser writes nothing to disk: one JSON document goes to stdout, and sections carry their verbatim quote and hash.

### Contracts
Each parsed item carries verification, completionCondition, blockTriggers (architect, owner) and batchId; a document section carries heading, level, text, quote and quoteHash.

### Invariants
An absent SPEC section is an empty array named in `gaps`; an absent procedure field is null and named in `absentFields`; no field is guessed.
