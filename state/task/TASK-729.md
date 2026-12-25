---
id: TASK-729
kind: task
title: "DEVOPS — завершить установку analysis, orchestrator, panel без перезапуска"
status: cancelled
revision: 4
createdAt: 2026-12-23T16:09:24.356Z
updatedAt: 2026-12-23T16:15:47.000Z
acceptance:
  - text: "Названы установленные версии/sha, проверки профиля и загрузки, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my0bvkqv-xi8vl7
chore: true
choreReason: "Установка последних исправлений в установленный профиль; без перезапуска."
nonScope: ["Не перезапускать :3080; не менять state/analysis/docs"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [R-H25, R-H46, R-H47]
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/]
---

Установленный профиль уже содержит три правки (default: architect; role-model.roles.orchestrator; task_wait в allow-list архитектора), но установленные пакеты старые: analysis 0.1.99 (без R-BUG-2), orchestrator 0.1.161 (без H12/B5), project-state-panel 0.1.157 (без R-H25). Собрать из рабочего дерева и установить analysis, orchestrator, project-state-panel с последними правками (назвать версии/tarball/sha), не перезаписывая профиль целиком; сохранить уже внесённые правки профиля и машинные отличия. Проверить установленный профиль: default architect; role-model для orchestrator; analysis_upsert, case_repin, task_wait у нужных ролей; маршрут архитектора Astra xhigh с fallback qwen4-max high; загрузка профиля через runProfile/prepareProfile без ошибок; check-preset-configs/audit/role-table/schema-lint. Не перезапускать :3080; проверить PID/HTTP снаружи; не менять state/analysis/docs и ядро DSH; не выводить секреты. Вернуть установленные версии/sha, команды/вывод/коды, состояние :3080 и когда перезагрузить.
