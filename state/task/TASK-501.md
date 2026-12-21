---
id: TASK-501
kind: task
title: "H04 — независимая приёмка прямого диалога и постоянного архитектора"
status: done
revision: 8
createdAt: 2026-12-18T16:31:50.319Z
updatedAt: 2026-12-19T08:30:03.324Z
acceptance:
  - text: "Кейсы H04 покрывают AC-1/AC-2 и ключевые правила постоянного архитектора/двух панелей/брифа/ask-reply/устаревшего ответа/запрета fallback; красный прогон exit 1 на копии без H04, зелёный exit 0, вердикты записаны, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxt7h7k2-p3dviv
chore: true
choreReason: "Независимая приёмка H04; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h04-red-architect: mxt7u4zu-bag7j-1, mxt7u6im-5b47g-1, mxt7u7yj-ye0bq-3 — exit 1", "green: mxt7uc0n-x37mn-1 (permanent), mxt7udf2-j6w4u-1 (ask-reply), mxt7uetg-a52jn-1 (route-panels) — exit 0", "case_gate task-mxt4gsg2-3nin3y → ok true, blockers [], drift null, checked 66", "docs/cases/h04-architect/{harness,permanent,ask-reply,route-panels}.mjs"]
resultSummary: "Написаны три независимых автоматических кейса H04: permanent (постоянный архитектор и бриф), ask-reply (дословный вопрос/ответ, один открытый вопрос, повтор messageId, waitUntil, устаревший снимок), route-panels (xhigh без fallback, отказ чужого маршрута, занятость, две панели). Красные exit 1 на копии без H04, зелёные exit 0, вердикты записаны, case_gate ok без блокеров."
role: TESTER
scope: [docs/cases/]
---

Напиши независимые автоматические кейсы приёмки H04 (task-mxt4gsg2-3nin3y, AC-1/AC-2) в docs/cases/h04-architect/: (1) постоянный архитектор чата один, возражение/блокер возвращаются тому же архитектору, ответ к устаревшей версии отклонён architect_answer_stale, бриф содержит вопрос, версию, варианты, ссылки, результат, границы свободного решения, что не дублировать, отрицательный пример, проверку и возврат; (2) две переключаемые панели оркестратор/архитектор в заголовке чата открывают родные ленты, архитектор дочерняя сессия без управления исполнением; (3) /architect ask/read и tool ask/reply: вопрос и полный ответ дословно, один открытый вопрос, повтор messageId без дубля, waitUntil и просрочка как отметка, неполный бриф отказ; (4) запрет автоматического fallback архитектора (deepseek-flash не выбирается), xhigh маршрут, отказ architect_route_mismatch, architect_busy при занятости. Создай флоу фикстуры/драйверы, запиши кейсы (purpose acceptance, automated, realismReviewedBy orchestrator, task-mxqa? — привяжи к task-mxt4gsg2-3nin3y, покрытие AC-1/AC-2), измерь red на копии без H04 (revert H04-файлов к HEAD/базе, сохранив остальное) и green на текущем дереве, запиши case_verify для R-H03/R-H08/R-H09/R-H10/R-H11/R-H26 по тем требованиям, которые реально покрыты, и case_gate по H04. Продукт не меняй; верни пути, runId, вывод, коды возврата, case_gate и что не проверено.
