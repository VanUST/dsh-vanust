---
id: TASK-577
kind: task
title: "Внести H13 «Надёжность исполнения и честные отказы» в план и запись анализа"
status: done
revision: 8
createdAt: 2026-12-21T12:24:57.387Z
updatedAt: 2026-12-21T13:11:53.544Z
acceptance:
  - text: "В записи анализа есть R-H52–R-H55 с capability, acceptance, owner-цитатами и ARCH-H-23; analysis_check без ошибок."
    done: false
  - text: "В HARNESS-PLAN.md и state/plan есть H13 order 55, proposed, L2, independent, требования R-H52–R-H55; state/req зеркала созданы; код не менялся."
    done: false
boardId: task-mxx8z992-oj79px
chore: true
choreReason: "Внесение согласованного с архитектором пункта плана H13 и требований R-H52–R-H55 по прямому запросу владельца."
nonScope: ["Не менять плагины, панель, docs/ARCHITECTURE.md, docs/GUIDE.md, profile, :3080", "Не менять R-H51 (порог Qwen) и существующие R-H01–R-H50"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["analysis_read/meta: rev 110, status ready, check {ok:true, errors:0, warnings:0}, fingerprint cdf060095ba42a7705e0ca7f9d0de1d37faeaf629c505d786e59cdfd501bf1bb matches true.", "PLAN-013: itemId H13, order 55, status proposed, verification independent, 5 связей (R-H51–R-H55); HARNESS-PLAN.md раздел H13 между H05 и H06.", "mirror ok:true; check-documentation --documents-only documentation ok; exit 0."]
resultSummary: "Согласованный с архитектором H13 внесён в план: R-H52–R-H55 с capability/acceptance/owner-цитатами, ARCH-H-23 как предложение, PLAN-013 order 55, proposed, independent, L2; HARNESS-PLAN.md обновлён; состояние анализа rev 110 ready, check 0 ошибок; зеркала созданы."
role: BACKEND
scope: [docs/analysis/harness-evolution.json, HARNESS-PLAN.md, state/plan/, state/req/]
---

Внести согласованное с архитектором решение в план harness-evolution: новый пункт H13 «Надёжность исполнения и честные отказы» (order 55, между H05 и H12, L2, verification independent, proposed) с требованиями R-H52–R-H55 (не R-H51 — он занят порогом компакции Qwen): R-H52 — доказанно исчезнувший исполнитель получает конечное состояние (blocked с причиной/сессией), reconcile по триггеру, не только при загрузке; R-H53 — результат ребёнка сохраняется до завершения, прерванный wait отдаёт последнее сохранённое состояние/результат; R-H54 — явно заданный маршрут не подменяется молча, таймаут probe отделён от отказа авторизации, владелец видит результат probe; R-H55 — механическая правка только scope переносит существующий человеческий слой либо отказ называет идентификатор и способ исправления. Источники — дословные сообщения владельца о сбоях (TASK-489/491/493/495, task_wait, TASK-483/484/485, human_required/human_identifier_unglossed) и ответ архитектора Qwen (file:line). Записать требования через analysis_upsert с capability, acceptance, source owner (цитаты владельца), newRequirementWhy при необходимости; записать ARCH-H-23 как предложенное архитектурное решение с rationale, alternatives, components, invariants, checks, rollback; обновить HARNESS-PLAN.md и зеркала state/plan (H13 proposed) и state/req/REQ-xxx (R-H52–R-H55); не менять код, docs/ARCHITECTURE.md, docs/GUIDE.md, панель; проверить analysis_check и план; вернуть команды/вывод/коды и что не проверено. Если plan generator/зеркала требуют другой путь — использовать существующий механизм, не hand-edit проекции. Не раздувать: одна запись H13 и четыре требования.
