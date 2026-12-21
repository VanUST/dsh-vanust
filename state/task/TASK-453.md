---
id: TASK-453
kind: task
title: "H02 — независимые кейсы модели проекта и перехода"
status: done
revision: 8
createdAt: 2026-12-16T14:52:35.194Z
updatedAt: 2026-12-16T15:03:24.706Z
acceptance:
  - text: "Кейсы покрывают критерии H02 AC-1, AC-2, AC-3 и привязаны к task-mxq90v1n-a7psr2; каждый автоматический кейс приёмки имеет failsWhen, trigger, oracle, realism, подпись realismReviewedBy=orchestrator, surfaceFiles, testPath и runCommand."
    done: false
  - text: "Драйверы проверяют перенос/повтор/возврат на копии старого проекта, разделы/зависимости/цикл/пустой план и правила совместимого чтения без записи; продукт не изменён."
    done: false
boardId: task-mxq91w1m-se5i0o
chore: true
choreReason: "Нужны независимые кейсы приёмки H02 до реализации по порядку L2; это подготовка проверки, а не реализация требования."
nonScope: ["Не менять код продукта, плагины, профиль, HARNESS-PLAN.md, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json, state/", "Не перезапускать :3080; не менять задачу H02 и её статус; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["node docs/cases/h02-model/transition.mjs → exit 1 (section/dependsOn не переносятся)", "node docs/cases/h02-model/model.mjs → exit 1 (проекция теряет section)", "node docs/cases/h02-model/compat.mjs → exit 1 (пункт без status становится approved)", "docs/cases/h02-model/{transition.mjs,model.mjs,compat.mjs,fixture.mjs}; кейсы TEST-058/059/060 созданы"]
resultSummary: "До реализации H02 записан пакет из трёх независимых автоматических кейсов приёмки под docs/cases/h02-model/ (перенос/повтор/возврат, разделы/порядок/зависимости/цикл/пустой план, совместимое чтение и отказы). Все три привязаны к task-mxq90v1n-a7psr2, имеют purpose acceptance, automated, realismReviewedBy orchestrator, surfaceFiles, testPath, runCommand и обязательные поля; текущая реализация падает на ожидаемых утверждениях (exit 1), продукт не менялся."
role: TESTER
scope: [docs/cases/]
---

До реализации H02 написать независимые автоматические кейсы приёмки по требованиям R-H02, R-H07, R-H24, пункту H02 и принятой архитектором модели: перенос на копии сохраняет идентификаторы/ссылки/историю, повтор без дублей, возврат восстанавливает; разделы section и пункты, порядок order отдельно от dependsOn, 5 и 50 требований без дублей, цикл показан, пустой план не подменяется инициативой; старый формат без полей читается без записи, отсутствие пункта не удаляет, отклонённый не оживает, статус без поля не одобряет, предварительный перенос до подтверждения владельца ничего не пишет. Кейсы link на task-mxq90v1n-a7psr2, покрывают AC-1/AC-2/AC-3, пишутся под docs/cases/, без правки продукта; purpose acceptance, automated, realismReviewedBy orchestrator (оркестратор подтверждает реалистичность сценариев).
