# @cc/dsh-analysis — analysis before decomposition

One Analysis Record per initiative in `docs/analysis/<initiative>.json`, four root-only
tools over it, and a proportional delegation gate. The record is the only place a
requirement is traced to its process, component, task and evidence; the taskboard stays a
lifecycle ledger and the design map is a drawing the record may name in prose.

## Why a repo-tracked record

A delegated child can implement a plausible thing that nobody asked for. The root needs a
durable, reviewable statement of *why* the work exists and *what* it touches **before** it
splits the work into tasks. `docs/` is tracked, so the analysis travels with the code and a
reviewer sees it; `.dsh/` is gitignored and would hide the design history.

The write discipline is the design-map precedent: a revision counter, compare-and-set on
`expectedRev`, and a temp-file + rename so a crash cannot leave half a document. The file is
written through the service only.

## The record

- `businessOutcome` — problem, outcome and success metrics, **separate** from
  `requestedSolution`.
- `process` — current and target steps/actors.
- `requirements[]` — BR/FR/NFR, text, acceptance, criteria (stable ids, positional `AC-n`
  when the record names none), criteriaHash, capability, newRequirementWhy, reason, delivery
  status (`unverified | proven | violated | deferred | withdrawn | superseded`, plus the legacy
  `planned` and `rejected` that still read), `tier` (`must | normal | backlog`, default
  `normal`), and the decision behind a parked requirement: `expiresAt` in UTC plus
  `ownerQuote` (and `source: {by: owner|agent, quote?}`), or `by` naming the replacement.
  `proven` carries `build: {kind: tree|build, hash}` and `provenAt`. A new requirement is
  `unverified`; `planned` is the same word the contract reads. A deferral needs a deadline and
  the owner's words, and only the owner may defer a `must`; neither an agent nor a migration may
  move a `must` to `backlog`.
- `architecture` — components with a role owner, plus `contractImpact`
  (`none | additive | breaking`) and `contracts[]`, each with its own verdict. A contract
  verdict is exactly one of `none | additive | breaking`; `removed` is rejected with a
  recommendation to use `breaking` and describe the removal.
- `data[]` — the entity's role `owner` and its **canonical system owner**
  `ownerComponentId`. `architecture.components[].owns` is legacy input and a derived
  projection: a unique `owns` migrates losslessly; a canonical/legacy conflict or two
  legacy owners is refused on write. An older ambiguous record stays readable and
  byte-faithful (with an `ownership_ambiguous_compat` warning), but every gate fails
  closed until the owner is resolved: `analysis_check` reports the warning,
  `delegate_task`/`analysis_link_task` refuse `analysis_stale`, and `read` is the only
  operation that still answers. One `analysis_upsert` naming `data[].ownerComponentId`
  resolves it, and read/gate/link work again.
- `invariants[]`, `decisions[]` (decision and rationale are required), `openQuestions[]`
  (a blocking question needs an answer). A decision is a CHOICE, not a restated requirement:
  name the rejected alternative and why it lost in `alternatives[]`. A decision without one is
  still written and the record stays ready; `analysis_check` reports a
  `decision_without_alternative` WARNING (path `decisions[i].alternatives`) that names the fix.
  The warning never turns readiness into a refusal - the owner's choice is not blocked.
- `sizing` — `L0 | ops | L1 | L2` and the reasons, so proportionality is a recorded judgement.
- `trace[]` — `{requirementId, processId, componentId, contractIds, dataIds, status, tasks[]}`
  where a task carries its id, role and evidence. `delegate_task` appends the task id before
  the child starts. THIS SERVICE IS THE ONLY WRITER OF `tasks[].evidence`: a task close hands it
  `{caseId, runId, coveredCriterionIds}` references and it writes
  `{runId, build: {kind, hash}, finishedAt, exitCode, caseId, coveredCriterionIds}`. A string
  written by an earlier version is kept and read as legacy text; the object is the only shape
  this version writes. The deadline of the write is the same atomic record write, so a crash
  cannot leave half an evidence entry.
- `designRef` — dead data from the retired design-map v1: an existing record keeps
  `{mapRev, at, source}` and a supplied value is still validated, but no write captures it,
  no check reports drift and no gate refuses on it.
- `goalId` / `goalHistory` — a commitment, not a label. `update_goal action:"complete"` is
  refused while a record that names the goal now or in its history is not `completed`; a
  linked record cannot be detached while it is ready/completed.
- `fingerprint` — sha256 over the semantic fields (not the trace), so a hand edit that
  changes a requirement is detected. `rev`, `history`, `pendingImpacts` are operational.
  A fingerprint written by the earlier `0.1.4` normalization (which had no
  `data[].ownerComponentId`) is **recognised as legacy**, not as a hand edit:
  `analysis_read` returns `legacyFingerprint:{recognized:true,version:"0.1.4"}` and a
  `legacy_fingerprint` warning, gate/link/close/goal work, and the next semantic
  `analysis_upsert` seals the current fingerprint and records a `migrate` history entry.
  A real hand edit is still refused `fingerprint_mismatch`.

## Tools (root only)

| Tool | What it does |
|---|---|
| `analysis_read` | Read one record, or list the store. Returns rev, status, fingerprint match, `legacyFingerprint` when the stored hash is a recognised earlier algorithm, `ambiguousOwnership`, `readiness` (the same object as `check`) and `completion` with `state:"complete"|"in_progress"`, counts and findings. |
| `analysis_upsert` | Create or edit with `expectedRev`. `requirements` merge by `id` and `trace` by `requirementId`: a named row patches the stored row field by field (omitted fields stay, so a status-only row retires a requirement), an unnamed row stays, a new row is appended; every other array replaces. A new requirement or a changed requirement text needs `capability` (the user/caller outcome; a file, command or tool name is refused `capability_action`); a new requirement on an existing record also needs `newRequirementWhy` naming the existing requirement it is not covered by. A record without a capability still reads: `capability_missing` is a warning. The reply is a SUMMARY — `ok`, `created`, `rev`, `status`, `title`, counts, `readiness`, `check`, `completion`, `pendingImpacts` and `reqMirror` — not the record it just wrote (that was 10–15 KB per call); call `analysis_read` when the full record is actually needed. **Strict, aggregate and lossless:** unknown keys, wrong types, invalid enums, empty required nested fields and over-limit content are refused as `invalid_record` with a `findings[]` carrying the exact JSON path and, for limits, `max`/`actual`. Every independent structural error AND the independent readiness findings come back in one call; a semantic finding that merely cascades from a structurally broken subtree is suppressed. Ids are compared after the same trim the normalizer applies, and `process.current`/`process.target` share one id namespace. A refused call leaves the file byte-identical and the revision unchanged. **Nothing is truncated:** title 200, requestedSolution 8000, business/outcome text 4000, successMetrics 20, requirement text 4000, acceptance 30, capability 400, newRequirementWhy 1000, sizingReasons/actors 20, steps 50, decision/rationale/question/answer 2000, name 200, responsibility/description 1000, owner 120, evidence 20, alternatives 10, goalHistory 50. Content is measured in UTF-16 code units and compared whole, so a surrogate pair is never split. `data.ownerComponentId` is canonical; `owns` is derived/legacy. `status:"ready"` is refused with `analysis_incomplete` unless the check has no errors; `status:"completed"` is refused with `completion_blocked` until every requirement is proven with evidence or closed by a recorded decision (deferred/withdrawn/superseded/rejected). Adding/removing a requirement, changing a requirement to/from deferred/rejected, changing a trace mapping, editing the process/business outcome/architecture/data/contracts/invariants/decisions/open questions/sizing, changing `goalId` on a ready record records a pending impact or is refused; a requirement with traced tasks cannot be removed (`requirement_has_tasks`) and a task link cannot be erased from any status (`trace_task_removal`). A hand-edited file is refused (`fingerprint_mismatch`) until the caller passes `acceptHandEdit: true`; a recognised `0.1.4` fingerprint is migrated instead (history action `migrate`). |
| `analysis_check` | Completeness, not shape: acceptance, component/data role ownership, contract impact, unresolved trace, proven-without-task/evidence, deferred-without-reason, blocking questions, fingerprint, and a decision that names no rejected alternative (`decision_without_alternative`, severity `warning`),
  and a requirement whose source names no usable basis (`requirement_basis_missing`, severity `warning`:
  the proof would be refused later with `authority_missing`, so the gap is visible at the write and on every read). The response separates `readiness` from `completion`; a fresh ready record is `readiness.ok:true` and `completion.state:"in_progress"` with the planned count, not a second readiness error. Warnings do not affect `ok` or the status. `forCompletion:true` enforces completion. |
| `analysis_impact` | Mark a requirement/component/contract/data/architecture change, return the affected ids and tasks, reopen the record as `draft`, and add a pending impact. The next L1/L2 delegation is refused `analysis_stale` until `analysis_upsert` resolves it. |

A delegated child gets none of these tools: keeping the system design is the root's job.

## The panel's command

The Project state panel cannot call a model tool; it edits a requirement through the same service
the tools use. The plugin registers `/analysis`:

```
/analysis {"op":"upsert","initiative":"init-panel","expectedRev":7,"patch":{"requirements":[...]}}
```

- `expectedRev` is required (0 creates); the write is a compare-and-set and a stale revision keeps
  `stale` with the current rev.
- the author is `by: "human"`; the reply is `{ok, initiative, rev, reqMirror}` and an error keeps
  its code as `analysis: <code>; <message>`.
- `proven` and `violated` are refused as hand-set statuses (`owner_status_forbidden`): only an
  accepted run writes them. A deferral must carry `expiresAt` (UTC) and the owner's quote even
  when it only moves an existing date (`deferral_expires_required`,
  `deferral_owner_quote_required`).
- the REQ mirror follows the record exactly as after `analysis_upsert`.
- `proofRuns: [{requirementId, taskId, caseId, runId}]` is the acceptance door: the panel accepts a
  measured run through the same store admission the tool uses (independent, green, every current
  criterion), so a foreign or unadmitted run is refused and nothing is written.
- `requirement.remove` with `{requirementId, reason, confirm: true, expectedRev}` takes a
  requirement out of the active plan: the row keeps its text and the trace, gets `archivedAt` and
  `archiveReason`, and the journal records the owner's reason. A removal without the confirmation
  or the reason is refused.
- `initiative.create` with `{title, human}` opens a record from the panel; `initiative.remove`
  with `{reason, confirm: true, expectedRev}` deletes it only when it carries no proven
  requirement or recorded evidence, after writing the whole record to
  `docs/analysis/.removed.jsonl` and journaling the reason.
- `decision` with `{requirementId, status: "deferred"|"rejected", reason, ownerQuote, expiresAt?}`
  closes a requirement by the owner's decision; the reason and the owner's words go to the state
  journal, and the store's deferral/withdrawal rules still fire.

The command exists for the panel's owner edits (text, criteria, weight, deferral, withdrawal,
replacement, removal, acceptance, decisions); agents keep using `analysis_upsert`, whose
capability, duplicate and evidence gates the command deliberately does not repeat.

## The REQ register (with project-state)

When `@cc/dsh-project-state` is mounted (`ctx.get('ccProjectState')`), `analysis_upsert` mirrors
every requirement of the record into `state/req/` — one REQ per BR/FR/NFR:

- the REQ carries `analysisRef: {initiative, requirementId}`, `criteria` from `acceptance`, and a
  frozen `criteriaHash` (sha256 of the criteria list);
- status maps `unverified`/`planned → proposed`, `proven → done`, `deferred/rejected/withdrawn/superseded → rejected`;
- a repeat upsert finds the REQ by `analysisRef` and UPDATES it — never a second file;
- a requirement with empty `acceptance` is refused with `req_criteria_required` BEFORE the
  record is written (a REQ without criteria cannot be verified);
- a NEW requirement is compared with the existing REQs (text and criteria tokens); when similar
  ones exist the call is refused with `req_duplicate_candidates` and up to three candidates.
  Repeat with `allowDuplicate: true` plus a `duplicateReview` reason, or reword the requirement;
- after the write the core regenerates `state/views/`, so `digest.md` (the L1 block) and
  `index.json` carry the REQ.

The core is optional: without it the upsert behaves exactly as before and no REQ is written.

## The gate

`delegate_task` reads the analysis service through `ctx.get('analysis')` — it is deliberately
**not** in the orchestrator's `inject`, so a composition without this plugin keeps the legacy
delegation behaviour.

| `changeClass` | Requirement |
|---|---|
| `L0` | A question or a local fix. No Analysis Record; the gate answers before reading a file. |
| `ops` | A manifest version bump (repack, restore). Changes no contract and needs no Analysis Record. |
| `L1` | A contained feature. Needs `analysisId`, `requirementIds` and a `ready` record. |
| `L2` | Cross-component, contract or data change. Same, plus `architectureImpact: true` records an architecture-affecting delegation. |

**Exempt:** a read-only **preset** (`research`, `gatherer`, `reviewer`) and a `taskId`
attach with an explicit `legacyAttach: true`, with no `changeClass`/`analysisId`. The role label
never exempts a write-capable preset, and an explicit class/record opts back in. There is no
timestamp inference: a fresh attach without the flag is refused.

A refused gate writes no task row and starts no child:

- `analysis_required` — no record, not ready, a missing/unknown requirement, or an
  architecture impact with no component.
- `analysis_stale` — an unresolved impact, a hand-edited fingerprint, or a record that was
  `ready` but no longer checks.
- `requirement_task_limit` — a named requirement already carries more than ten tasks in the
  record's trace (`requirements[].trace[].tasks`; the board is never the counter). One
  requirement collecting every task is a shelf, not a capability, so the refusal names the
  requirement, the count, the limit and the three exits: a new requirement (capability and
  `newRequirementWhy`), a narrower requirement, or the owner's waiver. Ten traced tasks pass.
  The owner's `waiver {reason, by: "human"}` on the gate lifts the refusal for that one
  delegation; a malformed waiver is refused with `waiver_required`. Nothing is written.

The record is the trace store: there is no `analysisId`/`requirementIds` column in the
taskboard and no second design store.

## Completion guards

A monotonic `tools.guard` on every agent (root and child) refuses:

- `task_close` for the **last outstanding** task traced to a record whose requirement is
  still `unverified`/`planned`/`violated` (a non-last task may close, and so does a close that
  carries one admissible full run — see below); for a `proven` requirement whose traced task
  carries no evidence (a proven requirement may be closed by an additional task; planned/unverified
  requirements still refuse `analysis_incomplete`); for a record that is stale, hand-edited,
  malformed or not ready. A `completed` record or a deferred/withdrawn/superseded requirement
  allows the close. An untraced task (L0, read-only, legacy) passes. A batch is atomic: it runs
  only when every task in it is closable, otherwise the whole call is refused with both tasks
  left in review.
- The close carries `resultRuns` (references, not text): the guard reads the same runs the
  close would write, so a close that proves the requirement is not refused as "the last task of
  an unproven requirement", and a close that does not prove it still is. A case that names no
  current criterion refuses the close (`case_criterion_required`).

## Debt, deferrals and the evidence write

`debt(cwd)` is the ONE derivation of the evidence debt; the delegation gate, the state
projections and the panel read its `count` and never recount.

- COUNTED: `unverified` (including the legacy `planned`), `violated`, and a `deferred`
  requirement whose `expiresAt` is now or in the past.
- EXCLUDED: `proven`, `withdrawn`, `superseded`, `rejected`, `tier: backlog`, and a deferral
  whose deadline is still in the future. A deferral stays visible at all times; expiry returns it
  to the count with no write.
- `nextExpiry` is the nearest future deadline. The projection owner schedules exactly one refresh
  at that instant, so between deadlines unchanged input keeps byte-identical views.
- The threshold is unchanged (`DEBT_THRESHOLD = 10`).

A close writes evidence through `recordEvidence(cwd, {taskId, runs})` — the service method the
taskboard calls, not a tool. It admits a run only when the case is active (the library's
`verified`, or `active`; every retired/quarantined/superseded/deprecated case gives no new
evidence), belongs to the task,
names a current criterion, and the green run it records has a matching artifact with exit code 0.
One admissible run covering EVERY current criterion, with the case's saved control refusal, makes
the requirement `proven` (with `build` and `provenAt`); a partial run is recorded but does not
prove. A repeat is idempotent per (requirement, task, caseId, runId). `dryRun: true` answers the
same refusals without writing.

A proving write also refreshes the derived REQ row and the views: `recordEvidence` schedules
the same `mirror(core, …)` an `analysis_upsert` runs, and the taskboard's `flushMirror` awaits
`whenMirrored(cwd)` (also exposed as `refreshMirror(cwd, initiatives)`) so a close that returns
already has the matching `state/req` row. A partial run schedules nothing: the requirement did
not change.

`migrateDeferrals(cwd, {at, dryRun})` is the one-off D1 migration: every existing deferral gets
`expiresAt = at + 14 days` and a `must` is flagged `ownerReview`; a missing owner quote is not
invented. It is a no-op on a slice with no deferral. Run it through
`node scripts/debt-revision.mjs --migrate-deferrals [--apply] [--at <iso>]`.
- `update_goal action:"complete"` while a record that names that `goalId` (now or in
  `goalHistory`) is not completed, or while the record is unreadable (merge conflict).

## Config

| key | default | meaning |
|---|---|---|
| `dir` | `docs/analysis` | store directory relative to the session workspace |
| `historyLimit` | `50` | retained revision entries |
| `promptSection` | `true` | register the short root policy section |

## Proof

`node scripts/analysis-before-decomposition-proof.mjs` drives the real store, the real
`delegate_task` body and a real taskboard service over a disposable directory. It is the
red-first/green proof for the owner cases in `docs/cases/` and covers the feature path,
strict nested schema and aggregate findings, canonical ownership, a mid-work
change/conflict, a new-chat reload, L0, readiness vs completion and a hand edit.
