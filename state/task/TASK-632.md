---
id: TASK-632
kind: task
title: "Реализация: требование-возможность и задача-шаг (ARCH-REQ-1)"
status: done
revision: 4
createdAt: 2026-12-02T11:25:43.721Z
updatedAt: 2026-12-02T11:46:56.772Z
boardId: task-mx61hzae-ro0sz5
nonScope: ["ревизия 62 записей и 322 требований — отдельная задача", "профиль, персоны, развёртывание", "кейсы (docs/cases/)"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 90b14019-a15c-42e0-953d-dd055e7f7f39
preset: backend
reqIds: [REQ-335, REQ-336, REQ-337]
resultEvidence: ["продуктовый прогон /tmp/capability-product.mjs: CREATED true, MISSING false capability_required, ACTION false capability_action, WHY false new_requirement_why_required, OLD_READ ready=true warnings=1, PLAN_ROW 1 из 3, DEFICIT, NO_JOURNAL", "отказ доски: REFUSED false req_required с тремя выходами; CHORE true", "тесты: 121 pass; analysis 6/6; orchestrator 13/13; make verify exit 0", "перепакованы analysis 0.1.25, orchestrator 0.1.97, project-state 0.1.35, taskboard 0.1.104"]
resultSummary: "CT-REQUIREMENT реализован: capability обязательна при добавлении/смене текста (capability_required/capability_action), предупреждение capability_missing на чтении, newRequirementWhy для добавленного требования, три выхода в отказе доски, план по proven+capability с производным списком дефицита; продуктовый прогон и тесты 121 pass, make verify exit 0."
role: BACKEND
scope: [plugins/analysis/, plugins/orchestrator/, plugins/taskboard/, plugins/project-state/]
sessions:
  - sessionId: 90b14019-a15c-42e0-953d-dd055e7f7f39
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Реализовать CT-REQUIREMENT по ARCH-REQ-1: обязательный capability у требования (отказ на записи capability_required/capability_action, предупреждение capability_missing на чтении), newRequirementWhy для добавленного требования, три выхода в отказе делегирования, план по proven-возможностям с производным списком «proven без capability» и без списка открытых задач журнала. Доказать тестами и make verify.
