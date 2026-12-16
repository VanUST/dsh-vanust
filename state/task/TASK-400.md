---
id: TASK-400
kind: task
title: "Check codex VPN proxy alive + requests pass before new astra session"
status: cancelled
revision: 6
createdAt: 2026-12-16T10:30:30.542Z
updatedAt: 2026-12-16T11:16:35.935Z
acceptance:
  - text: "proxy for the codex route is alive: identify the process/service listening on the proxy endpoint used for openai-codex (e.g. 127.0.0.1:18080 or the value in the running harness env HTTPS_PROXY/ALL_PROXY — quote ss/lsof output and the process pid/name; check its user service/process is not dead/restarting)"
    done: false
  - text: "requests through the proxy actually pass: quote `curl` through the proxy (with -x or HTTPS_PROXY) to the codex endpoint(s), e.g. https://chatgpt.com/ (expect any HTTP response such as 401/200, not a connection/proxy error) and https://chatgpt.com/backend-api/codex/models?client_version=1.0.0 (any HTTP status proves TLS+tunnel; do NOT print tokens or Authorization headers); check the proxy logs for recent errors connected to chatgpt.com / WebSocket upgrade if available (e.g. journalctl or log fil"
    done: false
  - text: "state whether the proxy path is healthy, degraded or dead, with quoted status codes and error text; if something is dead, name the exact service/process and what the owner must restart (do not restart services/:3080/:3081/:3082 yourself); no git/commit; no secrets printed; SHORT report ≤12 lines"
    done: false
boardId: task-mxpzomcr-oqscvm
chore: true
choreReason: "Owner allowed a new astra session but asked to verify the codex route's own VPN proxy is alive and requests pass first (route failed with WebSocket error PI_AI_ERROR on 2026-12-15 and probe provider-unavailable today)."
nonScope: ["no restarts/signals of services or :3080/:3081/:3082", "no workspace edits, no secrets printed, no commit"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
role: DEVOPS
scope: ["read-only check: codex route VPN proxy liveness and HTTPS passage (no restarts)"]
---

Verify the codex-route VPN proxy is alive and requests actually pass before delegating a new astra session: find the proxy process/port used for openai-codex, test HTTPS through it to the codex hosts, inspect its logs for recent errors; report healthy/degraded/dead with evidence and what to fix if not. Read-only; no restarts; no secrets printed. Short report.
