---
name: "dsh-stateful-gate-integrity-proof"
description: "Before committing a stateful DSH delegation/lifecycle gate: prove role/preset exemptions, semantic impact, trace/fingerprint integrity, CAS and completion behavior red-first, then observe real guard denials on a second server."
metadata:
  evolvedFrom: "task-mwj2ydz0-jxok0k (analysis-record-schema-integrity, 0.1.7 -> 0.1.8): a schema addition to the semantic fingerprint made genuine 0.1.4 records read as fingerprint_mismatch; fixed by versioned legacy views + one shared fingerprintStatusOf consumed by read/gate/link/close/goal/upsert, with the migrate history entry."
  evolvedAt: "2026-11-16T09:56:49.237Z"
---

# Prove a stateful DSH gate cannot be bypassed

Use this after the first green implementation, not instead of reading the current tool contracts. A green happy-path suite is only the baseline: the useful evidence comes from trying to make the policy fail open.

## 1. Write the transition and trust matrix

List the allowed and refused transitions before editing:

- read-only work, local L0 work, L1/L2 implementation, explicit legacy continuation;
- draft → ready → completed and ready/completed → draft after a semantic change;
- non-last task close, last outstanding task close, mixed batch close, goal completion;
- valid record, pending impact, stale revision, malformed JSON, hand-edited fingerprint.

Derive exemptions from the **resolved tool preset**, never a human role label. A `RESEARCH` role with a `backend` preset is write-capable and must be gated. Make any legacy escape an explicit argument such as `legacyAttach:true`; omitted arguments do not prove a task is old, and mount-time comparisons change meaning after restart.

## 2. Run the behavioral proof red first

Write the production-behavior checks, run them against the previous bytes or a scratch copy with the fix reverted, and preserve the command, output and non-zero exit code. Do not write `git show HEAD:path` over the working file. Use module arguments or scratch paths, for example:

```sh
node scripts/analysis-before-decomposition-proof.mjs \
  --analysis /tmp/analysis-red/analysis.mjs \
  --orchestrator /tmp/orchestrator-red/orchestrator.mjs
```

The red must name the missing behavior, not only a missing module. Keep the original red log when adding checks later.

## 3. Attack every writable surface

At minimum reproduce these against the real store and real delegation body on disposable directories:

1. **Forged exemption:** read-only role label plus write preset; explicit class/record must opt back into the gate.
2. **Fresh legacy:** create a task immediately before attach; without an explicit legacy declaration it must refuse.
3. **Requirement-set edits:** add, remove, edit text/acceptance, and change active ↔ deferred/rejected. Every semantic change needs an impact/reopen; planned ↔ proven is delivery, not redesign.
4. **Architecture/process edits:** change process, components, contracts, data, invariants, decisions and open questions. Each must reopen or require an explicit resolution.
5. **Trace mapping:** change requirement → process/component/contract/data links. It is semantic; adding a task or evidence is operational.
6. **Trace unlink:** remove a task from trace on `ready`, then repeat after `ready → draft`. Both must refuse. A draft is not a safe bypass.
7. **Goal unlink:** clear or replace `goalId` and attempt `update_goal action:"complete"`. Historical links must not disappear silently.
8. **Malformed input:** put a git merge conflict in a traced record. Close/goal must fail closed when the raw record names the task/goal id. If using raw-text attribution, record the residual: bytes without the id cannot be attributed.
9. **Fingerprint rebase:** hand-edit a requirement, then make a benign upsert/impact/linkTask. They must refuse until an explicit, history-recorded acknowledgement such as `acceptHandEdit:true`; never silently recompute and bless the tamper.
10. **CAS:** pass a stale `expectedRev` to every write/link path and assert unchanged bytes. Pass the revision returned by the gate into the task link.
11. **Completion:** a non-last outstanding task may close; the last planned/unproven one must refuse. A fully proven batch may close. Proven close requires task evidence; deferred/rejected requires a reason.
12. **Design drift:** non-architecture L1 proceeds; architecture-affecting work refuses until the design reference is reviewed.

For every attack also run the legitimate counterpart. An over-blocking gate is a defect too.

## 4. Prove the checks can fail

On a scratch copy remove or invert one guard and rerun the same proof. Preserve the red output and diff. If a fix-direction mutation stays green, the suite is blind to that bypass; add the missing case before trusting the count.

## 5. Observe the real guard pipeline

A manual guard runner proves decision functions, not registration. On a second DSH server loaded from scratch tarballs, use a new test chat and capture the session log:

- create/review a task and link it in a ready Analysis Record, then call `task_close` before evidence: observe the actual `tools.guard` denial;
- create a goal, link its id in the record, then call `update_goal` with the installed field `action:"complete"`: observe the denial;
- mark requirement + trace proven with evidence and the record completed, then repeat close: observe `status:"done"` and, when required, allowed goal completion.

Read `exec.arguments` in the guard and the installed goal tool's actual `action` field. Do not guess `status` or `args`.

Never restart or update the human's server. Verify its PID/command line/profile hash before and after. Use the second-server overlay procedure and a fresh session only.

## 6. Respect the ToolGuard boundary

A monotonic `ToolGuard` can deny a call but cannot rewrite arguments or partially execute a batch. Either refuse a mixed batch atomically and name the ids that may close separately, or design a separate taskboard per-row hook in another task. Do not claim partial batch behavior from a guard alone.

## 7. Finish honestly

- rerun the full proof, kit packaging/documentation checks and legacy proofs without the new service;
- bump and compare source/tarball hashes;
- update owner cases with the new red/green and surface hashes;
- remove the second server by exact PID, test records/tasks/sessions and scratch overlays, retaining evidence outside the repo;
- commit only reviewed feature files and verify local HEAD equals the remote branch SHA.

Report accepted residuals explicitly: raw-text records without an id are unattributable, mixed batches are atomic unless a per-row hook exists, and an explicit legacy flag is a policy declaration rather than age verification.

## 8. Distinguish a legacy fingerprint from a hand edit

A schema change that alters WHAT the semantic fingerprint hashes (a new canonical field, a moved owner, a renamed section) makes every genuine older record fail `stored !== fingerprintOf(record)`. Calling that a hand edit bricks data the product itself wrote and turns the tamper gate into a false positive.

1. Version the recognition: a `LEGACY_FINGERPRINT_VERSIONS` list plus a `legacySemanticView(record)` that reconstructs the OLDER hashed shape (for example delete the field the old normalizer never added) instead of re-normalizing from raw bytes.
2. Classify once: `fingerprintStatusOf(record) -> {matches, legacy, version}`. `matches` means "a known version wrote this"; a real tamper stays `{matches:false}`.
3. Consume that ONE status in every gate: read, gate, linkTask, impact, close-guard, goal-guard and upsert. Recomputing `stored !== fingerprintOf(record)` in a single path re-breaks the compatibility just fixed.
4. Operational writes (link a task, add evidence) must NOT re-seal the fingerprint as a side effect. Leave the stored hash untouched so a recognised legacy record stays recognisable; only a semantic write migrates it.
5. Make the migration explicit and deterministic: the next semantic upsert seals the current hash and writes a `migrate` history entry naming the recognised version.
6. Prove it with a fixture that strips the new field from a stored record and re-seals the OLD hash: read must report `legacyFingerprint` with no `stale`, gate/link/close/goal must pass, the next upsert must record `migrate`, and a real hand edit AFTER migration must still be refused `fingerprint_mismatch`.
7. Mutate the recognition loop to `for (const version of [])` and rerun: the legacy checks must go red, or the suite is blind to this false-positive class.

Keep every proof run against copies outside the shared tree; a copied plugin under `/tmp` cannot resolve bare package imports, so symlink the kit's `node_modules` next to it (`ln -s <kit>/node_modules /tmp/<copy>/node_modules`) before blaming the module under proof.
