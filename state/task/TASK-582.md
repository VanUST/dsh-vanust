---
id: TASK-582
kind: task
title: "H13/R-H53 — подключить сохранение результата к task_wait"
status: review
revision: 6
createdAt: 2026-12-21T13:17:16.464Z
updatedAt: 2026-12-21T13:23:19.437Z
acceptance:
  - text: "Живой task_wait передаёт save и сохраняет промежуточный результат/последнее состояние; прерванное ожидание возвращает сохранённый результат."
    done: false
  - text: "Тесты orchestrator проходят; :3080 не перезапускался; названо что не проверено."
    done: false
boardId: task-mxxaujpp-1c2rtp
nonScope: ["Не перезапускать :3080; не менять profile, panel, docs, analysis, state; не выводить секреты", "Не менять R-H52, R-H54, R-H55"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H53]
role: BACKEND
scope: [plugins/orchestrator/lib/orch-apply-handlers.mjs, plugins/orchestrator/test/]
---

Довести H13/R-H53: в plugins/orchestrator/lib/orch-apply-handlers.mjs подключить callback save к waitForTask в обработчике task_wait, чтобы живое ожидание сохраняло промежуточный результат/последнее состояние через taskboard.saveOutcome и при прерывании возвращало сохранённый result. Не менять успешное поведение, статусы, child-wait контракт; добавить/обновить тесты; вернуть команды/вывод/коды и что не проверено. :3080 не перезапускать; профиль/UI/state/docs не менять.
