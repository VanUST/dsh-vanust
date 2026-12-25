---
id: TASK-639
kind: task
title: "R-H59/BACKEND — пересчёт ограничений tool-families при изменении инструментов"
status: done
revision: 8
createdAt: 2026-12-22T12:32:50.848Z
updatedAt: 2026-12-22T12:56:23.951Z
acceptance:
  - text: "Названы diff, команды/вывод/коды тестов и что не проверено."
    done: false
boardId: task-mxyop93r-hfvtlk
nonScope: ["Не менять profile, настройки Godot, project-state, analysis, taskboard, panel, docs, state и :3080; не выводить секреты", "Не менять поведение PTC-пресетов без строки tool-families"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-H59
reqIds: [R-H59]
resultEvidence: ["node scripts/tool-families-proof.mjs -> 121/121 checks passed exit 0", "node --test plugins/tool-families/test/*.test.mjs -> tests 2 pass 2 fail 0", "case h15-... verified rev4; case_gate task-mxyop93r-hfvtlk ok true", "analysis_intake prove R-H59 -> rev149 proven"]
resultSummary: "tool-families пересчитывает ограничение по отпечатку поверхности инструментов и маркеров проекта; новый инструмент вне allow запрещён; proof 121/121, тесты 2/2; независимый кейс H15 verified rev4 (red 24b1d004 mxyozx9d-kdagm-1, green mxyp01mn-9pil6-1); R-H59 доказан rev149."
role: BACKEND
scope: [plugins/tool-families/, scripts/tool-families-proof.mjs]
---

По решению архитектора (TASK-638) исправить утечку MCP-инструментов в plugins/tool-families: в applyTo хранить отпечаток поверхности инструментов вместе с пресетом — множество имён, которые restrict может маскировать (restrictableNames в lib/policy.mjs), плюс наличие маркеров проекта для projectDeny активного пресета; ранний возврат только если пресет и отпечаток не изменились; при изменении — существующий путь lift+пересчёт, заново раскрывая шаблоны по текущим именам, чтобы исчезнувшие имена не попадали в restrict. Не менять настройки Godot и profile; PTC-сессии без строки политики не трогать. Добавить тест: после применения ограничения регистрируется новый глобальный инструмент вне allow → пересчёт, имя запрещено; существующие тесты. Запустить node scripts/tool-families-proof.mjs и тесты пакета; вернуть diff, команды/вывод/коды, что не проверено. Не менять project-state, analysis, taskboard, panel, docs, state и :3080; не выводить секреты.
