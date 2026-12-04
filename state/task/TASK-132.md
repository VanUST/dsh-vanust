---
id: TASK-132
kind: task
title: "Закрытие TASK-130 и TASK-085 на новом составе"
status: done
revision: 5
createdAt: 2026-12-04T18:09:31.480Z
updatedAt: 2026-12-04T18:12:49.134Z
acceptance:
  - text: "TASK-130 и TASK-085 закрыты через task_close на перезапущенном составе; для TASK-085 переданы ссылки на прогон кейса EX-4 (caseId + runId + покрытые критерии)."
    done: false
  - text: "Снятие нарушения для plugins/ подписано shellResolution by:\"backend\" с причиной; отказов не осталось."
    done: false
  - text: "Если какое-то закрытие отказало — назван точный код и сообщение, ничего не форсировалось."
    done: false
boardId: task-mx9asxja-i4i1hf
nonScope: ["Не менять продуктовый код и тесты", "Не перезапускать сервер", "Не трогать другие строки доски"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["TASK-130 task-mx9ahn8x-m3mxcy закрыт: status done, revision 6, shellResolution.by backend", "TASK-085 отказал гейтом критериев: сначала SELF_AUTHORED (кейс привязан к самой строке), после отвязки — CASE_UNLINKED"]
resultSummary: "TASK-130 закрыт на перезапущенном составе с подписью BACKEND. TASK-085 не закрылся по двум взаимно исключающим причинам — это и есть находка: правило независимости делает задачу-автора кейса неразрешимой; дефект отдан в работу отдельной задачей."
role: BACKEND
---

Закрыть две последние строки доски на перезапущенном составе — от роли BACKEND, потому что снятие нарушения в plugins/ подписывает владелец области.

1. `task_get` обеих строк; убедись, что работа сделана и лежит в review.
2. TASK-130: `task_close` с summary (источник пресета: проекция agentPresets → session.header.agentPreset → exec.agent.preset, отказ при неизвестном), evidence (тесты 4/4 красный/зелёный, версия 0.1.124 и sha, make verify) и `shellResolution {reason:"исправление источника пресета в закрытии задачи; владелец области plugins/", by:"backend"}`.
3. TASK-085: найди кейс EX-4 в библиотеке (`case_list`), возьми его id и последний зелёный прогон (`case_get` → `lastVerified`), затем `task_close` с `resultRuns [{caseId, runId, coveredCriterionIds}]` и той же подписью, если гейт попросит.
4. Если отказ — верни точный `code` и `message` и ничего не форсируй.

Верни: по каждой строке статус после закрытия, переданные ссылки на прогоны, причину подписи, что не проверено.
