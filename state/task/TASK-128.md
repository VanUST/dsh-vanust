---
id: TASK-128
kind: task
title: "Resolve the R-WAIT pending impact and return the analysis record to ready"
status: done
revision: 7
createdAt: 2026-12-14T09:09:15.603Z
updatedAt: 2026-12-14T09:11:26.485Z
boardId: task-mxn1wowu-xt1uqk
chore: true
choreReason: "Repair of the analysis record state after an intake draft: resolving a pending impact and returning the record to ready so L1 work can be delegated again; no product behaviour changes."
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["analysis_upsert harness-workflow expectedRev 62 with resolveImpacts [impact-mxn1p7t7-229sg]: ok true, status ready, rev 63, check.errors 0, check.warnings 2 (capability_missing on R-WAIT and R-SEAT, warnings only), pendingImpacts []"]
resultSummary: "Запись анализа `harness-workflow` возвращена в `ready` (rev 63): открытое изменение `impact-mxn1p7t7-229sg` снято, проверка при сохранении — 0 ошибок, 2 предупреждения о capability."
role: ARCHITECT
scope: [docs/analysis/harness-workflow.json, "resolve impact-mxn1p7t7-229sg and re-ready the record"]
---

Repair the Analysis Record `harness-workflow` so L1 delegations pass its gate again. The owner added an acceptance criterion to `R-WAIT`; one thing still blocks readiness: the record is `draft` because of the unresolved impact `impact-mxn1p7t7-229sg` ("requirement R-WAIT added in analysis_upsert"). Use `analysis_upsert` with `resolveImpacts` for that pending impact (resend every row you modify — arrays replace wholesale), then `analysis_check` must report `status: ready` and zero errors. The `capability_missing` warnings on `R-WAIT` and `R-SEAT` are warnings only: do not write text into them, those fields are the owner's. Report the before/after status, the rev and the check output. If resolving an impact is refused for an owner-only reason, stop and quote the refusal verbatim.
