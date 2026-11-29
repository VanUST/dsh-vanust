---
id: TASK-548
kind: task
title: "Почему красный panel navigation invariants"
status: done
revision: 5
createdAt: 2026-11-29T12:56:28.858Z
updatedAt: 2026-11-29T12:59:13.996Z
boardId: task-mx1uf4rf-q5gxyw
chore: true
choreReason: "Давний красный тест panel navigation invariants держит набор доски красным и маскирует настоящие падения."
nonScope: ["Не менять поведение панели в этом задании.", "Не перезапускать сервер."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["Причина: правая колонка #ps-rail теперь намеренно всегда в DOM и скрыта атрибутом hidden, потому что переключатель в шапке ссылается на неё через aria-controls; ссылка на отсутствующий элемент — критическое нарушение axe aria-valid-attr-value (коммит aa7d65f, панель 0.1.52).", "Старый тест из HEAD на текущей панели красный: HEAD_TEST_EXIT=1, AssertionError «the ps-rail is not rendered only when a detail drawer is open».", "Новый тест зелёный: violations 0, EXIT=0; негативный контроль CASE_NEGATIVE_CONTROL=expect-pre-fix → CONTROL_EXIT=1.", "Набор taskboard целиком 80/80, TASKBOARD_EXIT=0; client.js не менялся.", "Тест назвал требования, которые защищает: REQ-306 (панель проходит axe без критических нарушений) и REQ-108 (правая колонка скрывается и возвращается своей кнопкой)."]
resultSummary: "Давний красный тест оказался устаревшим ожиданием: правая колонка теперь всегда в DOM и скрыта атрибутом, иначе axe ругается на aria-controls. Ожидание переписано, набор доски 80/80 зелёный."
role: BACKEND
scope: [plugins/taskboard/test/]
---

Разбери давнее падение теста panel navigation invariants в наборе доски. Он красный и на HEAD без наших правок, из-за него весь набор taskboard выходит с ошибкой и маскирует настоящие падения. Выясни: это устаревшее ожидание после смены вкладок панели или настоящий дефект. Если ожидание — перепиши его на новое поведение и скажи, какое требование оно защищает; если дефект — назови с воспроизведением и оставь тест красным. Верни: причина, что сделано, прогон набора taskboard с кодом.
