---
id: TASK-779
kind: task
title: "Инвентаризация журнала state для чистки"
status: cancelled
revision: 5
createdAt: 2026-12-05T18:37:42.447Z
updatedAt: 2026-12-05T20:16:40.478Z
acceptance:
  - text: "`.tmp/state-audit.json` — валидный JSON, все числа воспроизводимы одной командой `node` из корня; сумма по группам равна общему числу строк"
    done: false
  - text: "Ответ называет: (1) 11 живых инициатив и их требования; (2) REQ, чья инициатива отсутствует в docs/analysis, с числом по статусам и до 10 примерами id+title; (3) REQ без analysisRef; (4) REQ, на которые не ссылается ни одна TASK/TEST/DECISION; (5) TASK по статусам, без boardId и с boardId, которого нет на доске; (6) TEST без reqId и с несуществующим reqId; (7) дубли заголовков REQ (нормализованных) с примерами; (8) строки доски open/review старше 7 дней (id, title, chatId, статус, дата)"
    done: false
  - text: "Ни один файл вне `.tmp/state-audit.json` не изменён: `git status --short` до и после совпадает (кроме .tmp, если он не игнорируется)"
    done: false
  - text: "Процитирована команда, которой получены числа, и её код возврата"
    done: false
boardId: task-mxar8tkb-5kggrb
chore: true
choreReason: "Владелец просит аудит замусоренного журнала state: нужны точные числа и списки кандидатов до любой правки, отдельным read-only проходом."
nonScope: ["Не писать и не удалять ничего в state/, docs/, .dsh/", "Не менять код плагинов и тесты", "Не закрывать и не отменять задачи", "Не чинить найденное — только назвать"]
owner:
  kind: agent
  label: CONTEXT
preset: gatherer
role: CONTEXT
scope: ["state/ — чтение", ".dsh/taskboard.json — чтение", "docs/analysis/ — чтение", "docs/cases/ — чтение", ".tmp/state-audit.json — только этот файл-артефакт"]
---

Прочитать журнал проекта `state/` и таскборд и вернуть точную инвентаризацию для решения о чистке: что живо, что осиротело, что дублируется. Ничего не менять в `state/`, `docs/`, `.dsh/`.
