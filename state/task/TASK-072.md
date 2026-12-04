---
id: TASK-072
kind: task
title: "C1 Что делает требование proven"
status: done
revision: 4
createdAt: 2026-12-03T20:26:59.915Z
updatedAt: 2026-12-03T20:31:15.831Z
boardId: task-mx809wnl-sup76d
chore: true
choreReason: "Нужно понять механизм, по которому требование становится proven, прежде чем сводить шесть требований долга."
nonScope: ["Ничего не менять", "Сервер не трогать"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: d5825485-25d1-4a06-81ad-5ddfd4bec829
preset: gatherer
resultEvidence: ["Отчёт C1: store.mjs:2345-2352 — proven только при ОДНОМ прогоне, покрывающем все текущие критерии, и redFirst у кейса", "store.mjs:347-353 — критерии позиционные AC-1…AC-n из acceptance; сопоставление по id, текст не сверяется", "store.mjs:108-125, 480 — register в SEMANTIC_FIELDS и нормализации; сырой файл совпадает с отпечатком, нормализованный нет → fingerprint_mismatch, recordEvidence :2386-2388 отказывает analysis_stale для четырёх записей", "store.mjs:2283, 2341 — coveredCriterionIds берётся из аргумента; dry-run с подложенным набором дал proven", "oracle: node -e с картой requirements (id, status, acceptance) — exit 0"]
resultSummary: "Разбор C1 ответил на вопрос и нашёл два дефекта. Механизм: требование становится proven только одним прогоном, покрывающим ВСЕ его критерии (позиционные AC-1…AC-n), при redFirst у кейса; частичные прогоны не складываются. Дефект 1: правка register в нормализации контрактов сломала отпечаток всех четырёх записей — любой close трассированной задачи отказывает analysis_stale. Дефект 2: coveredCriterionIds доказательства принимается на веру от вызывающего, что позволяет ложное proven. Оба переданы в F3."
role: CONTEXT
sessions:
  - sessionId: d5825485-25d1-4a06-81ad-5ddfd4bec829
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Ответить точно: что мешает шести требованиям стать proven и какой вызов это меняет.

Шесть требований в статусе `planned` при готовых прогонах: init-wave3 `W-2`, `W-3`; init-execution `EX-1`…`EX-4`. Их задачи закрыты с `resultRuns`, кейсы verified.

С цитатами `file:line`:
1. Условия, при которых `recordEvidence` ставит требованию `proven`: как `coveredCriterionIds` прогона сопоставляются с критериями требования (id, текст, хеш) и что бывает, когда кейс называет критерий задачи (`AC-1`), а не критерий требования.
2. Идентификаторы критериев каждого из шести требований (из `docs/analysis/*.json`).
3. Что нужно, чтобы закрыть долг: новый прогон с совпадающими criterionId, `waiver` владельца или иное.
4. Путь без правки требования: как записать `trace[].tasks[].evidence` валидно (обязательные поля) и кто вправе.

Ответ: механизм, точные условия, что делать для каждого из шести. Ничего не менять.
