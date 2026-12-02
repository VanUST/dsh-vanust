---
id: TASK-624
kind: task
title: "Кейс приёмки: восстановление строки доски из журнала (красный)"
status: done
revision: 6
createdAt: 2026-12-02T10:46:00.669Z
updatedAt: 2026-12-02T11:00:57.168Z
boardId: task-mx602wn6-crmgis
nonScope: ["plugins/taskboard/** — продуктовый код, его меняет BACKEND", "перезапуск сервера и развёртывание", "кейсы TEST-140..142"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-326, REQ-327, REQ-328]
resultEvidence: ["TEST-143: docs/cases/a-board-restores-the-missing-open-rows-from-the-project-jour.json; драйвер docs/cases/drivers/taskboard-restore-acceptance.mjs", "красный wrong-product: прогон mx5wzsg7-b14fw-1, exit 1, /tmp/dsh-head-restore-1796208014 (git HEAD 4fef74a), restoredRows 0/3", "отрицательный контроль mx5zwfl6-fkur9-1 exit 1; на текущем дереве 9 проверок упали, EXIT=1", "живой инцидент: TASK-596..600 active, boardId отсутствуют в .dsh/taskboard.json"]
resultSummary: "Кейс приёмки TEST-143 записан; красный снят на копии git HEAD (restoredRows 0/3, exit 1) и повторён на текущем дереве (9 проверок упали); инцидент подтверждён. Зелёный — после правки BACKEND."
role: TESTER
scope: [docs/cases/drivers/, docs/cases/]
---

Написать и измерить приёмочный кейс восстановления строки доски из журнала (FR1/FR2/NFR1, ARCH-RESTORE-1). Драйвер воспроизводит инцидент: временная доска без строк open-TASK, журнал с открытыми TASK — после загрузки доски production-путём строка появляется, закрытая не появляется, повторная загрузка не пишет; иначе красный. Снять красный на текущем дереве и зафиксировать точную команду; зелёный снимете после правки BACKEND.
