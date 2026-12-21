---
id: TASK-584
kind: task
title: "H13/R-H55 — правка области сохраняет описание и объясняет отказ"
status: review
revision: 5
createdAt: 2026-12-21T13:24:16.144Z
updatedAt: 2026-12-21T13:26:51.540Z
acceptance:
  - text: "Правка только scope сохраняет существующий человеческий слой; отказ human_identifier_unglossed называет идентификатор и способ исправления; содержательная правка по-прежнему требует человеческий слой."
    done: false
  - text: "Тесты taskboard проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxxb3ix3-6gp6hs
nonScope: ["Не перезапускать :3080; не менять profile, panel, docs, analysis, state; не выводить секреты", "Не менять R-H51–R-H54"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 79af4210-2fe3-4f48-b1e0-dcfd47e76aa4
preset: backend
reqIds: [R-H55]
role: BACKEND
scope: [plugins/host-kit/, plugins/taskboard/lib/apply-tools.mjs, plugins/taskboard/lib/service-writes.mjs, plugins/taskboard/test/]
sessions:
  - sessionId: 79af4210-2fe3-4f48-b1e0-dcfd47e76aa4
    label: BACKEND
    role: BACKEND
    status: sleeping
    createdAt: 2026-12-16T14:56:40.601Z
---

По H13/R-H55 исправить taskboard/host-kit: механическая правка только scope (или аналогичные механические поля) переносит существующий человеческий слой {what,why,status,fromYou} без требования переписывать его; при отказе human_identifier_unglossed сообщение называет идентификатор и способ исправления; не ослаблять правило человеческого слоя для содержательных изменений; добавить/обновить тесты; вернуть команды/вывод/коды и что не проверено. ARCH-H-23 одобрен; :3080 не перезапускать; профиль/UI/state/docs не менять.
