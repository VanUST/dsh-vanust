---
id: TASK-503
kind: task
title: "H05 — независимая приёмка риска, независимости и повтора"
status: done
revision: 8
createdAt: 2026-12-19T08:29:30.110Z
updatedAt: 2026-12-19T08:52:48.394Z
acceptance:
  - text: "Кейсы H05 покрывают AC-1/AC-2 и ключевые правила risk/independence/preparation/causeId/retry/R-H27; красный прогон exit 1 на копии без H05, зелёный exit 0, вердикты записаны, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxu5orrl-s5pm81
chore: true
choreReason: "Независимая приёмка H05; не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/]
---

Напиши независимые автоматические кейсы приёмки H05 (task-mxt5k62c-di7hbl, AC-1/AC-2) в docs/cases/h05-verification/: проверь (1) R-H12/R-H13/R-H14: объём проверок по риску, независимый результат у каждого кейса и версии, общая подготовка по preparationId не даёт общего успеха, causeId только при подтверждённом probe, affected[] с runId:null, case_retry/case-retry по causeId запускает только совпавшие версии и снимает только совпавшие checkId, несовпадение версии — новая версия полным набором, старые строки остаются с runId:null, одно расследование на causeId в задаче доски включая закрытую, повтор после восстановления; (2) R-H27: автоматизированный сценарный кейс требует промежуточные шаги и checks, неверное промежуточное состояние обнаруживается при верном конечном результате, одних снимков без checks недостаточно; (3) risk/independence: локальная правка и изменение контракта получают разную проверку, исполнитель не доказывает свою работу; каскад одного сбоя среды на 20 проверок без массового успеха и отдельный дефект не скрыт. Создай фикстуры/драйверы, запиши кейсы (purpose acceptance, automated, realismReviewedBy orchestrator, привяжи к task-mxt5k62c-di7hbl, покрытие AC-1/AC-2), измерь red на копии без H05 (revert H05-файлов к HEAD/базе, сохранив остальное) и green на текущем дереве, запиши case_verify для R-H12/R-H13/R-H14/R-H27 по реально покрытым требованиям и case_gate по H05. Продукт не меняй; верни пути, runId, вывод, коды возврата, case_gate и что не проверено.
