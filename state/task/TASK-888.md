---
id: TASK-888
kind: task
title: "Кейсы приёмки: чужие задачи и реестр документов"
status: cancelled
revision: 6
createdAt: 2026-12-06T20:19:28.251Z
updatedAt: 2026-12-06T20:21:58.391Z
boardId: task-mxcabk22-nkaosi
nonScope: ["Продуктовый код не менять", "Сервер не перезапускать", "Чужие кейсы не трогать"]
owner:
  kind: agent
  label: TESTER
  sessionId: a4f6b963-928c-4e00-b6c1-ff888a2ffff0
preset: tester
reqIds: [REQ-361, REQ-362]
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: a4f6b963-928c-4e00-b6c1-ff888a2ffff0
    label: TESTER
    role: TESTER
    status: sleeping
---

Написать и измерить два кейса приёмки: задачи других чатов (R-1) и реестр документов (R-2).

Сделай:
1. Кейс R-1: чужая задача видна с названием чата; корень закрывает; ребёнок получает отказ; закрытая не восстанавливается.
2. Кейс R-2: реестр с путём/датой/размером; недоступный реестр — «не измерено»; открытие read-only и отказ чтения.
3. Красные на копии дерева с файлами из HEAD, зелёные на текущем; команды, вывод, коды возврата.
4. case_record: reqId REQ-361 / REQ-362, критерии XC-AC-1..3 / DOC-AC-1..3, purpose acceptance, linkedTaskId task-mxca0tml-t58n4n / task-mxca11qu-q1wovx, failsWhen/trigger/oracle/realism.
5. case_gate по каждому и итоговые статусы.
