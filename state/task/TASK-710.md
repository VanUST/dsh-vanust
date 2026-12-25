---
id: TASK-710
kind: task
title: "B1 — TESTER: независимый кейс реестра документов и записи анализа"
status: done
revision: 20
createdAt: 2026-12-23T13:49:24.742Z
updatedAt: 2026-12-23T15:20:54.302Z
acceptance:
  - text: "Названы red/green runId, вывод/коды, revision/status, вердикты, case_gate и что не проверено."
    done: false
boardId: task-my06vkee-o88dsi
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный красный; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-BUG-1, R-BUG-2]
resultEvidence: ["R-BUG-1 green my0a1a12-pw0l1-1; R-BUG-2 green my0a0xf9-h0r1q-1", "case_gate task-my06r7lf-gtmyec ok", "analysis proof R-BUG-1 rev 10; R-BUG-2 proof rev 30"]
resultSummary: "R-BUG-1 и R-BUG-2 измерены и подтверждены; вердикты записаны, оба требования доказаны."
role: TESTER
scope: [docs/cases/h26-b1/, docs/cases/]
---

Написать независимый кейс B1 (R-BUG-1/R-BUG-2) и измерить red/green. Проверить: R-BUG-1 AC-1 — proof-guard и проекция читают docs/INDEX.md одним парсером, путь в обратных кавычках зарегистрирован одинаково; AC-2 — зарегистрированный документ пишет только пресет-владелец, запись docs/analysis/*.json через write/edit отклоняется с указанием analysis_upsert. R-BUG-2 AC-1 — запись файла анализа проходит валидацию (превышение лимита не остаётся молча); AC-2 — сервисная запись (prove/close) не меняет семантический fingerprint, делегирование не получает ложный analysis_stale. Использовать наблюдаемое поведение реальных функций/сервиса; для красного — копия прошлой версии (например /tmp/h09-red-tree или копия до B1) с тем же драйвером, падение по поведению, не по импорту. Кейсы в docs/cases/h26-b1/ через case_record; reqId R-BUG-1 (и R-BUG-2) с coveredCriterionIds; linkedTaskId task-my06r7lf-gtmyec; после green записать вердикты R-BUG-1/R-BUG-2 с taskId task-my06r7lf-gtmyec, проверить case_gate. Не менять продукт, профиль, state, analysis и :3080; временные файлы только /tmp. Вернуть red/green runId, команды/вывод/коды, revision/status, вердикты, case_gate и что не проверено.
