---
id: TASK-756
kind: task
title: "Уборка артефакта прогона из живого журнала"
status: done
revision: 5
createdAt: 2026-12-04T19:00:14.729Z
updatedAt: 2026-12-04T19:01:02.926Z
acceptance:
  - text: "Три файла удалены: state/task/TASK-154.md, state/task/TASK-155.md, state/req/REQ-023.md; события журнала не тронуты."
    done: false
  - text: "state/views перегенерированы; в состоянии нет открытых строк «Base task», долг не вырос."
    done: false
  - text: "make verify зелёный; удаление названо с причиной в отчёте."
    done: false
boardId: task-mx9cm5av-uasfe7
nonScope: ["Не удалять другие строки и события", "Не менять код и правила", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-343]
resultEvidence: ["Удалены state/task/TASK-154.md, state/task/TASK-155.md, state/req/REQ-023.md: title «Base task»/«Base requirement», boardId board-base, без чата и владельца", "После перегенерации: задач 158 → 156, файлов с «Base task» 0, долг остался 1, drift unknown", "state/events.jsonl не редактировался (sha256 09aa17a6…); удаление — rm трёх файлов плюс regenerateViews", "make verify 22/22 exit 0"]
resultSummary: "Артефакт прогона убран из живого журнала: три файла удалены с записью причины, проекции перегенерированы, открытых строк «Base task» больше нет, долг не вырос. События журнала не переписывались."
role: BACKEND
scope: [state/task/TASK-154.md, state/task/TASK-155.md, state/req/REQ-023.md]
---

Убрать из живого журнала артефакт прогона proof-скрипта, чтобы доска и отчёты не показывали чужие строки.

1. Проверь, что три файла — именно артефакт: содержимое, отсутствие чата и владельца.
2. Удали `state/task/TASK-154.md`, `state/task/TASK-155.md`, `state/req/REQ-023.md`.
3. Перегенерируй проекции (`state/views/`) и подтверди: открытых «Base task» нет, число задач уменьшилось на 2, долг не вырос.
4. `make verify` — код.
5. Запиши в отчёт причину удаления и точный список удалённого — это запись ремонта, а не тихая правка.

Верни: содержимое до удаления (кратко), список удалённого, состояние состояния после (задачи, долг, drift), код make verify, что не проверено.
