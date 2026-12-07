---
id: TASK-889
kind: task
title: "Запись анализа: слияние требований и трассы по id"
status: done
revision: 7
createdAt: 2026-12-06T20:19:59.948Z
updatedAt: 2026-12-06T20:26:30.222Z
acceptance:
  - text: "Патч одного требования сохраняет остальные и их связи в трассе."
    done: false
  - text: "Патч одной строки трассы сохраняет остальные строки."
    done: false
  - text: "Неназванное требование не удаляется молча."
    done: false
boardId: task-mxcac9df-rsidqx
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-363]
resultEvidence: ["7/7 patch-merge, 48/48 analysis, 105/105 taskboard", "HEAD: invalid_record и trace_task_removal; текущее: ok", "Копия panel-owner-view rev 39→40: keptRequirements/keptTrace/keptTasks true"]
resultSummary: "Слияние требований и трассы по id работает на уровне строк; стражи trace_task_removal и independent_evidence_required не ослаблены."
role: BACKEND
scope: [plugins/analysis/]
---

Починить слияние в записи анализа: analysis_upsert заменяет массивы requirements и trace, поэтому правка одного требования требует присылать всю запись, а неполный патч теряет связи задач (trace_task_removal) или ломает трассу (unknown requirementId).

Сделай:
1. Найди, где происходит замена: plugins/analysis/store.mjs (mergePatch/upsert) и plugins/analysis/analysis.mjs, который собирает патч. Прошлый фикс (mergePatchByIds) этот путь не покрывает — подтверди, почему.
2. Слияние по id для requirements и по requirementId для trace на всём пути analysis_upsert (и на пути tool-вызова): названная строка заменяет сохранённую, не названная остаётся.
3. Сохрани защиту: удаление требования только статусом (rejected/deferred/withdrawn/superseded); trace_task_removal остаётся как страж.
4. Тесты: (а) патч одного требования сохраняет остальные и связи; (б) патч одной строки трассы сохраняет остальные; (в) неполный патч не даёт unknown requirementId. Красные на прежней логике, зелёные сейчас; вывод и код возврата.
5. Докажи на копии реальной записи panel-owner-view: добавь одно требование и одну строку трассы, покажи, что остальные и их задачи целы (без отправки всех строк).

Правки только в plugins/analysis/ и его тестах; сервер не перезапускать.
