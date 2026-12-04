---
id: TASK-108
kind: task
title: "Разрешить shell-записи и закрыть три строки зоной BACKEND"
status: cancelled
revision: 5
createdAt: 2026-12-04T16:29:40.743Z
updatedAt: 2026-12-04T16:33:40.421Z
boardId: task-mx978js6-fhy3bk
chore: true
choreReason: "Три строки в review не закрываются из-за записи product_shell_violation: аудит приписал сессиям тестировщика файлы продуктовой зоны plugins/. Разрешить запись может только владелец зоны — BACKEND. Правок кода задача не делает."
nonScope: ["Не править продуктовый код и драйверы", "Не менять записи анализа и кейсы", "Не перезапускать 3080"]
owner:
  kind: agent
  label: BACKEND
preset: backend
role: BACKEND
---

Как владелец зоны `plugins/` разрешить запись `product_shell_violation` на трёх строках и закрыть их отчётом оркестратора.

Почему это твоя роль: доска отказывает в закрытии, потому что аудит приписал сессиям тестировщика файлы продуктовой зоны (`plugins/project-state-panel/client.js`, `plugins/state-feed/index.mjs`). Файлы изменены продуктовой работой этой сессии (BACKEND), тестировщик их не писал; откатывать их нельзя — в них работа B11 и state-feed. Механизм доски: `task_close` с `shellResolution {reason, by:"backend"}` — разрешение даёт владелец зоны.

Для каждой строки вызови `task_close` с `shellResolution` и готовым результатом оркестратора:

1. `task-mx8uaxo4-e3kr90` (TASK-095, «Исправить ссылки трёх кейсов на те же требования»). Результат: три кейса перепривязаны к тем же требованиям — W-1→REQ-008/TEST-021 rev 4→5, W-2→REQ-009/TEST-063 rev 6→7, W-3→REQ-010/TEST-058 rev 6→7; исторические прогоны, redFirst, lastVerified и хэши не менялись, запись анализа rev 47; проверка `node /tmp/relink-check/relink-probe.mjs` exit 0, отказ `REVISION_CONFLICT` и `AUTHOR_ONLY` воспроизведены. Evidence: `state/test/TEST-021.md`, `TEST-063.md`, `TEST-058.md` — поля `reqId`/`mirror` и revision; `docs/analysis/init-wave3.json` — trace W-1…W-3 с прежними прогонами.
2. `task-mx961jij-601p2c` (TASK-101, «Укрепить измерение матрицы покрытия»). Результат: драйвер TEST-065 усилен — ядро и клиент загружаются из распакованных архивов с сверкой байтов дерева, начальная проверка ждёт наблюдаемого состояния, различаются отсутствующая, обрезанная и синтаксически верная неполная проекция; сохранён измеренный отказ прежней сборки `mx9639kr-lmi35-1` (exit 1, 16/39). Evidence: `docs/cases/drivers/t-live-b11.mjs` и прогон `mx9639kr-lmi35-1` в кейсе TEST-065.
3. `task-mx8r2k7r-uicu28` (TASK-085, «V3 Кейс EX-4 на три критерия»). Результат: кейс `odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-retsept-navyk` verified, покрытие AC-1..AC-3, красный `mx8r5m6v-b31p7-1` (exit 1, fail 6), зелёный `mx8r5o45-ep43m-1` (exit 0, 15/15); запись `init-execution` — EX-4 proven. Evidence: `docs/cases/runs/odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-retsept-navyk/mx8r5o45-ep43m-1/stdout.log`.

`shellResolution.reason` для всех трёх: «plugins/project-state-panel/client.js и plugins/state-feed/index.mjs — продуктовая зона BACKEND; их изменение в этом дереве сделано продуктовой работой (B11 и state-feed), сессия тестировщика файлы не писала; текущие байты — намеренные, откат к HEAD неверен».

Верни по каждой строке: id, ok, code (если отказ), status. Ничего не редактируй и не откатывай.
