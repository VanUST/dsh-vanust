---
id: TASK-608
kind: task
title: "H07 — живая приёмка после исправления панели (чистая задача)"
status: cancelled
revision: 7
createdAt: 2026-12-21T17:37:51.877Z
updatedAt: 2026-12-21T17:50:21.859Z
acceptance:
  - text: "Названы runId, команды/вывод/коды, состояние кейса, case_gate и что не проверено."
    done: false
boardId: task-mxxk5lqc-7dy0j1
chore: true
choreReason: "Живая приёмка H07 после исправления панели; не реализация требования."
nonScope: ["Не трогать :3080 (кроме чтения), продукт, профиль, production state/analysis/plan; не выводить секреты", "Временный сервер только на отдельном порту в /tmp и остановить его"]
owner:
  kind: agent
  label: TESTER
preset: tester
role: TESTER
scope: [docs/cases/h07-panel/, docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json]
---

Повторная живая приёмка H07 на :3080 после исправления панели (новый client.js уже доставлен и сервер перезапущен). Кейс: docs/cases/h07-panel/live.mjs и запись docs/cases/h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne.json (сейчас status failing из-за дефектов, теперь исправленных). 1) Запусти node docs/cases/h07-panel/live.mjs на :3080 только чтением (без перезапуска и правок продукта/профиля/state); если сценарий прошёл — запиши успешный прогон через case_run; проверь Requirements Edit/Change status без падения и Case details в правой колонке #ps-rail. 2) Если зелёный прошёл, попробуй реальный контрольный отказ на настоящей прошлой версии: изолированная Git-копия (git clone/worktree с .git, не git archive) прежнего коммита до H07 (например 0b06be320549fd599f365a03bcda85d404210cfc) на отдельном порту в /tmp, тот же тест и браузер подключён к этой копии; если не успеваешь или реального отказа нет — сохрани зелёный результат и назови недостающее доказательство, не создавай поломку и не снижай требования. 3) Проверь case_gate по task-mxq9u54e-8ycncz и верни runId, команды/вывод/коды, состояние кейса, case_gate и что не проверено. Временный сервер останови, если запускался.
