---
id: TASK-645
kind: task
title: "ARCH: сверка абзаца политики с CT-REQUIREMENT"
status: done
revision: 7
createdAt: 2026-12-02T12:58:38.360Z
updatedAt: 2026-12-02T13:04:49.209Z
boardId: task-mx64tgx5-j6qxk4
chore: true
choreReason: "Проверка согласованности нового абзаца политики оркестратора с контрактом CT-REQUIREMENT — ревью текста, требование не добавляется."
nonScope: ["правки кода, профиля, документов", "развёртывание и перезапуск"]
owner:
  kind: agent
  label: SYSTEM-ARCHITECT-5
  sessionId: bb59decc-8a9e-4ad4-b6e5-28a8f99c6650
preset: architect
resultEvidence: ["вердикт: расходится в двух пунктах (source_required, initiative_single_requirement — фантомы) и неточен в двух (пункт плана без стоящего кейса, newRequirementWhy без условия)", "docs/ARCHITECTURE.md :44, :81, :82 — контракт и инварианты приведены к коду архитектором", "plugins/orchestrator/orchestrator.mjs:500 — абзац исправлен: фантомные отказы сняты, добавлены стоящий кейс, flaky, три выхода", "второй проход: единственное оставшееся расхождение — flaky — исправлено в политике"]
resultSummary: "Сверка завершена: устранены расхождения политики и контракта с кодом — два фантомных отказа сняты, пункт плана получил условие стоящего кейса, newRequirementWhy — условие, добавлен flaky, три выхода вместо двух."
role: SYSTEM-ARCHITECT-5
scope: ["read-only: plugins/orchestrator/, docs/ARCHITECTURE.md, plugins/analysis/, plugins/project-state/"]
sessions:
  - sessionId: bb59decc-8a9e-4ad4-b6e5-28a8f99c6650
    label: SYSTEM-ARCHITECT-5
    role: SYSTEM-ARCHITECT-5
    status: sleeping
---

Проверить, что абзац политики оркестратора о трёх видах работы (требование-возможность, задача, побочная работа) не расходится с контрактом CT-REQUIREMENT и реализованным поведением, и вернуть вердикт с пунктами расхождения, если они есть.
