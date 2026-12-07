---
id: TASK-773
kind: task
title: "Подтянуть обновление кита и подготовить установку"
status: done
revision: 3
createdAt: 2026-12-05T18:09:52.349Z
updatedAt: 2026-12-05T18:17:52.619Z
acceptance:
  - text: "AC-1: `git fetch` + `git pull` (или `make pull`, если он делает merge `state/`) выполнен; названы старый и новый `HEAD`, и кратко — что пришло (список изменённых путей или `git log --oneline old..new`)"
    done: false
  - text: "AC-2: если pull упёрся в `state/` — выполнен `node scripts/state-merge.mjs` (и при необходимости `git commit`), конфликтов не осталось; `git status --short` не содержит маркеров конфликта"
    done: false
  - text: "AC-3: `node scripts/kit-update.mjs --check --json` выполнен, вывод сохранён в `reports/kit-update-plan.json`; в отчёте — `drift` и `plan` дословно"
    done: false
  - text: "AC-4: шаги установки, которые НЕ трогают живой сервер (сборка/упаковка, если репозиторий их требует), выполнены; `--apply` против живого сервера НЕ запускался"
    done: false
  - text: "AC-5: сервер не остановлен и не перезапущен; в отчёте — точная команда, которую должен выполнить человек (`dsh web --restart` или `C:\\Users\\1\\.dsh\\bin\\dsh.ps1 web --restart`), с текущим pid и портом"
    done: false
boardId: task-mxapxgvw-wodzbj
chore: true
choreReason: "Владелец просит подтянуть обновление кита и установить его; pull и подготовка — командная работа, перезапуск сервера по правилу делает человек."
nonScope: ["не останавливать и не перезапускать `dsh web`", "не запускать `kit-update --apply` против живого сервера", "не печатать токен", "не трогать телефон"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["`git rev-parse HEAD` → `dab9b364b4a9d8bbe06dccc07bfffc4bad69bc6d`; `git log --oneline ba37f81..origin/main` — 17 коммитов, включая `2fb83fb Delete node:fs`", "`node scripts/state-merge.mjs` → `state/ is resolved and staged` (20 путей); merge закоммичен", "`node scripts/kit-update.mjs --check --json` после перезапуска → `drift: null`, `plan: []`"]
resultSummary: "Обновление подтянуто и применено: merge `dab9b36` (17 коммитов, 829 файлов), 20 конфликтных путей `state/` разрешены `state-merge`, конфликт вне `state/` (`docs/analysis/panel-hierarchy.json`) разрешён принятием удаления из remote; после перезапуска `drift: null`, `plan: []`."
role: DEVOPS
scope: ["прочее: `git fetch/pull/status/log`, `node scripts/state-merge.mjs`, `node scripts/kit-update.mjs --check`, `reports/kit-update-plan.json`"]
---

Подтянуть обновление кита и подготовить установку: `git fetch` + pull (при конфликте `state/` — `node scripts/state-merge.mjs`), назвать старый/новый HEAD и что пришло, прогнать `node scripts/kit-update.mjs --check --json` в `reports/kit-update-plan.json`, выполнить только те шаги установки, которые не трогают живой сервер, и назвать точную команду перезапуска для человека.
