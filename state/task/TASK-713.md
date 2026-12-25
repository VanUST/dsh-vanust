---
id: TASK-713
kind: task
title: "R-H64 — TESTER: кейс маршрута архитектора Astra 6.3 xhigh"
status: done
revision: 7
createdAt: 2026-12-23T13:54:44.004Z
updatedAt: 2026-12-23T13:59:37.264Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикт R-H64, case_gate и что не проверено."
    done: false
boardId: task-my072dxs-rqvayk
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный вердикт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H64
reqIds: [R-H64]
resultEvidence: ["red my073tuc-msndm-1; green my073vm8-h271w-1", "case verified; covered AC-1..AC-3; case_gate ok", "proof R-H64 rev 269"]
resultSummary: "Кейс R-H64 написан и измерен: red по маршруту на прошлой копии, green на текущем дереве; вердикт записан."
role: TESTER
scope: [docs/cases/]
---

Написать независимый кейс R-H64 и измерить red/green: маршрут архитектора по умолчанию openai-codex/gpt-6.3-astra reasoningEffort xhigh; фолбэк qwen-plus/qwen4-max reasoningEffort high; значение в рабочем profile/cordis.patch.yml (effective composition). Проверить наблюдаемый профиль через prepareProfile/dump-config, не только grep; красный — на прошлой копии (например /tmp/h09-red-tree или копия до изменения) по маршруту, не по импорту. Записать кейс в docs/cases/h26-r64/ через case_record, reqId R-H64, linkedTaskId task-my0715m9-0fwa8t, covered AC-1..AC-3; после green записать вердикт R-H64 с taskId task-my0715m9-0fwa8t, проверить case_gate. Установленный профиль синхронизирует DEVOPS; :3080 не трогать. Не менять продукт, profile, state, analysis; временные файлы только /tmp. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикт, case_gate и что не проверено.
