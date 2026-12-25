---
id: TASK-712
kind: task
title: "DEVOPS — синхронизировать маршрут архитектора и analysis_upsert в установленный профиль"
status: done
revision: 7
createdAt: 2026-12-23T13:54:07.160Z
updatedAt: 2026-12-23T14:33:15.875Z
acceptance:
  - text: "Названы перенесённые правки, проверки, sha256, состояние :3080 и когда перезагрузить."
    done: false
boardId: task-my071m6h-t8x3qq
chore: true
choreReason: "Синхронизация точечных правок профиля в установленный профиль; без перезапуска."
nonScope: ["Не перезапускать :3080; не менять продукт/state/analysis/docs", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["installed profile sha256 8d744ec2cc55…; check-preset-configs 137/5/0, audit, role-table, schema-lint exit 0", "dump-config: architect openai-codex/gpt-6.3-astra xhigh, fallback qwen-plus/qwen4-max high; analysis_upsert у orchestrator", ":3080 PID 3059531, HTTP 401; restart required to load"]
resultSummary: "Две точечные правки перенесены в установленный профиль: маршрут архитектора Astra xhigh с фолбэком Qwen4-Max high и analysis_upsert в allow-list orchestrator; :3080 не перезапускался."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, profile/cordis.patch.yml]
---

Синхронизировать в установленный профиль /home/iustimov/.npm/dsh/profiles/web/cordis.patch.yml две точечные правки из рабочей копии profile/cordis.patch.yml, сохранив остальные машинные отличия: (1) role-model architect: primary openai-codex/gpt-6.3-astra, reasoningEffort xhigh; fallback qwen-plus/qwen4-max, reasoningEffort high; (2) analysis_upsert добавлен в allow-list роли orchestrator (B1). Не перезаписывать профиль целиком; не перезапускать :3080; проверить установленный профиль и эффективную композицию (dump-config/prepareProfile) — route архитектора и наличие analysis_upsert у orchestrator; прогнать доступные проверки профиля (check-preset-configs, audit-preset-composition, check-role-table, schema-lint). Не менять state, analysis, docs, плагины и ядро. Вернуть diff/что перенесено, команды/вывод/коды, sha256, состояние :3080 и когда перезагрузить.
