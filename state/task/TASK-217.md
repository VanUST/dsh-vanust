---
id: TASK-217
kind: task
title: "Docs: orchestrator default model is now GPT-6.3 Astra at xhigh"
status: cancelled
revision: 6
createdAt: 2026-12-14T13:26:18.527Z
updatedAt: 2026-12-14T13:33:20.593Z
acceptance:
  - text: "`rules/DEPLOYMENT.md` and `docs/GUIDE.md` no longer say the default model is deepseek-flash at high: they state the kit profile's `agent-default-model` is openai-codex / gpt-6.3-astra at xhigh (owner 2026-12-14), the role routes stay at high, and the installed machine row is still kept by `--keep-model-config`"
    done: false
  - text: "no other statement changed; `node scripts/check-documentation.mjs` exits 0; quote commands with exit codes; report SHORT: ≤8 lines"
    done: false
boardId: task-mxnb33oz-bppws1
nonScope: ["no code, no profile edit", "no other document"]
owner:
  kind: agent
  label: DOCS
preset: docs
reqIds: [R-MODEL]
role: DOCS
scope: [rules/DEPLOYMENT.md, docs/GUIDE.md]
---

Update the documentation for the owner's 2026-12-14 decision that the orchestrator's default model is GPT-6.3 Astra: in `rules/DEPLOYMENT.md` (line 84 paragraph, lines 257 and 838) and `docs/GUIDE.md` correct every statement that the kit profile's `agent-default-model` is deepseek-official/deepseek-flash at high — it is now openai-codex / gpt-6.3-astra at xhigh; the role routes stay at high, the architect on openai-codex/gpt-6.2-sol with a deepseek-flash fallback, and the installed machine row is still kept by `--keep-model-config`. Keep every other fact; quote `node scripts/check-documentation.mjs` with its exit code.
