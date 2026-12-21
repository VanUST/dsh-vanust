---
id: TASK-579
kind: task
title: "H13/R-H52 — исчезнувший исполнитель получает конечное состояние"
status: review
revision: 8
createdAt: 2026-12-21T13:07:07.252Z
updatedAt: 2026-12-21T13:15:34.992Z
acceptance:
  - text: "Исчезнувший исполнитель без возвращённого сообщения переводит задачу в blocked с причиной и именем сессии; reconcile срабатывает по триггеру, а не только при старте процесса."
    done: false
  - text: "Все новые и существующие тесты taskboard/orchestrator проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxxahhs9-vciz2z
nonScope: ["Не перезапускать :3080; не менять profile, panel, docs, analysis, state; не выводить секреты", "Не менять R-H51; не менять поведение успешных исполнителей"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H52]
role: BACKEND
scope: [plugins/taskboard/lib/, plugins/taskboard/test/, plugins/orchestrator/lib/child-wait.mjs, plugins/orchestrator/test/]
---

По H13/R-H52 исправить taskboard/orchestrator: reconcile исчезнувшего дочернего исполнителя запускается по триггеру (наблюдение liveness/чтение agents или тик wait), а не только при загрузке процесса; доказанно исчезнувший исполнитель без возвращённого сообщения переводит задачу в blocked с причиной, называющей сессию, и не оставляет её active навсегда. Учитывать существующие точки maintenance.mjs:61–72, service-restore.mjs:155–164, child-wait.mjs:35–48; не менять поведение обычных активных исполнителей, не ослаблять fail-closed при неполном roster, сохранить историю/timeline. Написать/обновить unit-тесты; вернуть команды/вывод/коды и что не проверено. Архитектор Qwen согласовал контракты R-H52; :3080 не перезапускать, продукт/UI/профиль/state/docs не менять.
