---
id: TASK-669
kind: task
title: "ARCHITECT — разобрать падение R-H26 (fallback), качество доказательства R-H24 и связь R-H20"
status: done
revision: 7
createdAt: 2026-12-22T15:12:32.265Z
updatedAt: 2026-12-22T15:27:38.316Z
acceptance:
  - text: "Названы решения по R-H26, R-H24 и R-H20 с file:line, конкретными следующими шагами и тем, что требует владельца."
    done: false
boardId: task-mxyuemm2-59www1
nonScope: ["Не менять продукт, кейсы, docs, state, план и :3080; не выводить секреты", "Не переписывать историю доказательств; откат R-H24 только штатным способом"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [R-H26, R-H24, R-H20]
resultEvidence: ["TASK-669: решение по R-H26 (fallback сохраняется, ARCH-H-22), возврат R-H24 в planned (rev 176), trace R-H20 + task-mxx5jvrr-gqd2m1", "Повторные прогоны: rules.mjs mxyuqaf8-3sx0u-1, h08/handoff-live.mjs mxyuu048-1878c-1, h04 acceptance mxyuq8np-kvd0o-1", "analysis_intake prove -> rev 178: R-H20, R-H24, R-H26 proven"]
resultSummary: "Архитектор разобрал три находки: R-H26 — ожидание кейса H04 устарело относительно ARCH-H-22, продукт верен; R-H24 возвращён в planned как недостаточно доказанный переносом модели, настоящий драйвер — rules.mjs; R-H20 — в trace добавлена задача кейса task-mxx5jvrr-gqd2m1. После повторных прогонов все три доказаны (rev 178)."
role: ARCHITECT
scope: [docs/analysis/harness-evolution.json]
---

Рассмотреть три находки тестировщика и принять решение, ничего не меняя в продукте. (1) R-H26: кейс h04-polnaya-priemka-postoyannogo-arkhitektora-brifa-ask-repl падает на текущем дереве в docs/cases/h04-architect/route-panels.mjs:20 «the architect rule drops a configured fallback»; фактически normalizeConfig сохраняет fallback {provider: deepseek-official, model: deepseek-flash, reasoningEffort: max}. По ARCH-H-22 архитектор Qwen имеет fallback на Astra, поэтому старая проверка может противоречить действующему решению. Решить: неверен продукт или устарело ожидание кейса; если устарело — назвать точное новое ожидание и что должно быть исправлено в кейсе (TESTER), без подгонки под реализацию. (2) R-H24: доказательство записано через h02-perenos/h02-razdely (verdict R-H24, run mxyu9sy2-mvtyi-1), но тестировщик сообщает, что эти драйверы напрямую не проверяют согласование изменения архитектуры владельцем по формулировке R-H24 (они проверяют перенос модели H02). Решить: принять доказательство как достаточное или вернуть R-H24 в planned (сохранение истории) и назвать, какой кейс/драйвер должен проверить R-H24 AC-1 и AC-2 по-настоящему. (3) R-H20: кейс h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi verified на текущем дереве (run mxyuc06n-8dmi8-1, покрывает AC-1..AC-3), но его linkedTaskId = task-mxx5jvrr-gqd2m1 (TASK-553) отсутствует в trace R-H20; в trace есть только task-mxuamsln-nkowqq. Назвать корректный способ записать доказательство R-H20 (и при необходимости внести недостающую связь задачи в trace через analysis_upsert, если это разрешено архитектору и не искажает историю). Вернуть решения с file:line, конкретные следующие шаги и что требует владельца. Не менять продукт, кейсы, state, plan и :3080; запись анализа — только если это исправление трассировки/решение в рамках правил, иначе вернуть готовый текст.
