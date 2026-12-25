---
id: TASK-716
kind: task
title: "B2 — BACKEND: доказательство принадлежит своему требованию"
status: done
revision: 14
createdAt: 2026-12-23T14:12:14.886Z
updatedAt: 2026-12-23T14:26:44.607Z
acceptance:
  - text: "Названы diff, проверки identity/вердиктов/needs_run/класса/проверочной задачи/независимости, миграция и что не проверено."
    done: false
boardId: task-my07oxfm-sn0bvh
nonScope: ["Не менять DSH, :3080, установленный профиль; не выводить секреты", "Не менять другие батчи"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-BUG-3
reqIds: [R-BUG-3]
resultEvidence: ["green my085i28-2lvg8-1; proof R-BUG-3 rev 20", "tests analysis 110/taskboard 152/test-cases 110/orchestrator 139 pass", "runsOf preserves requirementId; expanded case_gate ok"]
resultSummary: "B2 реализован: критерий requirementId#AC-n, атрибуция resultRuns, needs_run для закрытых, класс по области, проверочная задача, перепривязка; дефект runsOf исправлен; R-BUG-3 доказан."
role: BACKEND
scope: [plugins/taskboard/, plugins/analysis/, plugins/test-cases/, plugins/orchestrator/]
---

Реализовать батч B2 из harness-bugfix-design (ARCH-BUG-3, R-BUG-3): (1) идентичность критерия — requirementId#AC-n в покрытии и допуске доказательства (admitCloseRuns), не голый AC-n; прогон не перекрывает чужие требования; (2) resultRuns называет требование каждого прогона, чтобы вердикт требовался только на названное (не blanket все reqIds); (3) needs_run освобождает отложенные/закрытые требования; (4) класс задачи измеряется по changed ∩ области задачи; пустая область — scope_required, не L2 по всему дереву; (5) проверочная задача закрывается прогоном, не покрытием собственных критериев (CRITERIA_UNCOVERED); (6) независимость: кейс линкуется к задаче-реализатору при записи, перепривязка не требует перемера (если возможно) — не ломать существующие кейсы. Сохранить обратную совместимость при чтении старых кейсов; миграция согласована владельцем (breaking), но не ломать уже записанные доказательства без явного решения. Не реализовывать B3; не менять DSH, :3080, установленный профиль; не менять state/analysis без необходимости. Вернуть diff, команды/вывод/коды проверок, миграцию/совместимость и что не проверено.
