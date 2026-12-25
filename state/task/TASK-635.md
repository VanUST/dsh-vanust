---
id: TASK-635
kind: task
title: "H14/DOCS — мини-обновление плана и документации: ревью только архитектор"
status: done
revision: 6
createdAt: 2026-12-22T11:58:46.887Z
updatedAt: 2026-12-22T12:28:19.984Z
acceptance:
  - text: "Названы изменённые файлы, результат проверки документации и что не проверено."
    done: false
boardId: task-mxyngz4b-junpu7
nonScope: ["Не менять код, profile, analysis, state/views, product state и :3080; не выводить секреты", "Не переписывать другие документы"]
owner:
  kind: agent
  label: DOCS
  sessionId: e7be578e-43dd-4c19-81da-886a661121c7
preset: docs
reqIds: [R-H56]
resultEvidence: ["HARNESS-PLAN.md H06 дополнение 22.12.2026; H12 заменено на TESTER и архитектор", "state/plan/PLAN-006.md дополнение 22.12.2026 внесено", "docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md обновлены; check-glossary exit 0", "case H14 green mxyoh90m-i1b57-1 docs=true"]
resultSummary: "План HARNESS-PLAN.md, state/plan/PLAN-006.md и документация обновлены под ревью архитектором; кейс H14 подтверждает AC-3 (docs=true); check-glossary ok, check-prompt-playbooks теперь 10 пресетов."
role: DOCS
scope: [HARNESS-PLAN.md, state/plan/PLAN-006.md, docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md]
sessions:
  - sessionId: e7be578e-43dd-4c19-81da-886a661121c7
    label: DOCS
    role: DOCS
    status: sleeping
    createdAt: 2026-12-22T10:16:02.804Z
---

Внести мини-обновление плана и документации: в HARNESS-PLAN.md и state/plan/PLAN-006.md добавить дополнение 22.12.2026, что пресет ревьювера удалён и ревью делает только архитектор; в docs/GUIDE.md убрать роль reviewer из таблицы и объяснить отказ роли REVIEWER; в docs/ARCHITECTURE.md отразить, что ревью и пакетное ревью принадлежат архитектору; в docs/TERMINOLOGY.md заменить пример «роль REVIEWER» и уточнить пакетное ревью одним архитектором. Не менять продукт, код, profile, state/views (генерируется), другие файлы и :3080. Вернуть изменённые файлы и проверку check-documentation (если применимо), назвать что не проверено.
