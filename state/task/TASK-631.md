---
id: TASK-631
kind: task
title: "H08 — записать verdict R-H20 на живом прогоне"
status: done
revision: 7
createdAt: 2026-12-22T11:36:49.870Z
updatedAt: 2026-12-22T12:21:12.562Z
acceptance:
  - text: "Названы результат case_verify, revision кейса и что не проверено."
    done: false
boardId: task-mxymp892-tq1nx0
chore: true
choreReason: "Запись verdict R-H20 на подтверждённом живом прогоне H08 для доказательства требования."
nonScope: ["Не менять продукт, profile, production state/docs, :3080; не выводить секреты", "Не менять запись кейса, только verdict"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_verify({id, expectedRevision:6, evidence..., verdicts:[R-H20]}) -> ok true, revision 7, status verified", "verdict ссылается на taskId task-mxuamsln-nkowqq, runId mxyld5kw-4mo4a-1; redFirst mxylc2jp-g2gsq-1"]
resultSummary: "verdict R-H20 записан через case_verify на зелёный прогон mxyld5kw-4mo4a-1: кейс h08-zhivaya-proverka-... остался verified, revision 7, coveredCriterionIds [AC-1,AC-2,AC-3]; продукт и кейс не менялись."
role: TESTER
scope: [docs/cases/h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi.json]
---

Прочитать case_get("h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi") (ожидается revision 6, status verified, lastVerified mxyld5kw-4mo4a-1, coveredCriterionIds AC-1,AC-2,AC-3), затем case_verify с verdict для analysisRecord harness-evolution, requirementId R-H20, taskId task-mxuamsln-nkowqq, caseId h08-..., runId mxyld5kw-4mo4a-1, checked: AC-1 (при отсутствии страницы доступно текстовое описание, старые карты не изменены и остаются данными), AC-2 (Overview в sandbox="" с CSP default-src 'none', без скриптов, сети, хранилища и команд), AC-3 (Overview открывается из интерфейса владельца, при html=null показана текстовая замена и список missing). Передать expectedRevision. Не менять продукт, кейс, profile, state и :3080. Вернуть результат case_verify, revision и что не проверено.
