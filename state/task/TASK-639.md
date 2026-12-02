---
id: TASK-639
kind: task
title: "Фикс: прерванная задача возобновляет свою сессию, а не плодит новую"
status: done
revision: 6
createdAt: 2026-12-02T12:24:37.990Z
updatedAt: 2026-12-02T12:33:49.724Z
boardId: task-mx63lqbp-bft06o
chore: true
choreReason: "Дефект делегирования: после перезапуска прерванная задача получает нового ребёнка вместо продолжения старой сессии, потому что строка роли осталась active с тем же currentTaskId."
nonScope: ["сверка устаревшей строки роли на загрузке доски (вторая часть, отдельная задача)", "профиль, персоны, промпт", "развёртывание и перезапуск"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["фикс: busyTaskOf, canReuseAgent(/reuseNoteFor) с taskId, delegate_task передаёт task.id; orchestrator 0.1.99", "юнит-тест session-reuse.test.mjs: красный на старом коде (3 из 4), зелёный после (4/4)", "TEST-145 verified: драйвер session-reuse-acceptance.mjs PASS, красный на копии HEAD (mx63woxw-wmxh2-1), зелёный mx63wsyt-fxzcl-1; case_gate по задаче зелёный", "make test ONLY=orchestrator 15/15; taskboard-lease-proof 27/27; taskboard-role-proof 15/15; make verify 20/20 PASS", "tarball cc-dsh-orchestrator-0.1.99.tgz несёт busyTaskOf и вызов с task.id"]
resultSummary: "Фикс переиспользования сессии: роль занята, только если её currentTaskId — другая задача; та же задача продолжает записанную сессию. Измерено: юнит-тест 4/4, кейс TEST-145 verified (красный на HEAD, зелёный сейчас), make verify 20/20, tarball 0.1.99."
role: BACKEND
scope: [plugins/orchestrator/]
---

Исправить переиспользование сессии специалиста: переиспользовать сессию, когда строка роли занята ТОЙ ЖЕ задачей (status active и currentTaskId === taskId), и поднимать новую только когда роль занята другой задачей. Сейчас canReuseAgent считает занятой любую active-строку, поэтому после перезапуска прерванная задача получает нового ребёнка вместо продолжения. Доказать юнит-тестом (красный→зелёный), make test ONLY=orchestrator и make verify.
