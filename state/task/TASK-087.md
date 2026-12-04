---
id: TASK-087
kind: task
title: "Сверить замысел плана с текущим кодом и доказательствами"
status: done
revision: 5
createdAt: 2026-12-04T09:54:28.745Z
updatedAt: 2026-12-04T09:59:29.284Z
acceptance:
  - text: "Названы источники замысла, фактическое состояние и один следующий шаг с проверяемым критерием."
    done: false
boardId: task-mx8t4cbh-xmoa0p
chore: true
choreReason: "Восстановить передачу работы и отличить подтверждённые требования от ещё не реализованных."
nonScope: ["Код, требования, проекции и развёртывание не менять."]
owner:
  kind: agent
  label: CONTEXT
  sessionId: 3c7b16a4-6eeb-432f-88cc-d2d93a851fcf
preset: gatherer
resultEvidence: ["PLAN.md:51,73,186–190; HANDOFF.md:44–50; state/task/TASK-052.md:15–18; plugins/project-state/lib/views.mjs:727–840", "node scripts/test/check-role-table.test.mjs → exit 0; node scripts/check-portability.mjs → 20/20, exit 0."]
resultSummary: "Сверены план, передача работы, журнал и точечные проверки. Первый выпавший из плана пункт — B11: матрица покрытия. B10 имеет запись задачи и доказательства, а запись анализа упоминает B11 только в описании. Счётчик проекции не видит пункты, которых нет в записях анализа."
role: CONTEXT
scope: ["Чтение дерева, истории и журнала проекта; без записи."]
sessions:
  - sessionId: 3c7b16a4-6eeb-432f-88cc-d2d93a851fcf
    label: CONTEXT
    role: CONTEXT
    status: sleeping
---

Восстановить исходные plan.md и handoff.md, найти первый фактический пробел плана.
