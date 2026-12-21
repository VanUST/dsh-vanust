---
id: TASK-463
kind: task
title: "H03 — независимые кейсы прав, версий и согласия владельца"
status: done
revision: 11
createdAt: 2026-12-16T15:20:07.049Z
updatedAt: 2026-12-16T15:30:19.441Z
acceptance:
  - text: "Кейсы покрывают критерии задачи H03 AC-1/AC-2 и требования R-H04, R-H05, R-H06, R-H24; привязаны к task-mxqa10f6-3rod5q; у каждого автоматического кейса приёмки есть failsWhen, trigger, oracle, realism, realismReviewedBy=orchestrator, surfaceFiles, testPath, runCommand."
    done: false
  - text: "Драйверы проверяют старое окно согласования, сбой посередине/повтор, запрет самоподтверждения, итог владельца с версией и отказ переноса при смене сборки/объёма; продукт не изменён."
    done: false
boardId: task-mxqa1afk-ymiff5
chore: true
choreReason: "Нужны независимые кейсы приёмки H03 до реализации по порядку L2; это подготовка проверки, а не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md, HARNESS-PLAN.md", "Не перезапускать :3080; не менять задачу H03 и её статус; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["node docs/cases/h03-consent/rights.mjs → exit 1 (unknown key productAcceptances; ожидаемо до H03)", "node docs/cases/h03-consent/versions.mjs → exit 1 (то же)", "Кейсы h03-prava-i-soglasie-vladeltsa... (R-H04) и h03-versii-i-itog-vladeltsa... (R-H06) rev 2, coveredCriterionIds [AC-1, AC-2], linkedTaskId task-mxqa10f6-3rod5q"]
resultSummary: "До реализации H03 записан и расширен пакет из двух независимых автоматических кейсов приёмки под docs/cases/h03-consent/ (rights.mjs, versions.mjs, fixture.mjs). Оба привязаны к task-mxqa10f6-3rod5q, покрывают критерии R-H04, R-H05, R-H06, R-H24 AC-1/AC-2 и задачи H03 AC-1/AC-2, имеют обязательные поля и подпись realismReviewedBy orchestrator; на текущей версии падают на отсутствии productAcceptances (exit 1), продукт не менялся."
role: TESTER
scope: [docs/cases/]
---

До реализации H03 напиши независимые автоматические кейсы приёмки по требованиям R-H04, R-H05, R-H06, R-H24, пункту H03 и модели архитектора: авторство не даёт права согласия, новый документ без источника доступен для просмотра, но не для принятия; агент не может записать согласие; сравнение версий и устаревший просмотр не пишут согласие и показывают расхождение, прежняя запись сохранена; соседнее согласие действует; безопасный повтор после сбоя посередине не оставляет ложного согласия и дублей; отсутствие пункта не удаляет, отклонённый не оживает; прогоны и вердикт архитектора не означают приёмку владельцем; изменение сборки или согласованного объёма исключает перенос приёмки и сохраняет старую запись; итог владельца — отдельная неизменяемая запись с версией, объёмом, прогонами/вердиктом, ограничениями и возвратом; до выбора владельца зависимая работа не начинается. Кейсы привязать к task-mxqa10f6-3rod5q, покрыть критерии задачи H03 AC-1, AC-2, а также критерии требований AC-1/AC-2; писать под docs/cases/, без правки продукта; purpose acceptance, automated true, realismReviewedBy 'orchestrator' (оркестратор подтверждает реалистичность сценариев: старое окно согласования, сбой записи посередине, приёмка конкретной сборки), realismReviewedAt текущим ISO временем; обязательные поля failsWhen/trigger/oracle/realism, surfaceFiles, testPath, runCommand, checks, criterionId/coveredCriterionIds. Верни пути кейсов/драйверов, какие критерии покрыты, команды для red/green и что не удалось проверить.
