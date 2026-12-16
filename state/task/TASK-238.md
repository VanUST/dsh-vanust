---
id: TASK-238
kind: task
title: "Fix role-route-proof fixture after kimi-coding removal"
status: cancelled
revision: 6
createdAt: 2026-12-14T14:40:39.678Z
updatedAt: 2026-12-14T15:18:22.200Z
acceptance:
  - text: "`scripts/role-route-proof.mjs` no longer depends on the removed `kimi-coding` provider: the fixtures use a provider that exists in `profile/cordis.patch.yml` (openai-codex or deepseek-official), and the probe 'a child created on the rule primary with no credential starts on the fallback' passes for the right reason (the fallback is the role's fallback route, not an empty list)"
    done: false
  - text: "`node scripts/test-all.mjs --only scripts/role-route-proof.mjs` → 12/12 checks passed, exit 0; no other assertion weakened (quote the changed fixture lines)"
    done: false
  - text: "`make test` is not run here if other files are mid-edit; quote the proof run and `check-file-size` exit 0; no restart :3080; commit nothing; report SHORT: ≤10 lines"
    done: false
boardId: task-mxndqe72-9ikot2
nonScope: ["no other script, no profile, no product code", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-MODEL]
role: BACKEND
scope: [scripts/role-route-proof.mjs]
---

Fix the red proof after the boundary run: `scripts/role-route-proof.mjs` still builds its fixtures on the removed `kimi-coding` provider, so the probe 'a child created on the rule primary with no credential starts on the fallback' returns an empty list. Switch the fixtures to a provider that exists in `profile/cordis.patch.yml` (openai-codex or deepseek-official) and keep the assertion's meaning: a primary route whose provider has no credential falls back to the role's fallback route. Run `node scripts/test-all.mjs --only scripts/role-route-proof.mjs` and `node scripts/check-file-size.mjs`; quote outputs. Short report.
