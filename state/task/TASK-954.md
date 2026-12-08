---
id: TASK-954
kind: task
title: "Пакетное закрытие: свой прогон своей задаче, чужой — нет"
status: review
revision: 11
createdAt: 2026-12-08T12:27:54.593Z
updatedAt: 2026-12-08T12:49:38.506Z
boardId: task-mxeod23e-nzifi6
nonScope: ["Не менять продукт, запись анализа, state/ и :3080; не переписывать кейс и драйвер под результат."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-2]
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

После исправления пакетного закрытия перепрогнать кейс независимо: перенести привязку кейса r2-paketnoe-zakrytie-svoy-progon-svoey-zadache с проверяющей задачи на задачу исправления task-mxeonsf9-jlvb50 (case_update с expectedRevision), затем самому снять зелёный прогон драйвера на текущей сборке (5/5) и записать его через библиотеку. Подтвердить, что четыре остальных сценария по-прежнему проходят, и зафиксировать sha analysis.mjs. Case_gate после этого должен быть без блокирующих причин для исполнителя backend.
