---
id: TASK-224
kind: task
title: "ADDITION 8 Z4: economy review pass on the architect's Codex route"
status: cancelled
revision: 5
createdAt: 2026-12-14T13:36:05.374Z
updatedAt: 2026-12-14T13:49:01.936Z
acceptance:
  - text: "the orchestrator policy text in `plugins/orchestrator/lib/orch-policy.mjs` states the routing rule (ADDITION 8 Z4): a normal diff takes the cheap review on the reviewer's own route; a flagged economy pass (excess LOC, new file, new dependency, duplicate variant) requires the review pass on the architect's route (`openai-codex / gpt-6.3-astra`), named explicitly in the delegation — one spelling of that route, read from the same place the architect route is declared (no fourth copy)"
    done: false
  - text: "the skill or brief that a reviewer receives when the pass is an economy review names the one question ('what here should not exist?') and the 'What to cut' charter without duplicating the local section text"
    done: false
  - text: "`check-prompt-budget` exits 0 with max ≤ 4800 B (quote the new orchestrator prefix), `check-prompt-playbooks` and `make verify` exit 0; the orchestrator suite passes (114/115 known fixture); quote commands with exit codes; report SHORT: ≤12 lines"
    done: false
boardId: task-mxnbfilf-beasc3
nonScope: ["Z3 scope budget (depends on M2/M3) — later", "no new provider, no model list change", "no restart, no commit"]
owner:
  kind: agent
  label: BACKEND
  sessionId: a56cac6e-1298-404a-a9a8-fbffdadcd008
preset: backend
reqIds: [R-PROSE]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-policy.mjs, plugins/orchestrator/lib/orch-apply-review.mjs, plugins/orchestrator/lib/orch-brief.mjs, plugins/skills/]
sessions:
  - sessionId: a56cac6e-1298-404a-a9a8-fbffdadcd008
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-14T13:35:52.272Z
---

ADDITION 8 Z4: make the economy review pass route to the Codex route the ARCHITECT already runs on. State in the orchestrator policy (`plugins/orchestrator/lib/orch-policy.mjs`): a normal diff takes the cheap review on the reviewer's own role route; when the economy gate flags a batch (excess net lines, a new file, a new dependency, a duplicate variant), the review pass is delegated with the architect's route named explicitly (`openai-codex / gpt-6.3-astra`, the same single route the role-model declares for the architect), and the reviewer's question for that pass is "what here should not exist?" with the local `## Review mode` → "What to cut" charter. Do not add a new provider row, models entry or a second spelling of the architect route. Keep check-prompt-budget ≤ 4800 B; run it, check-prompt-playbooks, the orchestrator suite and make verify; quote outputs. Short report.
