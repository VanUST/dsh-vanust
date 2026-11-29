---
id: TASK-547
kind: task
title: "Кейсы без требования: привязать, пометить или снять"
status: done
revision: 4
createdAt: 2026-11-29T12:56:28.417Z
updatedAt: 2026-11-29T12:59:13.529Z
boardId: task-mx1uf4g2-m3f7o6
chore: true
choreReason: "Критик посчитал: 54 кейса из 122 не привязаны к требованию, то есть выглядят доказательством, но ничего не закрывают."
nonScope: ["Не менять продукт и драйверы.", "Не создавать новые требования."]
owner:
  kind: agent
  label: TESTER
  sessionId: e3081072-4b62-40c3-857f-01ec790401ac
preset: tester
resultEvidence: ["Перепись: 54 кейса без reqId, из них 6 уже deprecated/superseded — решать надо по 48. Авторы: orchestrator 41, backend 5, ux 4, agent 4.", "Ни одна правка не применилась: 15 вызовов case_update отклонены AUTHOR_ONLY (перепривязка, смена purpose и снятие доступны автору кейса или человеку, не тестировщику); REVISION_CONFLICT на первой партии исправлен по актуальным ревизиям, отказ остался тем же.", "Карта готова для 27 кейсов: a-child-session-serves-one-task→REQ-257, analysis-rejects-unknown-nested-fields→REQ-002, analysis-reports-all-validation-errors→REQ-003, data-ownership-has-one-canonical-source→REQ-004, design-map-arrows-follow-a-dragged-node→REQ-022, design-map-human-edits-labels-through-the-model→REQ-026, design-map-panel-readable-in-dark-theme→REQ-025, design-map-legend-reflects-recoloured-nodes→REQ-047, the-architect-role-defaults-to-gpt-6-2-sol→REQ-141, specialists-read-files-wit", "Остальные 21 требуют решения автора: purpose implementation или снятие с причиной; придумывать требования запрещено."]
resultSummary: "Кейсы без требования переписаны и карта привязок готова для 27 из них, но применить её нечем: библиотека разрешает правку только автору кейса, а у оркестратора — автора 41 кейса — в инструментах нет ни перепривязки, ни снятия."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: e3081072-4b62-40c3-857f-01ec790401ac
    label: TESTER
    role: TESTER
    status: sleeping
---

Разбери 54 кейса без привязки к требованию. Сейчас в библиотеке 122 кейса, у 54 нет reqId — они выглядят доказательством, но не закрывают ни одного обязательства. Пройди их по списку и для каждого прими одно решение: привязать к существующему требованию, которое он доказывает (посмотри state/req и docs/analysis), либо перевести в проверку исполнителя (purpose implementation), если это тест реализации, либо снять как устаревший с причиной. Верни: таблицу три-в-одном (привязано / исполнительское / снято), список снятых с причинами, и сколько кейсов осталось без привязки.
