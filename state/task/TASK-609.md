---
id: TASK-609
kind: task
title: "P1+P3+P4: комментарии, политики и персоны по наряду (L0)"
status: done
revision: 8
createdAt: 2026-12-01T20:35:18.152Z
updatedAt: 2026-12-01T20:58:05.369Z
boardId: task-mx55ovno-1k74gc
chore: true
choreReason: "Патчи P1/P3/P4 утверждённого владельцем наряда «Поверхность промпта и её честность»: текстовые правки персон, политик и комментариев по найденным дефектам; новых требований не вводят."
nonScope: ["scripts/audit-preset-composition.mjs и Makefile — линт уже поставлен", "таблица required output (FR3) — отдельная задача", "маршрут ролей (role-route-availability) — в review", "восстановление доски (taskboard-restore-from-ledger) — после ARCH", "перезапуск сервера"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-324]
resultEvidence: ["reports/naryad-p1-p3-p4.md — дословные тексты; применены P1 (1-9, 11-12; P1.10 по наряду), P1.3 оговорка, P2.4, P3.1-3.4, P4 (12 персон)", "audit --personas: orchestrator 1559→1808, architect 3292→3229 (net −63), ux 2210→2501, presenter 3414→3638, backend 2330→2773, devops 2885→3217, research 2136→2457, gatherer 2735→2923, reviewer 2092→2516, critic 2787→2840, tester 3365→3651", "audit --surface-lint: ok — 12 presets, 18 global kit tools, 4 retired; EXIT:0", "make verify по шагам: portability 20/20, boundaries, documentation, glossary, role-table ok, prompt-playbooks, schema-lint, preset-configs 147 rows, surface-lint, identity-guard — все exit 0", "make test ONLY=orchestrator — 12/12, orchestrator-policy-proof 19/19; orchestrator перепакован 0.1.90→0.1.91, tarball:matches-source PASS", "P1.3: case_update оставлен — plugins/test-cases/test-cases.mjs:103 INTAKE_TOOLS его называет, check-role-table требует согласия; комментарий приведён к фактическому allow"]
resultSummary: "P1+P2.4+P3+P4 применены по дословному файлу наряда: 11 комментариев приведены к коду, политики ROOT/CHILD получили HOST-абзац, секреты, read-only оболочку и поведение после отказа, 12 персон — точные имена инструментов, 1–2 навыка и условие остановки. Архитектор net −63 B; линт зелёный; все 10 шагов verify по отдельности exit 0; тесты orchestrator 12/12. P1.3: case_update оставлен по политике-владельцу test-cases, комментарий исправлен. Блокер: context-budget OOM."
role: BACKEND
scope: [profile/cordis.patch.yml, plugins/orchestrator/orchestrator.mjs]
---

Применить утверждённые патчи корректности P1+P3+P4: комментарии профиля привести к коду, политики ROOT/CHILD дополнить четырьмя правилами, 12 персон получить точные имена инструментов, 1–2 навыка и условие остановки. Текст — дословно по списку ниже; после — байты и линт. Это L0: без новых правил, без пересказа политики в персонах.
