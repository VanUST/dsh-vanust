---
id: TASK-621
kind: task
title: "ARCH: долг доказательств — счётчик, гейт делегирования, панель"
status: cancelled
revision: 5
createdAt: 2026-12-02T10:37:23.926Z
updatedAt: 2026-12-02T10:44:08.255Z
boardId: task-mx5zru50-n7qocj
nonScope: ["не менять продуктовый код — это BACKEND", "не менять профиль и персоны", "не ревизовать 100+ требований — это отдельная задача оркестратора", "не трогать развёртывание"]
owner:
  kind: agent
  label: SYSTEM-ARCHITECT-2
  sessionId: 8875bddb-951f-4f7a-96e9-9220ec374196
preset: architect
reqIds: [REQ-331, REQ-332, REQ-333, REQ-334]
role: SYSTEM-ARCHITECT-2
scope: [docs/ARCHITECTURE.md, "read-only: plugins/analysis/, plugins/state-feed/, plugins/orchestrator/, plugins/project-state-panel/"]
sessions:
  - sessionId: 8875bddb-951f-4f7a-96e9-9220ec374196
    label: SYSTEM-ARCHITECT-2
    role: SYSTEM-ARCHITECT-2
    status: sleeping
---

Записать решение ARCH-DEBT-1 для долга доказательств: где живёт счётчик и список неподтверждённых требований (один владелец — плагин анализа), как delegate_task читает его и отказывает при долге выше 10 без доказательств в последних закрытиях, как устроены два выхода (доказать / отложить с причиной оркестратором, удалить — владелец), и как панель состояния показывает это число. Вернуть текст решения для decisions[] и назвать компоненты, инварианты, проверки и откат.
