---
id: TASK-562
kind: task
title: "Обновить R-H50 и ARCH-H-22: одна сессия, смена главного чата при смене модели"
status: done
revision: 7
createdAt: 2026-12-21T11:11:34.433Z
updatedAt: 2026-12-21T12:21:30.674Z
acceptance:
  - text: "R-H50 и ARCH-H-22 отражают одну сессию и смену главного чата/архитектора при смене модели; цитата владельца в истории; запись ready/check ok."
    done: false
boardId: task-mxx6cw2k-zk9rjl
chore: true
choreReason: "Обновление требований и архитектурного решения по уточнению владельца."
nonScope: ["Не менять плагины, профиль, план, state, :3080", "Не удалять историю и другие требования"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

Обновить в docs/analysis/harness-evolution.json R-H50 и ARCH-H-22 по уточнению владельца: при смене модели архитектора сессия остаётся ТОЙ ЖЕ (новая сессия не создаётся); меняется главный чат сессии и главный архитектор на новую модель; переключение оркестратор/архитектор продолжает работать; фолбэк Astra↔Qwen4-Max high сохраняется; прежнее требование о непересечении контекстов и создании новой сессии заменяется этим уточнением. Сохрани дословную цитату владельца, source/acceptance, историю, fingerprint; отметь, что R-H48/R-H49 не меняются; проверь analysis_read/meta. Только docs/analysis/harness-evolution.json; не менять код, профиль, план, state, :3080.
