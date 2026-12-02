---
id: TASK-633
kind: task
title: "Архив долга прошлого: 322 требования закрыть задним числом (по решению владельца)"
status: done
revision: 5
createdAt: 2026-12-02T11:32:29.361Z
updatedAt: 2026-12-02T12:01:33.359Z
boardId: task-mx61qogr-2zx506
nonScope: ["запись requirement-or-task и её требования", "код плагинов", "кейсы"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-335, REQ-336, REQ-337, REQ-338, REQ-339]
resultEvidence: ["dry-run: 106 требований в 31 записи предложены к rejected; requirement-or-task kept", "apply: statuses 5 planned, 212 proven, 106 deferred, 3 rejected → 5 planned, 212 proven, 0 deferred, 109 rejected", "повторный прогон: 0 изменений (идемпотентно)", "сверка со снимком: тексты/acceptance/capability не изменены, proven не тронуты, статусы записей не менялись, все 106 причин содержат цитату решения владельца", "check-documentation и check-glossary: ok"]
resultSummary: "Архив долга прошлого выполнен по решению владельца: 106 deferred требований в 31 записи переведены в rejected с дословной цитатой решения, 212 proven не тронуты, 5 planned остались в активной работе; повторный прогон идемпотентен, тексты и критерии не изменены."
role: BACKEND
scope: [scripts/, docs/analysis/]
---

Архивировать долг прошлого по решению владельца: расширить scripts/debt-revision.mjs флагом --archive, который переводит требования со статусом planned и deferred в rejected с причиной-цитатой решения владельца, кроме записи requirement-or-task (активная работа) и кроме proven. Сначала dry-run с числами, затем --apply; отчёт по записям и итог.
