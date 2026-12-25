---
id: TASK-610
kind: task
title: "H07 — живая приёмка на :3080 (новая сессия тестировщика)"
status: done
revision: 8
createdAt: 2026-12-21T17:40:37.731Z
updatedAt: 2026-12-21T17:50:05.339Z
acceptance:
  - text: "Названы runId, команды/вывод/коды, состояние кейса, case_gate и что не проверено."
    done: false
boardId: task-mxxk98bb-e43zv7
chore: true
choreReason: "Живая приёмка H07 после исправления панели; старая сессия тестировщика недоступна после перезапуска."
nonScope: ["Не трогать :3080 (кроме чтения), продукт, профиль, production state/analysis/plan; не выводить секреты", "Временный сервер только на отдельном порту в /tmp и остановить его"]
owner:
  kind: agent
  label: TESTER_H07
preset: tester
resultEvidence: ["runId mxxke2op-6v1oy-1, exit 0, intermediate 9, axe 0, narrow 390=390", "case_gate task-mxq9u54e-8ycncz ok true на rev 12"]
resultSummary: "Живой сценарий H07 на :3080 прошёл после исправления панели: run mxxke2op-6v1oy-1, exit 0; кейс тогда verified rev 12, case_gate ok. Работа выполнена; повторная перепривязка драйвера и подтверждение выполнены в task-mxxketpr-b1noaq."
role: TESTER_H07
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
---

Повторная живая приёмка H07 на :3080 после исправления панели (новый client.js доставлен и :3080 отдаёт новый бандл). Кейс: docs/cases/h07-panel/live.mjs и запись docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json (сейчас failing из-за исправленных дефектов). 1) Запусти node docs/cases/h07-panel/live.mjs на :3080 только чтением; если прошёл — запиши успешный прогон через case_run; проверь Requirements Edit/Change status без падения и Case details в #ps-rail. 2) Если зелёный прошёл, попробуй реальный контрольный отказ на настоящей прошлой версии: изолированная Git-копия (git clone/worktree с .git, не git archive) прежнего коммита до H07 (например 0b06be320549fd599f365a03bcda85d404210cfc) на отдельном порту в /tmp, тот же тест; если не успеваешь или реального отказа нет — сохрани зелёный результат и назови недостающее доказательство, не создавай поломку и не снижай требования. 3) Проверь case_gate по task-mxq9u54e-8ycncz и верни runId, команды/вывод/коды, состояние кейса, case_gate и что не проверено. Временный сервер останови, если запускался.
