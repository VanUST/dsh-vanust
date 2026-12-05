---
id: TASK-636
kind: task
title: "B5 Авария и тяжесть: класс строки и обход очереди владельцем"
status: done
revision: 10
createdAt: 2026-12-02T21:00:35.160Z
updatedAt: 2026-12-03T18:48:38.947Z
acceptance:
  - text: "incident-задача стартует при 11 незакрытых строках доски, improvement при тех же условиях получает board_limit"
    done: false
  - text: "агент без цитаты владельца получает отказ на class=incident и на severity"
    done: false
  - text: "резерв полосы: не больше двух incident одновременно, из них один blocker"
    done: false
  - text: "make test ONLY=taskboard и tests/b5 зелёные; index.json и строка доски читаются панелью"
    done: false
boardId: task-mx6m19np-m73yna
nonScope: ["Вытеснение и чекпоинт — задача B6", "Классификатор L0/L1/L2 — задача B7", "Панель: её экраны не переделываются, только показ новых полей", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: W-1
reqIds: [W-1]
resultEvidence: ["case_gate B5 → ok=true, blockers=[], покрытие AC-1..AC-3; прогоны mx7wqvwj-4ynt0-1, mx7wqxqp-ave2f-1, mx7wr091-sljin-1 (9/9 каждый), красные mx7w2p2o-wcir4-1, mx7w2sv9-51vd4-1, mx7w2wta-84nsr-1 на f994167 (1/9)", "tests/b5/incident.test.mjs 4/4; make test ONLY=taskboard 20/20; make verify 0 (11/11, 73 PASS)", "plugins/cc-dsh-taskboard-0.1.110.tgz и orchestrator 0.1.103, panel 0.1.79"]
resultSummary: "B5 закрыта на измерении: строка задачи несёт класс, тяжесть и автора класса; incident и severity принимаются только от владельца или агента с дословной цитатой; incident проходит мимо потолка доски в пределах полосы (два incident, один blocker); проекция и панель показывают класс. Драйвер 9/9 на текущем дереве, 1/9 на версии до правки; три кейса verified, case_gate ok."
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/, tests/b5/]
steps: ["Поля class/severity/classBy в строке задачи и в журнале", "Отказ агенту без цитаты владельца на incident и severity", "incident обходит board_limit, но не потолок: зарезервированная полоса ≤2", "Проекция доски и панель показывают класс и тяжесть", "Кейсы: incident при 11 незакрытых стартует, improvement — нет; без цитаты — отказ"]
stepsDone: 0
---

Дать строке задачи класс и тяжесть, чтобы авария владельца проходила вперёд работы, не обходя потолок доски.

По решению ARCH-INCIDENT-1 (docs/analysis/init-wave3.json):
1. У строки задачи появляются `class` (`incident|committed|improvement`), `severity` (только у incident) и `classBy {by: owner|agent, quote?}`; поля пишутся в журнал и видны в проекции.
2. `class: incident` и `severity` ставит только владелец или агент с дословной цитатой владельца; без неё — отказ с кодом (например `incident_owner_required`), по образцу существующих отказов `withdrawal_owner_only`.
3. `incident` не считается работой в полёте и проходит мимо `board_limit`, но не мимо потолка: зарезервированная полоса — не больше двух incident одновременно, из них один blocker; при переполнении полосы — отказ.
4. Проекция доски и панель показывают класс и тяжесть в строке; форма `index.json` остаётся читаемой текущей панелью (новые поля аддитивны).

Проверки: `node --test tests/b5/*.test.mjs` (создать под кейсы), `make test ONLY=taskboard`, `make verify` 20/20; форма index.json не ломает панель (её тесты 40/40).

Ответ: что добавлено, коды отказов, прогоны, что не проверено. Верни сводку в задачу.
