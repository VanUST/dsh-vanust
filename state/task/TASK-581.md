---
id: TASK-581
kind: task
title: "H13/R-H53 — результат ребёнка сохраняется до завершения"
status: review
revision: 6
createdAt: 2026-12-21T13:15:08.784Z
updatedAt: 2026-12-21T13:17:42.146Z
acceptance:
  - text: "Результат ребёнка или его последнее состояние записывается до завершения; прерванный wait возвращает сохранённый результат/состояние."
    done: false
  - text: "Тесты taskboard/orchestrator проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxxarswq-wxtrw8
nonScope: ["Не перезапускать :3080; не менять profile, panel, docs, analysis, state; не выводить секреты", "Не менять R-H51, R-H52; не менять поведение успешного результата"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H53]
role: BACKEND
scope: [plugins/orchestrator/lib/child-wait.mjs, plugins/orchestrator/test/, plugins/taskboard/lib/service-writes.mjs, plugins/taskboard/test/]
---

По H13/R-H53 сделать результат дочернего исполнителя сохраняемым до завершения: запись результата/последнего состояния в taskboard service-writes происходит до окончания вызова, а прерванный task_wait возвращает последнее сохранённое состояние/результат, а не пустоту. Учитывать child-wait.mjs:51–75 и service-writes; не менять поведение успешного ожидания и существующие статусы; не трогать уровень хоста DSH вне кита. Написать/обновить unit-тесты; вернуть команды/вывод/коды и что не проверено. ARCH-H-23 одобрен; :3080 не перезапускать; профиль/UI/state/docs не менять.
