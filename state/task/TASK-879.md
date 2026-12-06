---
id: TASK-879
kind: task
title: "Кейсы приёмки: маршрут модели на строке и три действия панели"
status: done
revision: 6
createdAt: 2026-12-06T19:51:36.269Z
updatedAt: 2026-12-06T20:00:52.692Z
boardId: task-mxc9bpia-na9ymv
nonScope: ["Продуктовый код не менять", "Сервер 3080 не перезапускать", "Чужие кейсы не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-358, REQ-359]
resultEvidence: ["Кейсы verified: stroka-… mxc9nauj-am3kn-1 5/5; tri-deystviya-… mxc9es1y-jek8p-1 10/10", "Красные wrong-product: mxc9eicz-36s1w-1, mxc9elw7-d8ovs-1", "case_gate по обоим: блокеров нет"]
resultSummary: "Два кейса приёмки написаны и измерены; маршрут модели и три действия панели подтверждены прогонами."
role: TESTER
scope: [docs/cases/]
---

Написать и измерить два кейса приёмки: маршрут модели на строке задачи (R-4) и три действия владельца в панели (R-5).

Сделай:
1. Кейс R-4: строка задачи показывает модель и бюджет из заголовка запроса ребёнка; старая строка без заголовка — «не измерено»; смена заголовка видна той же смонтированной панелью без перезагрузки. Драйвер в docs/cases/drivers/, команда относительная.
2. Кейс R-5: «Добавить требование» собирает один запрос intake draft с цитатой; «Начать работу» собирает один /taskboard create со ссылкой на требование и ревизией; «История записи» показывает record.history; подтверждение без проверяемого основания получает отказ.
3. Красные на копии дерева с файлами из HEAD; зелёные на текущем. Приведи команды, вывод и коды возврата.
4. case_record с reqId REQ-358 (R-4) и REQ-359 (R-5), критериями TB-AC-1..3 и OA-AC-1..3, purpose acceptance, linkedTaskId task-mxc8ta8a-xkotbg и task-mxc8tjds-tiophi, failsWhen/trigger/oracle/realism.
5. case_gate по обоим кейсам и итоговые статусы.
