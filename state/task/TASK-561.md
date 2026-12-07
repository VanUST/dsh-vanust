---
id: TASK-561
kind: task
title: "Кейс приёмки: падение доказательства возвращает требование"
status: done
revision: 5
createdAt: 2026-11-29T16:45:49.987Z
updatedAt: 2026-11-29T16:54:04.251Z
boardId: task-mx22m35n-gr48cm
chore: true
choreReason: "Возврат требования в работу (R5) не может считаться доказанным без кейса с парой красный-зелёный на REQ-316."
nonScope: ["Не менять продуктовый код.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["Кейс TEST-138 a-fallen-proof-returns-the-same-requirement-to-work: verified, reqId REQ-316, criterionId R5, purpose acceptance, redFirst.", "Зелёный на текущем дереве: node --test panel-proof-return.test.mjs views.test.mjs → 14 pass, exit 0 (mx22n4tq-c10rn-1).", "Красный на дереве b109ab5 (до правки): 11 pass, 3 fail, exit 1 (mx22n2ar-t1u2v-1) — падают именно тесты возврата требования и полного заголовка.", "Ожидание взято из REQ-316 и строки R5 записи анализа, не из кода."]
resultSummary: "Кейс приёмки для возврата требования записан и измерен: красный на дереве до правки (3 падения, exit 1), зелёный на текущем (14 тестов, exit 0)."
role: TESTER
scope: [docs/cases/]
---

Запиши и измерь кейс приёмки для требования REQ-316: падение доказательства возвращает то же требование в работу. Поведение уже реализовано и покрыто тестами состояния и панели; нужен кейс с парой красный-зелёный. Сделай: (1) возьми тест-файлы plugins/project-state/test/panel-proof-return.test.mjs и views.test.mjs как драйвер; (2) сними красный на дереве до правки (родитель коммита батча) — требование не возвращается или причина не названа; (3) сними зелёный на текущем дереве; (4) запиши кейс приёмки с reqId REQ-316, criterionId на R5, redFirst, realism и точной командой. Верни: id кейса, оба прогона с кодами, статус кейса.
