---
id: TASK-820
kind: task
title: "Исправить три дефекта независимой приёмки: confirm, поздний отказ, общий AC-1"
status: done
revision: 6
createdAt: 2026-12-06T10:55:47.346Z
updatedAt: 2026-12-06T14:41:40.654Z
acceptance:
  - text: "Дефект 1: analysis_intake confirm с проверяемым document-основанием возвращает ok:true и не бросает ReferenceError; кейс osnovanie-… становится зелёным (exit 0)"
    done: false
  - text: "Дефект 2: после позднего измеренного отказа запись анализа остаётся читаемой (analysis_read без invalid_record), статус отказа отличим от контрольного и от сбоя до запуска; кейс nezavisimyy-… становится зелёным (exit 0)"
    done: false
  - text: "Дефект 3: общий AC-1 не отмечает покрытым чужое требование, даже если кейс назвал ещё и однозначный чужой критерий; кейс matritsa-… становится зелёным (exit 0)"
    done: false
  - text: "Каждый дефект воспроизведён до правки и получен зелёный после; приведены команды, id прогонов и коды возврата"
    done: false
  - text: "Прежние тесты analysis, taskboard, test-cases и project-state не ослаблены; тесты, чьё утверждение меняется контрактом, названы"
    done: false
boardId: task-mxbq643g-nq38jc
nonScope: ["docs/cases/ и драйверы тестировщика", "docs/ARCHITECTURE.md — карта уже приведена в соответствие", "plugins/orchestrator/ — по нему кейс зелёный", "Развёртывание и перезапуск"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-346, REQ-347, REQ-350]
resultEvidence: ["node docs/cases/drivers/t-accept-basis.mjs, t-accept-independence.mjs, t-accept-coverage.mjs: exit 0 после правки; прежние прогоны красные (mxbq3ev8-2jg26-1, mxbq3z1v-ve7v3-1, mxbq4k30-7p4ym-1, mxbq2ndh-6a7he-1)", "Живой analysis_upsert с source.kind:'document' принят (rev 24), authorityOf approved:true — дефект схемы и confirm закрыты на 0.1.46", "Живое закрытие task-mxbpixn8-pcwhum с двумя прогонами подтвердило R-3 и R-4 — правка recordEvidence работает в установленной сборке", "Кейс matritsa (run mxbxljuq-yqtf2-1) и nezavisimyy (mxby6vxq-w7ie7-1): exit 0"]
resultSummary: "Три дефекта приёмки исправлены в причине: confirm больше не падает (core определён), поздний отказ оставляет запись читаемой, общий AC-1 не связывает чужое требование. Четвёртый дефект (каталог поверхности как файл) исправлен и доказан прогонами."
role: BACKEND
scope: [plugins/analysis/, plugins/project-state/lib/coverage.mjs, plugins/project-state/test/]
---

Исправить три дефекта, найденные независимой приёмкой, и вернуть зелёные прогоны тех же кейсов. (1) Успешный analysis_intake confirm падает ReferenceError: core is not defined — подтверждение записывается и бросает. (2) recordEvidence пишет trace[].status='violated', которого нет в TRACE_STATUSES, поэтому после позднего измеренного отказа запись нечитаема; поздний отказ должен оставаться читаемым и отличимым от контрольного отказа и сбоя до запуска. (3) В матрице покрытия общий AC-1 отмечается покрытым у чужого требования, если кейс назвал ещё и однозначный чужой критерий; однозначное правило: идентификатор, объявленный многими парами, связью не служит. Каждый дефект воспроизвести до правки и получить зелёный после.
