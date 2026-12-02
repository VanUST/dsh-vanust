---
id: TASK-629
kind: task
title: "Ревизия долга: доказать или отложить 144 требования (инструмент + прогон)"
status: done
revision: 5
createdAt: 2026-12-02T11:13:26.348Z
updatedAt: 2026-12-02T11:25:45.386Z
boardId: task-mx61269e-td4bnr
nonScope: ["изменение схемы записи анализа", "продуктовый код плагинов", "профиль и развёртывание", "кейсы (docs/cases/)"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-331, REQ-332, REQ-333, REQ-334]
resultEvidence: ["dry-run: node scripts/debt-revision.mjs → debt before 20; threshold 10; ничего не записано", "apply: 20 → 6 → 0 (два прохода), 4 записи: behaviour-only-cases, openai-codex-signin, role-route-availability, unproven-requirement-debt", "итоговый список: 3 — только requirement-or-task (создана после прогона), порог 10 не нарушен", "make verify exit 0; I-ONE-WRITER закрыт импортом публичного входа plugins/analysis/analysis.mjs", "0 proven: ни одно требование не имело trace-строки proven со свидетельством — по правилу всё отложено с причиной"]
resultSummary: "Ревизия выполнена инструментом scripts/debt-revision.mjs через публичный вход записи анализа: dry-run, затем два прохода --apply; долг 20 → 0 (14 + 6 отложенных с фактическими причинами), make verify exit 0. Доказанных 0 — ни одно требование не имело трассированного свидетельства."
role: BACKEND
scope: [scripts/, docs/analysis/]
---

Сократить долг доказательств с 144 требований до порога 10, не фальсифицируя записи: требование, у которого есть закрытая трассированная задача со свидетельством, перевести в proven с этим свидетельством; требование без задачи или без свидетельства — в deferred с фактической причиной. Нужен инструмент ревизии (scripts/), который идёт через собственный путь записи анализа, сначала dry-run с числами, потом применение; итоговый debt().count и отчёт по каждому изменению.
