---
id: TASK-601
kind: task
title: "DEVOPS — проверить сборку и :3080 после перезапуска"
status: done
revision: 11
createdAt: 2026-12-21T16:17:53.421Z
updatedAt: 2026-12-21T17:31:22.028Z
acceptance:
  - text: "Названы PID/время старта/HTTP :3080, установленные версии и drift, значения qwen-plus reasoning и architect reasoningEffort в установленном профиле, состояние моста и git; ничего не изменено."
    done: false
boardId: task-mxxh88ev-qxoe7z
chore: true
choreReason: "Сверка установленной сборки и работающего :3080 после перезапуска по прямому продолжению работы."
nonScope: ["Не устанавливать, не перезапускать, не менять файлы и профиль; не выводить секреты", "Ничего не останавливать"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/kit-update.mjs --check --json: ok=true, drift=null, plan=[], applied=[], server.running=true, HTTP 401", "Установленные версии ~/.npm/dsh/profiles/web/node_modules/@cc против plugins/*/package.json: role-model 0.1.23, orchestrator/taskboard 0.1.158, panel 0.1.154, designmap 1.0.20, test-cases 0.1.93, analysis 0.1.96, project-state 0.1.77", "Установленный профиль: qwen-plus.reasoning=xhigh, role-model.roles.architect.reasoningEffort=xhigh, sha256 d9b4b879… совпадает с исходным profile/cordis.patch.yml", ":3080 PID 7260, старт Mon Dec 21 19:36:02 2026, LISTEN 127.0.0.1:3080, HTTP 401", "Qwen-мост 127.0.0.1:18081: /health 200, /v1/models 200 (три модели)"]
resultSummary: "После перезапуска :3080 работает установленная сборка 0.1.158: orchestrator/taskboard 0.1.158, role-model 0.1.23, project-state-panel 0.1.154, designmap 1.0.20, test-cases 0.1.93, analysis 0.1.96, project-state 0.1.77; kit-update --check даёт drift=null, plan=[], applied=[], установленный профиль по sha256 совпадает с profile/cordis.patch.yml. :3080 — PID 7260, старт 19:36:02, HTTP 401 (порт слушается). В установленном профиле подтверждены qwen-plus reasoning=xhigh и role-model.roles.architect.reasoningEffort=xhigh. Qwen-мост 127.0.0.1:18081 отвечает 200 на /health и /v1/models (qwen4-max, qwen3.8-max, qwen3.8-flash). Git HEAD f447a0fd, дерево грязное; DEVOPS ничего не менял."
role: DEVOPS
---

После перезапуска :3080 только чтением проверь фактическое состояние: 1) процесс :3080 (PID, время старта, порт, HTTP-ответ), 2) установленные версии orchestrator/taskboard/role-model и остальных плагинов против plugins/*/package.json и tarball, 3) `node scripts/kit-update.mjs --check --json` — drift и список изменений, 4) в установленном профиле ~/.npm/dsh/profiles/web/cordis.patch.yml看一下 qwen-plus reasoning и role-model.roles.architect.reasoningEffort (ожидается xhigh после правки), не печатать секреты, 5) Qwen-мост 127.0.0.1:18081 /health и /v1/models (без токенов), 6) git HEAD/status. Ничего не устанавливай, не перезапускай, не меняй файлы. Верни команды, вывод, коды и вывод о том, какая сборка реально работает.
