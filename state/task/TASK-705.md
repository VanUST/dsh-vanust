---
id: TASK-705
kind: task
title: "Установить Qwen-правки профиля без перезапуска :3080"
status: done
revision: 7
createdAt: 2026-12-23T12:51:58.817Z
updatedAt: 2026-12-23T13:54:35.914Z
acceptance:
  - text: "Названы перенесённые правки, проверки, состояние :3080 и что не проверено."
    done: false
boardId: task-my04tpfn-pqzhuc
chore: true
choreReason: "Установка Qwen-правок профиля в установленный профиль по запросу владельца; без перезапуска сервера."
nonScope: ["Не перезапускать и не останавливать :3080; не менять текущую сессию", "Не менять state, docs, analysis, cases, плагины и ядро; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/check-preset-configs.mjs --profile /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml: exit 0, 137 validated, 5 unverifiable, 0 refused (DEVOPS TASK-705)", "installed profile sha256 46568f07ec55e6c8609789a0be8d7e844b71afd24d4b7f395e8701d03e63fa39 matches source; read-back checks reasoningHigh/qwenAllowed/presetStandard/qwenThreshold true", ":3080 PID 2162516, HTTP 401 before and after; not restarted by DEVOPS"]
resultSummary: "Qwen-правки перенесены точечно в установленный профиль; :3080 не перезапускался. Установленный profile/cordis.patch.yml содержит qwen-plus.reasoning=high, qwen3.8-max/flash high в reasoningEfforts, три qwen-маршрута в allowedModels и preset-standard с thresholdRatio 0.5; проверено чтением установленного файла и предыдущими проверками DEVOPS (check-preset-configs/audit-preset-composition/check-role-table/schema-lint exit 0)."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, profile/cordis.patch.yml]
---

В рабочем profile/cordis.patch.yml сделаны Qwen-правки (R-H48/R-H49/R-H51): qwen-plus.reasoning high, у qwen3.8-max/flash добавлен high, qwen-plus модели в subagent-model-selection-settings.allowedModels, и добавлен override preset-standard с modelPolicies thresholdRatio 0.5 для трёх Qwen-моделей. Установленный профиль /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml этих правок не содержит (reasoning всё ещё xhigh, нет preset-standard override). Перенести ровно эти Qwen-правки в установленный профиль, сохранив его существующие машинные отличия; не перезаписывать установленный профиль целиком устаревшей или другой версией. Проверить установленный профиль: qwen-plus reasoning high, high в reasoningEfforts у qwen3.8-max/flash, три qwen-маршрута в allowedModels, preset-standard/modelPolicies 0.5; прогнать доступные проверки профиля/эффективной композиции (check-preset-configs, audit-preset-composition, check-role-table, schema-lint), при необходимости node bin.js --profile web --dump-config без остановки сервера. Не перезапускать :3080; проверить PID/HTTP снаружи. Не менять state, docs, analysis, cases, плагины и ядро. Вернуть diff/что перенесено, команды/вывод/коды, состояние :3080 и что не проверено; сказать, когда перезагрузить для загрузки Qwen-правок.
