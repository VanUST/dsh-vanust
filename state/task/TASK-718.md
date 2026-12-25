---
id: TASK-718
kind: task
title: "B3 — BACKEND: доска не теряет работу, журнал сходится"
status: done
revision: 9
createdAt: 2026-12-23T14:26:13.564Z
updatedAt: 2026-12-23T14:39:09.486Z
acceptance:
  - text: "Названы diff, журнал каждой записи, сохранение результата при reconcile, возврат сохранённого wait, команды/вывод/коды и что не проверено."
    done: false
boardId: task-my086w53-dhd3fd
nonScope: ["Не менять DSH, :3080, установленный профиль; не выводить секреты", "Не менять B1/B2/B4 и другие подсистемы"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-BUG-4
reqIds: [R-BUG-4]
resultEvidence: ["green my08dopi-y3zhh-1; proof R-BUG-4 rev 23", "tests taskboard 152/orchestrator 139 pass", "r52/r53 cases pass"]
resultSummary: "B3 реализован: каждая запись доски журналируется, reconcile сохраняет результат, прерванный wait возвращает сохранённое; R-BUG-4 доказан."
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/]
---

Реализовать батч B3 из harness-bugfix-design (ARCH-BUG-4, R-BUG-4, H13 согласован): (1) каждая запись доски журналируется; закрытие не получает TASK_JOURNAL_MISMATCH от незаписанного изменения (service-close-methods.mjs:141); (2) reconcile сохраняет результат исчезнувшего исполнителя до blocked (H13/R-H52-53); (3) прерванный task_wait возвращает сохранённое состояние/результат (child-wait.mjs). Сохранить один журнал; не менять DSH, :3080, установленный профиль; не менять B1/B2/B4-правки; не выводить секреты. Вернуть diff, команды/вывод/коды, проверки на временной доске и что не проверено.
