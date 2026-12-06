---
id: TASK-781
kind: task
title: "Чистка журнала state: аудит, закрытие устаревших требований, проекции"
status: done
revision: 5
createdAt: 2026-12-05T18:45:02.391Z
updatedAt: 2026-12-05T18:55:34.220Z
boardId: task-mxari9gu-4wlyu7
nonScope: ["docs/analysis/ — запись анализа принадлежит оркестратору, только чтение", "docs/cases/ и plugins/ — не менять", ".dsh/taskboard.json — доска уже очищена оркестратором", "Не коммитить и не пушить; не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
  sessionId: cc4811a9-7117-4434-ac05-875fd5a9c29d
preset: backend
reqIds: [REQ-345]
resultEvidence: [".tmp/state-cleanup.json: ok true; 9 кандидатов (REQ-226..230, 233..236) → rejected с причиной", "service.replay(): 6454 события, ok true, 0 mismatches", "service.verify(): 1230 находок до и после, новых кодов нет", "state/views/digest.md: REQ 333, открытых требований 5"]
resultSummary: "Журнал очищен без удаления истории: 9 требований мёртвой инициативы behaviour-only-cases закрыты статусом rejected с причиной; связанные REQ-225, REQ-231/232 и REQ-111..114 не тронуты. Пересборка журнала даёт 0 расхождений, проекции перегенерированы, открытых требований в видимом списке 5 вместо 14."
role: BACKEND
scope: [state/, .tmp/state-cleanup.mjs, .tmp/state-cleanup.json]
sessions:
  - sessionId: cc4811a9-7117-4434-ac05-875fd5a9c29d
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Провести аудит и максимальную чистку журнала проекта `state/`: закрыть с причиной требования, которые остались от исчезнувших записей анализа и на которые никто не ссылается, не удаляя историю; синхронизировать статусы TASK с уже очищенной доской; перегенерировать проекции и доказать, что повтор журнала проходит.
