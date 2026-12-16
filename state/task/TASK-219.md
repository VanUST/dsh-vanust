---
id: TASK-219
kind: task
title: "Docs correction: orchestrator default deepseek-flash High, architect gpt-6.3-astra High"
status: cancelled
revision: 6
createdAt: 2026-12-14T13:27:43.681Z
updatedAt: 2026-12-14T13:33:20.655Z
acceptance:
  - text: "`rules/DEPLOYMENT.md` and `docs/GUIDE.md` state the orchestrator default is deepseek-official/deepseek-flash at High and the architect role is openai-codex/gpt-6.3-astra at High with a deepseek-flash fallback; no line says the default is gpt-6.3-astra or the architect is gpt-6.2-sol"
    done: false
  - text: "no other statement changed; `node scripts/check-documentation.mjs` exits 0; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxnb4x12-d1je3t
nonScope: ["no code, no profile edit", "no other document"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-MODEL]
role: DOCS
scope: [rules/DEPLOYMENT.md, docs/GUIDE.md]
---

Correct the documentation to the owner's correction (2026-12-14): the orchestrator's default model (`agent-default-model`) is deepseek-official/deepseek-flash at High effort, and the ARCHITECT role route is openai-codex/gpt-6.3-astra at High with a deepseek-official/deepseek-flash fallback at High. Fix every line in `rules/DEPLOYMENT.md` (84, 838, and any other) and `docs/GUIDE.md` (253, and any other) that currently says the default is gpt-6.3-astra/xhigh or the architect is gpt-6.2-sol. Keep all other facts; quote `node scripts/check-documentation.mjs` with its exit code.
