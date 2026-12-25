---
id: TASK-627
kind: task
title: "H11/T1 — BACKEND: оценка, предел и история в пункте плана"
status: done
revision: 9
createdAt: 2026-12-22T11:22:15.883Z
updatedAt: 2026-12-22T14:05:57.712Z
acceptance:
  - text: "Названы изменённые файлы, тесты project-state/analysis (команды/вывод/коды), что не проверено."
    done: false
boardId: task-mxym6gwk-kikvp3
nonScope: ["Не менять taskboard, orchestrator, project-state-panel, profile, docs, production state и :3080; не выводить секреты", "Не вводить новое хранилище и денежный предел; не менять существующие контракты ломающе"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-H31, R-H41]
resultEvidence: ["node --test plugins/analysis/test/*.test.mjs -> tests 110 pass 110 fail 0", "node --test plugins/analysis/test/decision-forecast.test.mjs -> tests 2 pass 2", "case h11-r-h41-... verified rev8, green mxyrzogo-i7zhc-1, red mxyrzk6u-6wlwj-1; case_gate task-mxym6gwk-kikvp3 ok true", "analysis_intake prove R-H41 -> proven"]
resultSummary: "H11/T1: в пункте плана и записях анализа добавлены оценка, история пересмотров, предел времени, факт без сложения параллельного и «не измерено» без нуля; forecast/falsification в требованиях и решениях, история сохраняет before/after с причиной; агент пересматривает forecast/falsification решения, остальные поля — только владелец. Тесты analysis 110/110, project-state 93/93, панель 109/109; кейс R-H41 verified rev8; R-H41 и R-H31 доказаны."
role: BACKEND
scope: [plugins/project-state/lib/, plugins/project-state/index.mjs, plugins/analysis/lib/]
---

По батчу ARCHITECT (task-mxym29um-65h96g) выполнить T1: в plugins/project-state/lib/plan-fields.mjs и проекции состояния добавить аддитивные поля оценки {единица, значение, кто, когда}, истории пересмотров с причиной и предела времени {предел, минимальный полезный результат, дата демонстрации, условия возврата}; запись предела — только владельцем (human-origin), агент не может; факт агрегируется из уже записанных отметок времени детей, прогонов и событий, новое хранилище не вводить; неизвестное — «не измерено», не ноль; старые пункты без полей остаются валидными; прогноз до работы и условие опровержения по ARCH-H-17 в существующих записях требования/решения (плагин analysis) — добавить аддитивно, без второго журнала. Сохранить существующие контракты; тесты project-state и analysis; вернуть изменённые файлы, команды/вывод/коды, что не проверено. Не менять taskboard/orchestrator/panel/profile/docs/state/:3080; не выводить секреты.
