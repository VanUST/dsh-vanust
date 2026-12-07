---
id: TASK-850
kind: task
title: "task_wait: прерывание ожидания и сообщение работающему ребёнку"
status: done
revision: 6
createdAt: 2026-12-06T18:04:48.661Z
updatedAt: 2026-12-06T18:24:09.991Z
acceptance:
  - text: "Прерывание ожидания возвращает текущее состояние быстро (тест: signal прерывается через ~100 мс при работающем задании; вызов возвращается, state running, interrupted true)."
    done: false
  - text: "Работа ребёнка после прерывания не остановлена: в том же тесте строка задания и её ребёнок остаются как были."
    done: false
  - text: "task_wait с message доставляет текст через ctx.subagents.sendMessage и пишет событие в историю задания; пустой message и отсутствие работающего ребёнка дают названные коды и ничего не отправляют."
    done: false
  - text: "node --test plugins/orchestrator/test/child-wait.test.mjs — зелёный, вывод и код возврата приведены."
    done: false
  - text: "Существующие проверки формы ответа (нет undefined, timeout без ошибки) остаются зелёными."
    done: false
boardId: task-mxc5ie00-tds5es
nonScope: ["Новый инструмент не заводить: поведение добавляется существующему task_wait, чтобы не менять поверхность ролей", "Таскборд и запись анализа не переписывать; если для записи сообщения в историю нужен новый публичный метод службы, верни это как находку", "Запущенный сервер и живой дом не трогать, не перезапускать", "Панель состояния (plugins/project-state-panel/) — там работает другая задача, не пересекаться"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-355, REQ-356]
resultEvidence: ["node --test plugins/orchestrator/test/child-wait.test.mjs → 13/13 pass, exit 0 (в т.ч. прерывание за 108 мс, ребёнок остаётся active)", "Кейс приёмки prervannoe-ozhidanie-zadachi-otvechaet-srazu-soobshchenie-uk: зелёный прогон mxc5xaq2-i65nq-1, node docs/cases/drivers/cw-wait-control.mjs, exit 0, 28 checks / 28 pass: прерывание за 104 мс при потолке 30 000 мс, interrupted true, ребёнок c-live остаётся active; уже прерванный сигнал — 0 тиков сна; сообщение уходит c-live (не завершённому c-done) и пишется заметкой; message_required и no_running_child при 0 send / 0 note", "Красный на названной неверной реализации: runId mxc5vv80-pb9o5-1, exit 1, 19 pass / 9 fail — вернулся по тайм-ауту 30 000 мс с interrupted undefined и отправил сообщение первому ребёнку; раннер отказал дереву HEAD (модуля там нет: ERR_MODULE_NOT_FOUND), поэтому красный измерен на нарочно сломанной копии, как предлагает сам раннер", "case_gate (implementerPreset backend): blockers пусто, provenance runner, testHashOk true, redSource wrong-product", "Граница продукта: настоящий плагин с зарегистрированным task_wait и настоящая служба таскборда в одноразовом каталоге — заметка принята, revision вырос, resultSummary не появился, EXIT=0", "Регрессия формы ответа: node docs/cases/drivers/t-accept-delegation.mjs → failed: [], EXIT=0"]
resultSummary: "task_wait научился прерываться и доставлять сообщение работающему специалисту: waitForTask принимает AbortSignal и возвращает текущее состояние с interrupted: true (в кейсе — 104 мс при потолке 30 с), ребёнок продолжает работать; task_wait передаёт exec.signal и необязательный message, который уходит работающему ребёнку через ctx.subagents.sendMessage и пишется заметкой в историю задачи. Пустой текст и отсутствие работающего ребёнка — названные отказы (message_required, no_running_child). Нового инструмента нет, форма ответа остаётся lossless JSON. Проверено: 13/13 тестов, независимый кейс 28/28 зелёный и красный на неверной реализации, две граничные пробы, приёмочный драйвер поверхности зелёный."
role: BACKEND
scope: [plugins/orchestrator/]
---

Починить два поведения task_wait, которые владелец назвал багом: ожидание нельзя прервать и нельзя дослать работающему специалисту сообщение.

Факты: waitForTask (plugins/orchestrator/lib/child-wait.mjs:66–80) не принимает сигнал и спит до тайм-аута; task_wait (plugins/orchestrator/orchestrator.mjs:2236–2263) не передаёт exec.signal и не имеет параметра сообщения. Отправка ребёнку уже есть: ctx.subagents.sendMessage(parent, childId, [{type:'text', text}], {signal}) — используется на старте (orchestrator.mjs:1910); список работающих детей даёт childSnapshot (child-wait.mjs:28–41).

1. Прерывание. waitForTask получает необязательный signal (AbortSignal). Если он уже прерван — вернуть текущее состояние сразу; если прерывается во время сна — вернуть текущее состояние, не дожидаясь тайм-аута. Форма ответа: state 'running', timedOut false, interrupted true, плюс taskId/status/waitedMs/polls/children/evidence как сейчас. task_wait передаёт exec.signal. Прерывание ожидания НЕ останавливает ребёнка. Ни одного поля undefined: ответ проходит тот же lossless-JSON фильтр, что waitValue.

2. Сообщение. task_wait получает необязательный параметр message (строка). Если message непустой: найти работающего ребёнка задания (childSessionIds × children, статус active/paused); отправить текст через ctx.subagents.sendMessage с exec.signal; записать факт отправки в историю задания через службу таскборда (тот путь, которым пишется заметка, — найди его, не изобретай второй); затем продолжить ожидание. Пустой message после trim — названный отказ (код message_required), задание без работающего ребёнка — named refusal (код no_running_child); отказ не отправляет ничего и не запускает нового ребёнка. Доставленное сообщение не должно выглядеть как результат задания.

3. Тесты. В plugins/orchestrator/test/child-wait.test.mjs добавь проверки: (а) ожидание с уже/позже прерванным signal возвращается быстро и несёт interrupted; (б) message доходит до sendMessage с тем же текстом; (в) пустой message и задание без работающего ребёнка дают названные коды; (г) старые проверки формы ответа остаются зелёными. Прогони node --test plugins/orchestrator/test/child-wait.test.mjs и приведи вывод и код возврата.
