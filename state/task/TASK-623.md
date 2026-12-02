---
id: TASK-623
kind: task
title: "ARCH: долг доказательств — счётчик, гейт, панель"
status: done
revision: 4
createdAt: 2026-12-02T10:45:54.242Z
updatedAt: 2026-12-02T10:52:33.161Z
boardId: task-mx602rvz-9kcjbq
nonScope: ["не менять продуктовый код — это BACKEND", "не менять профиль и персоны", "не ревизовать 100+ требований", "не трогать развёртывание"]
owner:
  kind: agent
  label: SYSTEM-ARCHITECT-3
  sessionId: 79d14fd9-7b27-4019-af62-5f5b05ae5bad
preset: architect
reqIds: [REQ-331, REQ-332, REQ-333, REQ-334]
resultEvidence: ["analysis_read unproven-requirement-debt rev 7: decisions[2] = ARCH-DEBT-1 (decision, rationale, 5 rejected alternatives)", "docs/ARCHITECTURE.md: CT-DEBT в §2, два инварианта §4, строка §2 про plugins/analysis, страница в §6", "designmap/pages/debt.excalidraw: map_lint 100/100 (map_render отказал: playwright-core не установлен)", "точки кода названы: store.mjs:52,1061,1841,1942; orchestrator.mjs:465,1231-1253; views.mjs:767,772; feed.mjs:255; client.js:3573-3577,3795-3801"]
resultSummary: "ARCH-DEBT-1 записан: долг считает debt(cwd) записи анализа (DEBT_THRESHOLD=10 — одна константа), число идёт в проекции через debtSource, delegate_task отказывает debt_limit при count > threshold без доказанного закрытия, attach/TESTER/CRITIC/read-only проходят, debtWaiver снимает отказ, панель показывает debt.count первым числом. ARCHITECTURE.md обновлён (CT-DEBT, два инварианта, страница карты debt)."
role: SYSTEM-ARCHITECT-3
scope: [docs/ARCHITECTURE.md, "read-only: plugins/analysis/, plugins/state-feed/, plugins/orchestrator/, plugins/project-state-panel/"]
sessions:
  - sessionId: 79d14fd9-7b27-4019-af62-5f5b05ae5bad
    label: SYSTEM-ARCHITECT-3
    role: SYSTEM-ARCHITECT-3
    status: sleeping
---

Записать решение ARCH-DEBT-1: где живёт счётчик и список неподтверждённых требований (один владелец — плагин анализа), как delegate_task читает его и отказывает при долге выше 10 без доказательств в последних закрытиях, как устроены два выхода (доказать / отложить с причиной оркестратором, удалить — владелец), и как панель состояния показывает это число как центральное. Вернуть текст решения для decisions[]: decision, rationale, alternatives, компоненты, инварианты, проверки, откат.
