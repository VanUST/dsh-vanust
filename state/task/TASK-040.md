---
id: TASK-040
kind: task
title: "B6-FIX Разрешение нарушения оболочки владельцем области"
status: done
revision: 6
createdAt: 2026-12-03T18:38:48.572Z
updatedAt: 2026-12-03T18:49:49.023Z
boardId: task-mx7werg7-vu3bw5
chore: true
choreReason: "Владелец программы решил устранить дефект правила: запись о нарушении оболочки не снимается, хотя владелец области её разобрал."
nonScope: ["Не ослаблять саму проверку: без разрешения владельца области правило по-прежнему отказывает", "Не трогать другие правила закрытия", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["plugins/taskboard/test/shell-resolution.test.mjs → 2/2, exit 0; шесть проверок: без разрешения отказ, пустая причина, чужая роль, чужой пресет, успех владельца с событием, изоляция второй строки", "Кейс the-area-owner-resolves-a-product-shell-violation-for-one-ro — verified, red mx7whgx2-3ijeo-1 (HEAD без пути), green mx7whje2-f4hmo-1", "make test ONLY=taskboard → 20/20, exit 0; cc-dsh-taskboard-0.1.111.tgz sha256 7ea828ec…", "make verify → exit 0 (11/11, 73 PASS) — прежний document_stale закрыт правкой дат"]
resultSummary: "У правила product_shell_violation появился законный выход: закрытие принимает shellResolution {reason, by}, где by — владелец области файлов (backend для plugins/, docs для docs/), причина обязательна; разрешение пишется событием в журнал и действует только на эту строку. Без разрешения правило отказывает как раньше; проверка не ослаблена. Кейс verified, taskboard 0.1.111, make verify зелёный."
role: BACKEND
scope: [plugins/taskboard/]
---

Дать правилу `product_shell_violation` способ снять запись, когда владелец области её разобрал.

1. `task_close` принимает необязательное поле `shellResolution {reason, by}`.
2. `by` — владелец области изменённых файлов: `backend` для `plugins/`, `docs` для `docs/`; иначе отказ `shell_resolution_role_required` с перечислением, чья это область.
3. `reason` обязателен (пустой — `shell_resolution_reason_required`); разрешение пишется в журнал событием и действует только на эту строку и её файлы.
4. Без `shellResolution` поведение прежнее: отказ `product_shell_violation`.
5. Тесты: без разрешения — отказ; чужая роль — отказ; владелец области с причиной — закрытие проходит и событие в журнале; разрешение не снимает нарушение у другой строки.
6. Перепаковать `taskboard` (0.1.111), `make test ONLY=taskboard`, `make verify` 20/20.

Ответ: путь разрешения и коды отказа, тесты с кодами, версия тарбола, что не проверено. Верни сводку в задачу.
