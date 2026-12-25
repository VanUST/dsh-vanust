---
id: TASK-720
kind: task
title: "DEVOPS — собрать и установить B1–B4 без перезапуска :3080"
status: review
revision: 6
createdAt: 2026-12-23T14:32:47.705Z
updatedAt: 2026-12-23T14:41:36.632Z
acceptance:
  - text: "Названы установленные версии/пути, проверки, sha256, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my08fcgt-5xrr4b
nonScope: ["Не перезапускать :3080; не менять state/analysis/docs и ядро DSH", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-BUG-1, R-BUG-2, R-BUG-3, R-BUG-4, R-BUG-5]
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, plugins/, profile/cordis.patch.yml]
---

Собрать и установить в профиль /home/iustimov/.npm/dsh/profiles/web изменённые пакеты плагинов из рабочего дерева (B1/B2/B3/B4): analysis, proof-guard, taskboard, test-cases, orchestrator (последние версии с правками B1–B4); перенести правки профиля: analysis_upsert в allow-list orchestrator, case_repin в allow-list tester, route архитектора Astra 6.3 xhigh с fallback qwen4-max high (уже может быть). Проверить установленные пакеты/профиль, запустить доступные проверки (check-preset-configs, audit-preset-composition, check-role-table, schema-lint), убедиться, что новые версии загружаются prepareProfile; не перезапускать :3080; проверить PID/HTTP снаружи. Не менять state, analysis, docs, ядро DSH; не выводить секреты. Вернуть собранные версии/пути, команды/вывод/коды, sha256, состояние :3080 и когда перезагрузить.
