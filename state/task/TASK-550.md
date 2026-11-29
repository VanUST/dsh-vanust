---
id: TASK-550
kind: task
title: "Убрать у оркестратора снятие кейсов"
status: active
revision: 9
createdAt: 2026-11-29T13:05:57.067Z
updatedAt: 2026-11-29T13:14:49.218Z
boardId: task-mx1urbe5-gvbw9l
chore: true
choreReason: "Оркестратор получил снятие кейсов (case_deprecate), хотя снятие — полномочие владельца библиотеки; автор с глаголом снятия может убрать неудобное доказательство."
nonScope: ["Не менять данные чужих кейсов.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
scope: [plugins/test-cases/test-cases.mjs, plugins/test-cases/README.md, profile/cordis.patch.yml, docs/cases/]
sessions:
  - sessionId: cb9ebcbb-b716-4ef9-a4b0-21f5da23a770
    label: BACKEND
    role: BACKEND
    status: active
---

Убери у оркестратора снятие кейсов, оставив только правку своих. Сейчас ему выданы case_update и case_deprecate. Снятие — полномочие владельца библиотеки (тестировщика), а не автора: с этим глаголом автор убирает неудобное доказательство. Сделай: (1) убери case_deprecate из карты ролей, строки README и allow-листа профиля; (2) case_update оставь; (3) приведи кейс orkestrator-pravit-tolko-svoi-keysy к новому списку и перепрогони; (4) приложи check-role-table, набор test-cases и фактический список зарегистрированных глаголов. Верни: что изменено, коды проверок, список глаголов.
