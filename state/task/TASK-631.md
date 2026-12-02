---
id: TASK-631
kind: task
title: "ARCH: требование — возможность, а не шаг (ARCH-REQ-1)"
status: done
revision: 4
createdAt: 2026-12-02T11:19:23.375Z
updatedAt: 2026-12-02T11:25:48.462Z
boardId: task-mx619tzj-ponldd
nonScope: ["продуктовый код — это BACKEND", "ревизия 62 записей и 322 требований — отдельная задача", "профиль, персоны, развёртывание", "долг доказательств (CT-DEBT) — уже сделано"]
owner:
  kind: agent
  label: SYSTEM-ARCHITECT-4
  sessionId: 508cc09d-fe9f-4208-86ef-6bdee652e5bc
preset: architect
reqIds: [REQ-335, REQ-336, REQ-337]
resultEvidence: ["analysis_read requirement-or-task rev 7: decisions[1] = ARCH-REQ-1 (decision, rationale, 3 отклонённых варианта), FR1 переформулирован под решение (готовность предупреждает, запись отклоняет)", "docs/ARCHITECTURE.md: CT-REQUIREMENT в §2, четыре инварианта §4, страница карты requirement в §6", "docs/TERMINOLOGY.md: «возможность», «обоснование нового требования», «побочная работа», «пункт плана»; «инициатива» переопределена как область продукта", "designmap/pages/requirement.excalidraw: 5 узлов, 4 связи, map_lint 100/100 (map_render недоступен: playwright-core не установлен)"]
resultSummary: "ARCH-REQ-1 записан: требование — возможность (capability обязательна на записи, предупреждение на чтении), новое требование только с newRequirementWhy, три выхода в отказе делегирования, план по proven-возможностям, инициатива — область продукта. ARCHITECTURE.md (CT-REQUIREMENT, четыре инварианта), TERMINOLOGY и карта requirement обновлены."
role: SYSTEM-ARCHITECT-4
scope: [docs/ARCHITECTURE.md, "read-only: plugins/analysis/, plugins/orchestrator/, plugins/project-state/"]
sessions:
  - sessionId: 508cc09d-fe9f-4208-86ef-6bdee652e5bc
    label: SYSTEM-ARCHITECT-4
    role: SYSTEM-ARCHITECT-4
    status: sleeping
---

Записать решение ARCH-REQ-1: как требование отделяется от задачи. Нужны: поле capability (обязательное, проверка формулировки — без имени файла, команды, инструмента), правило создания нового требования (newRequirementWhy) против привязки к существующему, chore как путь побочной работы, и правило плана (пункт = proven требование). Назвать компоненты, инварианты, проверки и то, что сломается.
