---
id: TASK-454
kind: task
title: "H02 — исправить кейс compat и измерить red/green трёх кейсов"
status: done
revision: 8
createdAt: 2026-12-16T15:03:01.777Z
updatedAt: 2026-12-16T15:12:18.684Z
acceptance:
  - text: "compat.mjs исправлен только при доказанном противоречии требованиям/плану; три кейса имеют измеренные red (прежняя версия, exit 1) и green (текущее дерево, exit 0) с case_run и case_verify."
    done: false
  - text: "Данные baseline/other кейсы не менялись; продукт не изменён."
    done: false
boardId: task-mxq9fbh6-x54lv5
chore: true
choreReason: "Исправление независимого кейса и измерение красного/зелёного прогонов после реализации H02; это приёмка, а не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md, HARNESS-PLAN.md", "Не перезапускать :3080; не менять статус задачи H02; не менять требования R-H01–R-H24", "Не выводить секреты и чужие переписки"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red: /tmp/h02-red-mxq9fbh6 (база 0b06be3 + драйверы), case_run runId mxq9gxyb-j8gk8-1, mxq9h004-0dtfa-1, mxq9h1ec-s69pf-1 — exit 1", "green: case_run runId mxq9h5yp-ciipu-1 (transition), mxq9hard-nd5by-1 (model), mxq9hc2g-slxml-1 (compat) — exit 0", "case_verify: R-H02 → mxq9h5yp-ciipu-1, R-H07 → mxq9hard-nd5by-1, R-H24 → mxq9hc2g-slxml-1; роль tester"]
resultSummary: "Дефект compat.mjs подтверждён и исправлен (только строки кейса, ожидания продукта не менялись). Все три кейса H02 измерены: red на копии прежней версии exit 1, green в рабочем дереве exit 0; вердикты R-H02, R-H07, R-H24 записаны через case_verify. Продукт, требования и запись анализа не менялись."
role: TESTER
scope: [docs/cases/]
---

Проверь замечание BACKEND о docs/cases/h02-model/compat.mjs:89,91,96: кейс ждёт неизменённый пункт в removed и читает keep.row.id, хотя keep — строка. Реши по требованиям R-H24/R-H02 и плану, дефект ли это кейса; если да — исправь только compat.mjs (не подгоняя под реализацию), не меняя продукт. Затем измерь независимую приёмку всех трёх кейсов H02: создай в /tmp копию прежней версии (база 0b06be3 + текущие драйверы docs/cases/h02-model) и прогони case_run red (redSource wrong-product, cwd копии, exit 1), затем case_run green в рабочем дереве (exit 0) для transition.mjs, model.mjs, compat.mjs. Запиши вердикты требований (case_verify) для R-H02, R-H07, R-H24 по зелёным прогонам; не меняй требования и запись анализа. Не перезапускай :3080.
