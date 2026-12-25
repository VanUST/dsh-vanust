---
id: TASK-711
kind: task
title: "R-H64 — маршрут архитектора по умолчанию Astra 6.3 xhigh"
status: done
revision: 5
createdAt: 2026-12-23T13:53:45.655Z
updatedAt: 2026-12-23T13:58:15.411Z
acceptance:
  - text: "Архитектор по умолчанию — openai-codex/gpt-6.3-astra xhigh; фолбэк — qwen-plus/qwen4-max high; проверка эффективной композиции показывает это."
    done: false
boardId: task-my0715m9-0fwa8t
nonScope: ["Не менять установленный профиль и :3080", "Не менять другие маршруты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H64
reqIds: [R-H64]
resultEvidence: ["role-model architect: astra xhigh, fallback qwen4-max high", "installed profile sha256 8d744ec2cc55…; check-preset-configs/audit/role-table/schema-lint exit 0", "R-H64 case green my073vm8-h271w-1; proof rev 269"]
resultSummary: "Маршрут архитектора по умолчанию переведён на openai-codex/gpt-6.3-astra xhigh, фолбэк qwen-plus/qwen4-max high; R-H64 доказан. Рабочий и установленный профиль синхронизированы."
role: BACKEND
scope: [profile/cordis.patch.yml]
---

Перевести маршрут архитектора по умолчанию на openai-codex/gpt-6.3-astra с reasoningEffort xhigh; фолбэк — qwen-plus/qwen4-max с high. Изменить рабочую копию profile/cordis.patch.yml (role-model architect). Установленный профиль синхронизировать отдельным DEVOPS-шагом; :3080 не перезапускать. Проверить эффективную композицию профиля (dump-config/проверка role-model) и вернуть diff/команды/вывод. Требование R-H64 в harness-evolution.
