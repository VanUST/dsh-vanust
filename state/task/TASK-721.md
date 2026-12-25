---
id: TASK-721
kind: task
title: "DEVOPS — пересобрать и установить proof-guard 0.1.19 с исправленным импортом"
status: done
revision: 7
createdAt: 2026-12-23T14:41:05.391Z
updatedAt: 2026-12-24T10:30:33.915Z
acceptance:
  - text: "Названы версия/tarball/sha, загрузка профиля без ошибок, проверки, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my08q05m-7q2lne
nonScope: ["Не перезапускать :3080; не менять state/analysis/docs и ядро DSH", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-BUG-1, R-BUG-2]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, plugins/proof-guard/]
---

Пересобрать @cc/dsh-proof-guard из plugins/proof-guard (BACKEND заменил createRequire на top-level await import для docs-registry.mjs и host-kit), установить в /home/iustimov/.npm/dsh/profiles/web вместо откатанного 0.1.18. Проверить загрузку профиля через runProfile/эквивалент: proof-guard активируется, warning 1 entry did not activate отсутствует, ошибок ERR_REQUIRE_ESM_RACE_CONDITION нет; check-preset-configs/audit-preset-composition/check-role-table/schema-lint; diff tarball/установленный. Не перезапускать :3080; проверить PID/HTTP снаружи; не менять state/analysis/docs и ядро DSH; не выводить секреты. Вернуть версию/tarball/sha, команды/вывод/коды, состояние :3080 и когда перезагрузить.
