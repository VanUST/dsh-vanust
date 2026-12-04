---
id: TASK-056
kind: task
title: "E1 Инструменты роли выводятся из её работы, ключ обязателен"
status: done
revision: 19
createdAt: 2026-12-03T19:43:11.467Z
updatedAt: 2026-12-03T19:52:39.934Z
acceptance:
  - text: "у каждой роли набор инструментов выводится из её работы, а не задаётся вручную по одному"
    done: false
  - text: "инструмент без ключа доступа не монтируется, и это видно (роль не получает его в ростере)"
    done: false
  - text: "проверка ловит роль, у которой инструмент есть в реестре, но нет ключа"
    done: false
  - text: "make test ONLY=orchestrator (кроме известного карантина) и make verify зелёные"
    done: false
boardId: task-mx7ypl5f-ru1ihq
nonScope: ["Оракул в брифе — REQ-012", "Протокол разрыва — REQ-013", "Метрики и мутации — REQ-014", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: REQ-011
reqIds: [REQ-011]
resultEvidence: ["Кейсы: AC-1 nabor-instrumentov-roli-... (mx7z0r3k-2anwb-1), AC-2 klyuchevoy-instrument-bez-servisa-... (mx7z0wt7-sg183-1), AC-3 proverka-lovit-rol-... (mx7z11g0-w9rcr-1) — verified, 11/11, красные на f4f2251 (6/11)", "audit-preset-composition --surface-lint → ok — 12 presets, 18 global kit tool(s), 4 retired name(s), exit 0; до выравнивания падал на job, case_case, designmap, bash у docs/orchestrator", "tests/e1/role-tools.test.mjs 4/4; make test ONLY=orchestrator 14/14; make verify зелёный; orchestrator 0.1.107 sha256 0feec0ed…"]
resultSummary: "E1 закрыта: набор инструментов роли выводится из её работы (ROLE_WORK + WORK_TOOLS), а профиль сверяется с выводом проверкой в make verify — нехватка инструмента и ключевой инструмент без сервиса дают наблюдаемый отказ. Проверка поймала реальные расхождения профиля (job, case_case, designmap, bash), они исправлены в источнике. Три кейса по критерию, красные на реализации с пустыми omit и валидаторами."
role: BACKEND
scope: [plugins/orchestrator/, profile/, scripts/, tests/e1/]
---

Инструменты роли выводятся из её работы, а инструмент без ключа не монтируется.

По требованию REQ-011:
1. Набор инструментов роли собирается из её работы (персона, роль, пресет) — один источник, а не ручной список по одному инструменту.
2. Инструмент, которому нужен ключ доступа, без ключа не монтируется; роль его не получает, и это видно в ростере, а не тихо.
3. Проверка ловит роль, у которой инструмент объявлен, но ключа нет — наблюдаемый отказ.

Проверки: кейсы под `tests/e1/`, `make test ONLY=orchestrator` (кроме известного карантина), `make verify`.

Ответ: как выводится набор, как проверяется ключ, что не проверено. Верни сводку в задачу.
