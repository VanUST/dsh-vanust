---
id: TASK-468
kind: task
title: "H02 — исправить находки ревью архитектора"
status: done
revision: 7
createdAt: 2026-12-17T01:02:51.000Z
updatedAt: 2026-12-18T13:18:22.070Z
acceptance:
  - text: "Разделы и зависимости двух инициатив с одинаковыми itemId не смешиваются; документ без поля связей сохраняет прежние связи, явная очистка работает."
    done: false
  - text: "Кейсы H02 и затронутые модульные тесты проходят; названы команды, вывод, коды возврата и непроверенное."
    done: false
boardId: task-mxquuoe4-ktwweb
chore: true
choreReason: "Исправление находок ревью H02 до зависимой реализации; это не новое требование, а дефект уже принятого пункта."
nonScope: ["Не менять docs/cases/, state/, docs/, запись анализа и требования", "Не перезапускать :3080; не запускать H03/H04; не выводить секреты"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["node docs/cases/h02-model/transition.mjs, model.mjs, compat.mjs → exit 0", "node --test plugins/project-state/test/*.test.mjs plugins/analysis/test/document-intake.test.mjs scripts/lib/plan/intake-links.test.mjs → tests 98, pass 98, fail 0, exit 0", "plugins/project-state/lib/views-plan-groups.mjs; scripts/lib/plan/intake.mjs; plugins/project-state/test/plan-v2.test.mjs; scripts/lib/plan/intake-links.test.mjs"]
resultSummary: "Исправлены обе находки ревью H02: разделы и зависимости группируются внутри recordId (derivedSectionsOf, dependencyReportOf), разбор документа различает отсутствие поля связей и явную очистку (links: []). Добавлены модульные тесты plan-v2.test.mjs и intake-links.test.mjs. Три кейса H02 и 98 модульных тестов прошли (exit 0)."
role: BACKEND
scope: [plugins/project-state/, scripts/lib/plan/]
---

Ревью архитектора H02 fail: 1) plugins/project-state/lib/views-plan-groups.mjs:4–18 — разделы объединяются только по названию, зависимости только по itemId; две инициативы с одинаковыми номерами пунктов смешиваются. Группировать разделы и разрешать зависимости внутри recordId (инициативы). 2) scripts/lib/plan/intake.mjs:232–252 и scripts/lib/plan/intake-plan.mjs:247–280 — при разборе документа отсутствие поля связей превращается в пустой список, и приём такого документа может удалить сохранённые связи; различать отсутствие поля и явную очистку. Исправь эти места в общем коде, добавь/обнови модульные тесты в plugins/project-state/test/ и scripts/ (в области), проверь кейсы docs/cases/h02-model/{transition,model,compat}.mjs и затронутые тесты; назови команды/вывод/коды возврата и что не проверено. Не меняй кейсы, docs, state и работающий :3080.
