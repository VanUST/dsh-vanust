---
id: TASK-469
kind: task
title: "H03 — выяснить источник версии требования и измерение сборки"
status: done
revision: 6
createdAt: 2026-12-17T01:06:23.866Z
updatedAt: 2026-12-21T13:28:49.870Z
acceptance:
  - text: "Назван источник/вычисление версии требования и пригодный измеренный идентификатор сборки с точными file:line и ограничениями."
    done: false
  - text: "Названо, где гейт зависимой работы проверяет согласие владельца и что не передаётся/не проверяется в панели/команде подтверждения; ничего не изменено."
    done: false
boardId: task-mxquyztw-5ght1e
chore: true
choreReason: "Нужно выяснить существующие источники версии/сборки и гейт до исправлений H03 по ревью; это чтение, не реализация требования."
nonScope: ["Никаких правок файлов, состояния, статусов задач и записи анализа; только чтение и ответ", "Не перезапускать :3080; не выводить секреты и чужие переписки"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
resultEvidence: ["plugins/analysis/lib/analysis-basis.mjs:252-255, :272-276, :299-341 — сверки версии требования с действительностью нет; buildHash не сверяется с drift", "plugins/project-state/lib/core.mjs:137-150, state-service-views.mjs:106-112 — drift.running.profileHash/plugins; profileHash не покрывает node_modules/git HEAD", "plugins/analysis/lib/analysis-service-gates.mjs:193-210 — гейт не читает согласие владельца", "plugins/project-state-panel/src/store/commands.mjs:107-108, analysis-service-actions.mjs:72-75, :113 — expectedRev опционален; operationId отсутствует; analysis-document-intake.mjs:272-273 не сверяет хеш документа"]
resultSummary: "Только чтением выяснено: у требования нет отдельного поля version; запись анализа хранит общий rev, зеркало REQ — свой revision и criteriaHash; готового правила сверки scope[{requirementId,version}] нет. Сборка измеряется в state/views/index.json.drift.running (profileHash, plugins, pid/runId), но acceptance.buildHash с ним не сверяется, а profileHash не покрывает node_modules/git HEAD. Гейт зависимой работы читает только ready/наличие требований и не читает согласие владельца/productAcceptances. Панель передаёт expectedRev опционально, operationId не передаёт; сервер не требует expectedRev и не сверяет хеш документа при приёме. Файлы не менялись."
role: CONTEXT
scope: ["plugins/analysis/ — только чтение", "plugins/project-state/ — только чтение", "plugins/project-state-panel/ — только чтение", "plugins/orchestrator/ — только чтение", "plugins/taskboard/ — только чтение", "state/views/ — только чтение", "scripts/ — только чтение"]
---

Для исправлений H03 по ревью архитектора выясни чтением кода: (1) где хранится и как вычисляется действующая версия требования (revision записи анализа? revision зеркала REQ? поле version?); какой существующий helper/контракт можно использовать для сверки scope[{requirementId,version}] с действительностью; (2) как измеряется текущая сборка/версия работающего продукта (state/views/index.json, профиль, плагины, git head, дрейф): какой существующий измеренный идентификатор годится для buildHash и как его получить через сервис; можно ли им подтвердить, что принята именно проверенная сборка, или чего не хватает; (3) где гейт допускает начало зависимой работы и проверяет ли он выбор/согласие владельца (analysis-service-gates, оркестратор/taskboard?); (4) где панель и команда подтверждения передают expectedRev и operationId, и что сейчас не передаётся/не проверяется. Верни короткий отчёт с file:line и фактами, без правок и без перезапуска :3080.
