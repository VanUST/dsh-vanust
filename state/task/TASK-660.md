---
id: TASK-660
kind: task
title: "E3 Структурированный разрыв и сигнал владельцу"
status: done
revision: 9
createdAt: 2026-12-03T19:56:23.811Z
updatedAt: 2026-12-03T20:00:23.287Z
boardId: task-mx7z6kjm-uhye07
nonScope: ["Метрики и мутации — EX-4", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-334
reqIds: [REQ-334]
resultEvidence: ["Кейсы: AC-1 neodnoznachnaya-... (mx7zaqie-c2ri2-1), AC-2 nepolnyy-razryv-... (mx7zav45-lxl0v-1), AC-3 signal-razryva-... (mx7zazg0-5rx54-1) — verified, 11/11, красные на b462f00 (нет service.break)", "tests/e3/break.test.mjs 2/2; taskboard 86/86; make test ONLY=taskboard 20/20; панель 40/40; make verify зелёный; taskboard 0.1.113, panel 0.1.82", "Профиль разрешает task_break (audit class B)"]
resultSummary: "E3 закрыта: неоднозначная задача останавливается и оставляет в строке структурированный разрыв (вопрос, варианты, рекомендация) со статусом blocked и вопросом как причиной; неполный разрыв отказывает break_incomplete и ничего не пишет; разрыв виден в проекции и на панели как «waits for the owner». Три кейса по критерию, красные на версии без service.break."
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/, tests/e3/]
---

Неоднозначная задача останавливает исполнение и возвращает структурированный разрыв.

По требованию EX-3 (REQ-013):
1. Исполнитель, встретивший неоднозначность, останавливается и возвращает разрыв, а не выбирает за владельца.
2. Разрыв структурирован: вопрос, варианты выбора и рекомендация исполнителя с обоснованием.
3. Сигнал виден владельцу: строка задачи в состоянии, которое читается как «ждёт решения», и это видно в проекции/панели, а не только в сообщении.

Проверки: кейсы под `tests/e3/`, `make test ONLY=taskboard`, `make verify`.

Ответ: как устроен разрыв, где он виден, что не проверено. Верни сводку в задачу.
