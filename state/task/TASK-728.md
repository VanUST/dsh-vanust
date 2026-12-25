---
id: TASK-728
kind: task
title: "DEVOPS — установить R-H25, H12, B5 и свежий анализ без перезапуска"
status: review
revision: 6
createdAt: 2026-12-23T16:05:37.821Z
updatedAt: 2026-12-24T10:01:57.083Z
acceptance:
  - text: "Названы версии/tarball/sha, проверки, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my0bqpwy-apcss7
nonScope: ["Не перезапускать :3080; не менять state/analysis/docs и ядро DSH", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-H25, R-H46, R-H47, R-BUG-2]
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, plugins/, profile/cordis.patch.yml]
---

Собрать и установить в /home/iustimov/.npm/dsh/profiles/web изменённые пакеты из рабочего дерева: analysis (R-BUG-2: fingerprint не меняется при открытом статусе; version bump), orchestrator (H12 новый режим, B5 текст таймаута; version bump), project-state-panel (R-H25 адресный отказ; client.js пересобран; version bump). Перенести в установленный профиль точечно: default: architect; role-model роли orchestrator; task_wait в allow-list архитектора; сохранить уже установленные analysis_upsert/case_repin/маршрут Astra; не перезаписывать профиль целиком. Проверить установленный профиль и загрузку через runProfile/prepareProfile: default architect, route architect Astra xhigh fallback qwen4-max high, orchestrator role, 3 инструмента для дочернего оркестратора (если проверяется), proof-guard 0.1.20; check-preset-configs/audit/role-table/schema-lint. Не перезапускать :3080; проверить PID/HTTP снаружи; не менять state/analysis/docs и ядро DSH; не выводить секреты. Вернуть установленные версии/tarball/sha, команды/вывод/коды, состояние :3080 и когда перезагрузить.
