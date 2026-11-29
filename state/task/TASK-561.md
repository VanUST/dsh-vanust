---
id: TASK-561
kind: task
title: "Кейс приёмки: падение доказательства возвращает требование"
status: active
revision: 2
createdAt: 2026-11-29T16:45:49.987Z
updatedAt: 2026-11-29T16:45:50.176Z
boardId: task-mx22m35n-gr48cm
chore: true
choreReason: "Возврат требования в работу (R5) не может считаться доказанным без кейса с парой красный-зелёный на REQ-316."
nonScope: ["Не менять продуктовый код.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: TESTER
  sessionId: e3081072-4b62-40c3-857f-01ec790401ac
preset: tester
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: e3081072-4b62-40c3-857f-01ec790401ac
    label: TESTER
    role: TESTER
    status: active
---

Запиши и измерь кейс приёмки для требования REQ-316: падение доказательства возвращает то же требование в работу. Поведение уже реализовано и покрыто тестами состояния и панели; нужен кейс с парой красный-зелёный. Сделай: (1) возьми тест-файлы plugins/project-state/test/panel-proof-return.test.mjs и views.test.mjs как драйвер; (2) сними красный на дереве до правки (родитель коммита батча) — требование не возвращается или причина не названа; (3) сними зелёный на текущем дереве; (4) запиши кейс приёмки с reqId REQ-316, criterionId на R5, redFirst, realism и точной командой. Верни: id кейса, оба прогона с кодами, статус кейса.
