---
id: TASK-637
kind: task
title: "H14/TESTER — независимый кейс: пресет reviewer удалён, ревью архитектором"
status: done
revision: 7
createdAt: 2026-12-22T12:19:55.139Z
updatedAt: 2026-12-24T10:25:54.959Z
acceptance:
  - text: "Названы red/green runId, коммит red, вывод/коды, case status/revision и что не проверено."
    done: false
boardId: task-mxyo8mmd-v7miug
nonScope: ["Не менять продукт, profile, state, docs (кроме docs/cases/), analysis и :3080; не выводить секреты", "Не создавать искусственную поломку; red только на реальной прошлой версии"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: R-H56
reqIds: [R-H56]
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»", "STATE: 89 unclosed (open 2, review 86, active 1)"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: TESTER
scope: [docs/cases/h14-reviewer-removed/, docs/cases/]
---

По требованию R-H56 (AC-1: в профиле и списке пресетов нет reviewer, роль REVIEWER отклоняется с понятной причиной; AC-2: одиночное и пакетное ревью выполняет архитектор (preset architect), delegate_review создаёт задачу роли ARCHITECT; AC-3: план/архитектура/термины/документация и тесты оркестратора обновлены) написать независимый исполняемый кейс в docs/cases/h14-reviewer-removed/review.mjs. Кейс должен проверять: в profile/cordis.patch.yml нет preset-reviewer/families.reviewer/route reviewer; импорт оркестратора даёт PRESET_IDS без reviewer и presetForRole('REVIEWER') undefined; поведение delegate_review (обычный и economy) использует ARCHITECT/architect — через доступный продукт или его тестовый harness, не только чтение исходника; документация/план не предлагают пресет reviewer. Записать кейс через case_record (reqId R-H56, linkedTaskId task-mxyngvgk-kqc3zj, criteria AC-1..AC-3, testPath, runCommand), измерить wrong-product red на прошлой версии (git base f447a0 или доступный коммит, где reviewer ещё есть; поведенческий отказ, не импорт), затем green на текущем дереве; обновить coveredCriterionIds на AC-1,AC-2,AC-3; записать verdict R-H56 на green run. Вернуть runId red/green, коммит red, вывод/коды, case revision/status, что не проверено; временные файлы только /tmp, продукт/profile/state/:3080 не менять.
