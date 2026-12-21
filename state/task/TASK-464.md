---
id: TASK-464
kind: task
title: "H03 — исправить фикстуру кейсов согласия"
status: done
revision: 8
createdAt: 2026-12-16T15:29:50.599Z
updatedAt: 2026-12-16T15:32:17.101Z
acceptance:
  - text: "Фикстура строит допустимую запись анализа без прямого обхода отпечатка/схемы; оба кейса H03 запускаются и либо проходят, либо падают на реальном поведении продукта с точным отказом."
    done: false
  - text: "Продукт не изменён; возвращены команды, вывод и коды возврата."
    done: false
boardId: task-mxqadkzb-v6zej5
chore: true
choreReason: "Исправление фикстуры независимых кейсов H03 после сигнала BACKEND; это приёмка, а не реализация требования."
nonScope: ["Не менять продукт, плагины, scripts/, state/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md", "Не перезапускать :3080; не менять статус H03; не ослаблять правила записи анализа; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["node docs/cases/h03-consent/rights.mjs → exit 0, ok true, check h03-rights", "node docs/cases/h03-consent/versions.mjs → exit 0, ok true, check h03-versions", "Продукт, requirements, state/ не менялись; :3080 не перезапускался"]
resultSummary: "Фикстура и драйверы H03 исправлены: запись анализа создаётся публичным upsert с полной валидной трассой/обязательными разделами; оба кейса проходят на текущем дереве (rights.mjs exit 0, versions.mjs exit 0), инварианты продукта не ослаблены; продукт не менялся."
role: TESTER
scope: [docs/cases/]
---

BACKEND реализовал основную часть H03, но оба кейса-оракул падают на фикстуре: docs/cases/h03-consent/fixture.mjs:37 пишет задачи трассы с полями {id,title,status}, валидатор требует taskId и отвергает id/title/status; :38 ставит status ready без businessOutcome/process/architecture/sizing/contractImpact и связей трассы; :39 пишет файл напрямую с пустым отпечатком после изменения требований/трассы; rights.mjs:26 ждёт task.status === 'done' у задачи трассы, хотя в схеме задачи трассы поля status нет. Исправь фикстуру и права/версии так, чтобы они строили допустимую запись через публичный upsert или полную валидную запись с корректной трассой, отпечатком и обязательными полями, не ослабляя инварианты продукта; не меняй продукт. Перезапусти node docs/cases/h03-consent/rights.mjs и versions.mjs, верни вывод/коды возврата и что осталось проблемой продукта.
