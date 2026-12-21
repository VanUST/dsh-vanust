---
id: TASK-509
kind: task
title: "H04 — свести ask в одну операцию и проверить корневую сессию"
status: done
revision: 7
createdAt: 2026-12-19T08:47:52.240Z
updatedAt: 2026-12-21T12:21:32.359Z
acceptance:
  - text: "Правила ask живут в одной функции; команда и инструмент — оболочки; инструмент ask отказывает не корневой сессии; прежнее поведение и тесты сохранены."
    done: false
  - text: "Тесты taskboard/orchestrator/panel проходят; названы команды, вывод, коды возврата и что не проверено."
    done: false
boardId: task-mxu6cd6n-trkcl5
nonScope: ["Не менять docs/, docs/cases/, docs/analysis/harness-evolution.json, state/, HARNESS-PLAN.md", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–11; не перезапускать :3080; не выводить секреты", "Не начинать H06–H10; не менять plugins/analysis, plugins/test-cases, plugins/role-model"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H08, R-H09, R-H10, R-H11, R-H26]
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/, plugins/project-state-panel/]
---

Исправь находки ревью H04–H05 по H04: (1) одна операция ask в одном владельце — логика брифа, одного открытого вопроса, номера вопроса, проверки маршрута, доставки, снимка и briefHash не должна дублироваться в команде apply-command.mjs:60–66,73–109 и в инструменте apply-tools.mjs:476–511; команда и инструмент — тонкие оболочки над одной функцией; (2) инструмент ask должен проверять, что вызывающий — корневая сессия чата; (3) сохрани поведение: полный бриф из 10 полей, waitUntil/просрочка, architect_answer_stale, один открытый вопрос, идемпотентность messageId, запрет fallback и архитектор только Astra xhigh, architect_busy, /architect ask/read, reply; (4) обнови тесты в plugins/taskboard/test/ и plugins/orchestrator/test/ (включая отказ инструмента ask не корневой сессии и одну функцию для команды и инструмента); (5) не трогай docs/cases/ (чистку дублей кейсов и новый кейс сделает TESTER отдельно), docs/, state/, требования; :3080 не перезапускай. Запусти тесты taskboard/orchestrator/panel и верни команды/вывод/коды возврата и что не проверено.
