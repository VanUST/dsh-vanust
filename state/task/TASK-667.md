---
id: TASK-667
kind: task
title: "B19 Класс invariant и регистры контрактов"
status: done
revision: 9
createdAt: 2026-12-03T20:14:16.600Z
updatedAt: 2026-12-03T20:19:15.698Z
acceptance:
  - text: "класс invariant допускается только при зелёных кейсах затронутых требований до начала и без правки docs/cases в диффе; иначе отказ invariant_unproven"
    done: false
  - text: "у контракта два регистра behaviour|implementation, поведенческий меняется только операцией change"
    done: false
  - text: "правка docs/cases в invariant-диффе отклоняется с кодом; на пустой библиотеке — отказ"
    done: false
  - text: "make test ONLY=orchestrator и make test ONLY=test-cases зелёные; make verify зелёный"
    done: false
boardId: task-mx7ztkal-tvn7zx
nonScope: ["Ветки strangler/big-bang и contract_busy — отдельной задачей", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: W-2
reqIds: [W-2]
resultEvidence: ["Кейсы: AC-1 invariantnaya-migratsiya-... (mx7zysw6-9uane-1), AC-2 registry-kontraktov-... (mx7zyzkr-cmmqi-1), AC-3 invariant-delegatsiya-... (mx7zz3an-w25j2-1) — verified, 10/10, красные на b462f00", "tests/b19/invariant.test.mjs 3/3; make test ONLY=orchestrator 14/14, ONLY=test-cases 12/12, ONLY=analysis 6/6; make verify зелёный", "analysis 0.1.30, orchestrator 0.1.110, taskboard 0.1.115"]
resultSummary: "B19 закрыта: класс invariant допускается только при измеренно зелёном кейсе затронутого требования и без правки docs/cases (иначе invariant_unproven / invariant_criteria_changed / invariant_cases_edit); у контракта регистр behaviour меняется только операцией change, implementation — только mode invariant. Три кейса по критерию, красные на версии до правки."
role: BACKEND
scope: [plugins/orchestrator/, plugins/analysis/, plugins/test-cases/, tests/b19/]
---

Ввести четвёртый класс изменения `invariant` для миграций.

По решению ARCH-MIGRATION-1 (docs/analysis/init-wave3.json):
1. Класс `invariant` допускается только при измеренно зелёных кейсах затронутых требований до начала и без правки `docs/cases` в диффе; на пустой библиотеке — отказ `invariant_unproven`.
2. У контракта два регистра: `behaviour` (обещание владельцу, меняется только операцией `change`) и `implementation` (внутренний, версионируется миграцией).
3. Правка `docs/cases` в `invariant`-диффе отклоняется с кодом, а не проходит молча; `criteriaHash` не меняется.

Проверки: кейсы под `tests/b19/`, `make test ONLY=orchestrator`, `make test ONLY=test-cases`, `make verify`.

Ответ: как допускается класс, коды отказов, что не проверено. Верни сводку в задачу.
