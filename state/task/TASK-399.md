---
id: TASK-399
kind: task
title: "Diagnose why ARCHITECT runs on deepseek-flash instead of astra (aborted child, provider-unavailable)"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:19:37.707Z
updatedAt: 2026-12-16T10:30:31.703Z
acceptance:
  - text: "find where the running :3080 harness logs (systemd --user unit for :3080, journalctl --user -u <unit>, or its stdout/stderr log file) and quote the role-model lines and provider error lines from the last ~2 hours (around 2026-12-16 10:15-10:20 MSK when the ARCHITECT review child on session 6be17bf1-3e40-45d3-b213-5d02453f5d2e started on openai-codex/gpt-6.3-astra and was aborted after ~90 s): look for 'role-model:', 'provider-unavailable', 'not usable (no credential record for llm-pi-ai/openai-c"
    done: false
  - text: "determine WHY the architect child ends on deepseek-flash instead of astra: check (a) role-model primary/fallback rule for preset architect in the INSTALLED profile (~/.npm/dsh/profiles/web/cordis.patch.yml, never print secrets) and whether the openai-codex provider row is mounted there; (b) whether the credentials record llm-pi-ai/openai-codex is visible to the credentials service (codex_signin_status reports 'authorized: the llm-pi-ai/openai-codex grant is stored'); (c) installed vs running ver"
    done: false
  - text: "report the exact root cause with quoted evidence (log lines, config lines, versions). If a restart of :3080 or re-signin or profile re-apply is needed, say exactly which and why; DO NOT restart/stop/signal :3080/:3081/:3082 yourself, do not touch the workspace files, never print secrets/tokens, no kit-update --apply unless explicitly needed for a read-only check (do not apply); no commit; SHORT report ≤20 lines"
    done: false
  - text: "also state a safe way to run the astra review now: e.g. after the owner restarts :3080 (which also clears drift) or a test instance on another port with the same grant; confirm the route openai-codex/gpt-6.3-astra is in allowedModels and the role rule names it for preset architect"
    done: false
boardId: task-mxpzamny-fl2rrs
chore: true
choreReason: "Owner asked: 'опять дипсик архитектор - пойми почему не идет на маршрут астра' — the ARCHITECT review child requested on openai-codex/gpt-6.3-astra was aborted after ~90 s and the role landed on deepseek-flash; diagnose the route without restarting :3080."
nonScope: ["do not restart/stop/signal :3080/:3081/:3082", "no workspace edits, no secrets printed, no commit"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["read-only diagnosis: role-model/astra route failure (logs, installed profile, versions, credential record)"]
---

Diagnose why the ARCHITECT role does not run on the astra route (openai-codex/gpt-6.3-astra) in the running :3080 harness: read the role-model warnings and provider errors around the aborted review child (2026-12-16 10:16-10:18 MSK), check credential record visibility, installed vs running plugin versions, and the role rule; report the root cause with quoted evidence and the exact fix/safe path to run the astra review. Read-only; never restart :3080/:3081/:3082; no secrets printed. Short report.
