---
id: TASK-113
kind: task
title: "Закрыть три строки владельцем зоны и приёмкой установленной сборкой"
status: done
revision: 5
createdAt: 2026-12-04T16:51:13.655Z
updatedAt: 2026-12-04T17:05:07.291Z
boardId: task-mx9808ve-mg4n72
chore: true
choreReason: "Три строки review нельзя закрыть оркестратору: две держит product_shell_violation, разрешить которую теперь может только сам BACKEND (новый пресет получил task_close), а третья — реальный прогон accept-task установленной сборкой, который должен делать не оркестратор. Правок кода нет."
nonScope: ["Не править продуктовый код, драйверы, кейсы и записи анализа", "Не перезапускать 3080 и не устанавливать архивы", "Не закрывать строки, не названные здесь"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-016]
resultEvidence: ["TASK-101 task-mx961jij-601p2c: task_close с shellResolution by=backend → done, rev 8", "TASK-083 task-mx8qo34t-adgn6s: node scripts/accept-task.mjs --id … → exit 0, status done, rev 22 (вывод: {\"ok\":true,\"id\":\"task-mx8qo34t-adgn6s\",\"status\":\"done\",\"runs\":[]})", "TASK-085 task-mx8r2k7r-uicu28: task_close отказал shell_resolution_role_required — «this session runs as (no preset)», строка осталась review rev 7"]
resultSummary: "Закрыты две строки из трёх: TASK-101 — task_close с shellResolution by=backend (done); TASK-083 — прогон accept-task установленной сборкой (exit 0, review→done). TASK-085 не закрыта: task_close отказал shell_resolution_role_required, потому что инструмент читает пресет из exec.agent.preset, а у делегированной BACKEND-сессии поле пустое, хотя резолюция и файл указаны верно. Это дефект источника пресета, а не неверная резолюция."
role: BACKEND
---

Закрыть три строки, которые оркестратор закрыть не может по правам роли.

1. `task-mx961jij-601p2c` (TASK-101) — `task_close` с `shellResolution {by: "backend", reason: "plugins/project-state-panel/client.js — продуктовая зона BACKEND; изменение сделано работой B11 сессии BACKEND, сессия тестировщика файл не писала; текущие байты намеренные, откат к HEAD неверен"}` и результатом: драйвер TEST-065 усилен, сохранён отказ `mx9639kr-lmi35-1`; evidence — драйвер `docs/cases/drivers/t-live-b11.mjs` и прогон `mx9639kr-lmi35-1`.
2. `task-mx8r2k7r-uicu28` (TASK-085) — так же с `shellResolution {by: "backend", reason: "plugins/state-feed/index.mjs — продуктовая зона BACKEND; изменение сделано работой state-feed, сессия тестировщика файл не писала"}` и результатом EX-4: кейс verified, AC-1..AC-3, красный `mx8r5m6v-b31p7-1`, зелёный `mx8r5o45-ep43m-1`; evidence — `docs/cases/runs/odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-retsept-navyk/mx8r5o45-ep43m-1/stdout.log`.
3. `task-mx8qo34t-adgn6s` (TASK-083) — не через task_close, а прогоном установленной сборки: `node scripts/accept-task.mjs --id task-mx8qo34t-adgn6s --summary "<результат P1>" --evidence "<строка доказательства>"`, затем `--dry-run` до и после, если нужно. Ожидается exit 0 и строка `done`. Если скрипт откажет — назвать код.

Верни по каждой строке: id, ok, code (если отказ), status; вывод accept-task с кодом возврата. Ничего не редактируй.
