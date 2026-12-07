---
id: TASK-860
kind: task
title: "Панель: экран «План» читает plan.json и не считает план сам"
status: done
revision: 6
createdAt: 2026-12-06T18:39:19.852Z
updatedAt: 2026-12-06T18:50:45.711Z
boardId: task-mxc6qnh5-96diwn
nonScope: ["plugins/project-state/ — не менять, plan.json уже выпускается", "Действия владельца (приём требования, создание задачи, история) — отдельная задача", "Другие режимы панели (Board, Design map, Tests & trace) — не перерабатывать", "Живой сервер 3080 не трогать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-357]
resultEvidence: ["node --test \"plugins/project-state-panel/test/*.test.mjs\" → ℹ tests 55, pass 55, fail 0, EXIT=0", "Настоящий ProjectStatePage с реальными данными: план из projections, READS включает state/views/plan.json, счётчики 37/20/неизвестно/6/0/4/0/0, группы 0/4/27/0/0/6, ROWS 2 уникальных, EXIT=0", "Файла нет → «План не измерен», причина ENOENT, PLAN_MD_LINK_PRESENT true, ROWS 0", "Файл неполон → причина «plan.json is marked incomplete: docs/analysis/broken.json…», ссылка есть, ROWS 0", "plan.json, перечисляющий требование дважды, отклоняется, а не рисуется дважды", "node plugins/project-state-panel/bench/first-paint.mjs → firstContentMs 34.5, EXIT=0", "Правило групп по-прежнему доказано в ядре: plan-json.test.mjs 6/6, EXIT=0"]
resultSummary: "Экран «План» читает state/views/plan.json и не пересчитывает план: PLAN_GROUPS/planGroupsOf удалены из клиента, правило групп осталось одно — в ядре. При отсутствии, неполноте или чужой схеме экран говорит «План не измерен» с причиной и ссылкой на plan.md; inDebt null читается как «неизвестно»; файл с дублем требования отклоняется. 55/55 тестов панели."
role: BACKEND
scope: [plugins/project-state-panel/]
---

Переключить экран «План» панели состояния на машинный вид ядра и убрать из клиента вторую группировку.

Сейчас: ядро выпускает state/views/plan.json (сделано: plugins/project-state/lib/views.mjs, renderPlanJson; каждая строка ровно в одной группе, счётчики, отсрочка, открытые задачи, решения, черновики/архив отдельно). Клиент панели этого файла не читает: PlanMode (~3070) строит инициативы и группы сам из docs/analysis/*.json и index.json через PLAN_GROUPS/planGroupsOf.

Сделай:
1. Клиент читает state/views/plan.json (как coverage.json — один раз при открытии панели, с проверкой schemaVersion и complete). Экран рисует инициативы, группы, счётчики, отсрочку, открытые задачи и решения из файла; фильтры, сортировка и раскрытие требования остаются.
2. Из клиента удали PLAN_GROUPS и planGroupsOf (и их тест plan-groups.test.mjs, если он проверяет только правило групп) — правило живёт в ядре. Если тест можно переписать на проверку рендера из plan.json, перепиши; не ослабляй проверки.
3. Если plan.json отсутствует, неполон или несовместим — экран говорит «не измерено» с причиной и даёт ссылку на state/views/plan.md; свой план не строит.
4. Черновики и автоархив показывай из drafts/archived; inDebt === null читай как «неизвестно», не ноль.
5. Тест: панель рендерит план из фикстуры plan.json без docs/analysis (или с пустыми) и не дублирует требования; отсутствующий/неполный файл даёт «не измерено».
6. Прогони node --test \"plugins/project-state-panel/test/*.test.mjs\" и приведи вывод и код возврата.

Клиент — только чтение проекции; записей новых нет.
