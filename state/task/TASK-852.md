---
id: TASK-852
kind: task
title: "Кейс приёмки: task_wait прерывается и доставляет сообщение"
status: done
revision: 6
createdAt: 2026-12-06T18:12:19.551Z
updatedAt: 2026-12-06T19:30:38.738Z
acceptance:
  - text: "Кейс записан: REQ-355, критерии CW-AC-1..4, linkedTaskId task-mxc5ie00-tds5es, testPath и runCommand драйвера."
    done: false
  - text: "Зелёный прогон на текущем дереве: exit 0, прерывание укладывается в предел, сообщение уходит работающему ребёнку, отказы названы."
    done: false
  - text: "Красный прогон на копии child-wait.mjs из HEAD: драйвер падает по названной причине (прерывание не наступает / сообщение уходит не тому ребёнку), а не из-за поломки подготовки."
    done: false
  - text: "Ни одного изменения в plugins/ и на живом доме; сервер не перезапускался."
    done: false
boardId: task-mxc5s345-yhq8u7
nonScope: ["Продуктовый код: plugins/orchestrator/ — только читать; дефект возвращается с командой и выводом", "Другие кейсы и драйверы не менять", "Живой сервер, установленный дом и профиль: не трогать, не перезапускать", "Задачи доски не создавать и не закрывать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-355, REQ-356]
resultEvidence: ["Кейс prervannoe-ozhidanie-zadachi-otvechaet-srazu-soobshchenie-uk: перепрогон mxc8aciq-s79wm-1, 28/28, exit 0, verified", "Запись child-wait-control rev 12: R-1 и R-2 proven, evidence mxc8aciq-s79wm-1 exit 0", "Красный wrong-product в истории кейса: mxc5vv80-pb9o5-1, 19 проходов / 9 провалов на названных дефектах"]
resultSummary: "Кейс task_wait написан, измерен (28/28) и перепрогнан на текущем дереве; красный на неверной реализации записан, требование подтверждено прогоном."
role: TESTER
scope: [docs/cases/]
---

Написать и измерить ОДИН автоматический кейс приёмки для child-wait-control R-1 и R-2 (REQ-355, REQ-356): ожидание делегированной задачи прерывается, не останавливая ребёнка, и доставляет работающему ребёнку сообщение.

Что измерять (ожидаемое берётся из требования и критериев, не из кода):
1. Прерывание: waitForTask с signal, который прерывается через ~100 мс, при задании с работающим ребёнком — возвращается быстро (жёсткий предел ~1 с при тайм-ауте 30 с), state 'running', timedOut false, interrupted true; строка задания и ребёнок остаются как были.
2. Уже прерванный сигнал — отвечает без сна (0 тиков сна), ответ lossless: ни одного поля со значением undefined.
3. Сообщение: deliverWaitMessage с непустым текстом и заданием, у которого первый ребёнок завершён, а второй работает, — текст уходит именно работающему, факт пишется заметкой, а ответ не выдаёт сообщение за результат задания.
4. Пустое сообщение → код message_required; задание без работающего ребёнка → no_running_child; оба отказа ничего не отправляют и не запускают ребёнка.

Драйвер: docs/cases/drivers/cw-wait-control.mjs, команда `node docs/cases/drivers/cw-wait-control.mjs`, импортирует waitForTask/waitValue/deliverWaitMessage из plugins/orchestrator/lib/child-wait.mjs; таскборд, send и note — подставные объекты, фиксирующие вызовы; временные каталоги убираются самим драйвером.

Красный: копия plugins/orchestrator/lib/child-wait.mjs из коммита HEAD (git show HEAD:plugins/orchestrator/lib/child-wait.mjs) в одноразовом дереве, тот же драйвер — обязан упасть на прерывании (вернётся по тайм-ауту) и/или на выборе ребёнка; причина отказа названа.

Кейс: case_record с reqId REQ-355 (в тексте назвать REQ-356), criterionId CW-AC-1, coveredCriterionIds CW-AC-1..4, linkedTaskId task-mxc5ie00-tds5es, purpose acceptance, automated true, testPath/runCommand, failsWhen/trigger/oracle/realism, negativeControl.
