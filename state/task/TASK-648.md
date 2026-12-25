---
id: TASK-648
kind: task
title: "R-H57/R-H60/TESTER — независимый кейс: снимок без чтения всех файлов"
status: done
revision: 7
createdAt: 2026-12-22T13:30:01.052Z
updatedAt: 2026-12-24T10:27:02.833Z
acceptance:
  - text: "Названы red/green runId, замер времени/RSS, вывод/коды, case status/revision и что не проверено."
    done: false
boardId: task-mxyqqqcq-h9yzsv
nonScope: ["Не менять продукт, profile, state, docs (кроме docs/cases/), analysis и :3080; не выводить секреты", "Не создавать искусственную поломку; red на реальной прошлой реализации"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H57, R-H60]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h17-proof-guard/, docs/cases/]
---

По требованиям R-H57 (CPU) и R-H60 (OOM) написать независимый исполняемый кейс в docs/cases/h17-proof-guard/manifest.mjs. Проверить на временном git-репозитории с большим отслеживаемым бинарным файлом (например, 64–256 МБ): productManifest текущего plugins/proof-guard/lib/policy.mjs не читает содержимое чистых файлов в Node (время/RSS ограничены; чистый файл получает blob-хеш индекса), изменение крупного бинарного файла и уже грязного файла между pre/post обнаруживается manifestDiff; исключения и лимит сохранены; исходная старая логика на копии прошлой версии (base f447a0/24b1d004, productManifest с readFileSync+sha256) даёт red по времени/RSS или поведению. Записать кейс через case_record (reqId R-H60 или R-H57, linkedTaskId task-mxyqhde6-nvwqfv, criteria AC-1..AC-3, testPath, runCommand), измерить red на прошлой версии и green на текущей, покрыть AC-1..AC-3, записать verdict R-H57 и R-H60. Вернуть runId red/green, вывод/коды, замер времени/RSS, case revision/status, что не проверено; временные файлы только /tmp; продукт/profile/state/:3080 не менять.
