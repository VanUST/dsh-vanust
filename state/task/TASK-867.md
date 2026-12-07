---
id: TASK-867
kind: task
title: "Фикс приёма доказательства: допустимый прогон подтверждает требование или отказывает вслух"
status: done
revision: 6
createdAt: 2026-12-06T19:09:06.282Z
updatedAt: 2026-12-06T19:31:34.385Z
boardId: task-mxc7t2hk-l15eel
nonScope: ["Другие записи анализа не менять", "Кейс и драйвер не переписывать", "Живой сервер 3080 не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-355]
resultEvidence: ["node --test plugins/analysis/test/*.test.mjs — 41/41, exit 0", "Красный на прежней логике: 6 из 6 тестов падают, exit 1", "Живая запись: повторный proofRuns отказывает с кодом и не меняет запись"]
resultSummary: "Приём доказательства исправлен: допустимый прогон подтверждает требование одной ревизией, недопустимый отказывает с причиной."
role: BACKEND
scope: [plugins/analysis/]
---

Починить приём доказательства: проверенный независимый кейс и его прогон должны переводить требование в proven, а недопустимый — отказывать вслух.

Симптом: analysis_upsert child-wait-control rev 5 с proofRuns на R-1 и R-2 (case prervannoe-ozhidanie-zadachi-otvechaet-srazu-soobshchenie-uk, run mxc5xaq2-i65nq-1, task task-mxc5ie00-tds5es) вернул ok, но обе требования остались unverified, evidence не записано, отказа тоже не было. То же с task_close: закрытие с resultRuns прошло, R-1 остался unverified, в trace evidence появилась пометка (failed). Кейс при этом: case_gate без блокеров, 28/28 зелёный, redSource wrong-product.

Сделай:
1. Найди причину: почему допустимый прогон не принимается (criteriaHash требования против кейса, покрытие критериев, build/отпечаток, linkedTaskId, ревизия записи), и почему proofRuns в этом случае не отказывает, а молча ничего не пишет. Назови file:line.
2. Почини причину в plugins/analysis/: допустимый прогон пишет evidence и переводит требование в proven одной ревизией; недопустимый — отказ independent_evidence_required с причиной; молчаливого «ok без записи» быть не должно.
3. Тест: (а) допустимая пара кейс+прогон → proven и evidence; (б) недоступный/независимый-не-тот прогон → отказ с кодом; (в) старый код на этих тестах красный.
4. Докажи на живой записи: повтори analysis_upsert с теми же proofRuns для child-wait-control и покажи, что R-1 и R-2 стали proven с evidence (запись можно править — это её владелец).
5. Прогони node --test \"plugins/analysis/test/*.test.mjs\" (или соответствующий набор) и приведи вывод и код возврата.
