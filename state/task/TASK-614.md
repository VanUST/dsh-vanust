---
id: TASK-614
kind: task
title: "H07 — записать verdicts R-H27/R-H30 на финальном прогоне"
status: done
revision: 7
createdAt: 2026-12-21T17:50:58.767Z
updatedAt: 2026-12-22T10:07:55.962Z
acceptance:
  - text: "Названы результат case_verify, revision кейса и что не проверено."
    done: false
boardId: task-mxxkmhf5-zsydix
chore: true
choreReason: "Запись verdicts R-H27/R-H30 на финальном подтверждённом прогоне H07 для доказательства требований."
nonScope: ["Не менять продукт, профиль, :3080 и production state; не выводить секреты", "Не переписывать запись кейса, только verdicts"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_verify({id, expectedRevision:15, passed:true, verdicts:[R-H27,R-H30]}) -> ok true, revision 16, status verified", "verdicts ссылаются на analysisRecord harness-evolution, taskId task-mxq9u54e-8ycncz, runId mxxkjff6-7kxs1-1"]
resultSummary: "case_verify записал verdicts R-H27 и R-H30 на финальный успешный прогон mxxkjff6-7kxs1-1; кейс H07 остался verified, revision 16, lastVerified mxxkjff6-7kxs1-1, redFirst mxxkiese-axrf8-1."
role: TESTER
scope: [docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
---

Прочитать case_get("h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne") (ожидается revision 15, status verified, lastVerified mxxkjff6-7kxs1-1), затем вызвать case_verify с verdicts для analysisRecord harness-evolution, requirementId R-H27 и R-H30, taskId task-mxq9u54e-8ycncz, caseId h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne, runId mxxkjff6-7kxs1-1 и осмысленным checked: для R-H27 — живой сценарий проверяет содержание промежуточных состояний панели (открытие, правые панели, Plan order/Actual events, Requirements фильтры/сортировка/действия без падения, Documents регистрация, возврат, axe 0, narrow 390=390), красный на прошлой версии mxxkiese-axrf8-1; для R-H30 — Owner status показывает девять ответов и явные Not measured/No forecast/Not recorded, Evidence по запросу. Передать expectedRevision, если требуется. Не менять сам кейс, продукт, профиль, :3080. Верни результат case_verify, revision и что не проверено.
