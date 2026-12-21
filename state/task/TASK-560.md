---
id: TASK-560
kind: task
title: "Зафиксировать ARCH-H-22: архитектор на Qwen4-Max high и раздельные сессии"
status: done
revision: 7
createdAt: 2026-12-21T11:04:53.824Z
updatedAt: 2026-12-21T12:21:18.662Z
acceptance:
  - text: "ARCH-H-22 записан с decision, rationale, alternatives, requirementIds; analysis_read/meta ready/check ok; история сохранена."
    done: false
boardId: task-mxx64apq-duqzaa
chore: true
choreReason: "Запись принятого владельцем архитектурного решения перед изменением маршрута архитектора."
nonScope: ["Не менять плагины, профиль, план, state, :3080", "Не удалять старые требования и историю"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [docs/analysis/harness-evolution.json]
---

Записать в docs/analysis/harness-evolution.json решение ARCH-H-22 по прямому указанию владельца: архитектор работает на qwen-plus/qwen4-max с reasoning high (new session); при недоступности Qwen — Astra xhigh в новой сессии; при недоступности Astra — Qwen4-Max high в новой сессии; контексты сессий Astra и Qwen никогда не пересекаются; выбор маршрута и создание новой сессии принадлежат оркестратору/role-model, in-session подмена для архитектора запрещена, чтобы не смешивать контекст; старая сессия сохраняется, но не переиспользуется при смене модели; владелец видит выбранную модель/фолбэк; обновить/дополнить rationale, альтернативы (вернуться к 288-й сессии Astra, смешивать контекст, молча подменять модель, не иметь фолбэка), requirementIds R-H48/R-H49/R-H50 и R-H26; сохранить fingerprint/history; analysis_read/meta. Только docs/analysis/harness-evolution.json; не менять код/профиль/state/:3080.
