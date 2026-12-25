---
id: TASK-590
kind: task
title: "DEVOPS — сверить установку и работающую сборку без изменений"
status: done
revision: 6
createdAt: 2026-12-21T14:55:34.091Z
updatedAt: 2026-12-21T16:01:28.090Z
acceptance:
  - text: "Названы команды, вывод и коды: PID/порт/HTTP :3080, установленные версии против package.json/tarball, итог drift, Qwen-мост, git HEAD/status/push, вывод о совпадении работающей сборки с собранными пакетами; ничего не изменено."
    done: false
boardId: task-mxxecli0-p4u06s
chore: true
choreReason: "Сверка фактической установки, работающей сборки и доказательств без изменения развёртывания по прямому указанию владельца."
nonScope: ["Не устанавливать пакеты, не запускать kit-update --apply, не останавливать и не перезапускать :3080", "Ничего не менять в файлах, state, профиле и плагинах; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["ss -ltnp: LISTEN 127.0.0.1:3080 pid=1044011; ps: старт Mon Dec 21 15:15:28 2026; curl http://127.0.0.1:3080/ -> HTTP/1.1 401 Unauthorized", "node scripts/kit-update.mjs --check --json -> exit=0, drift.reason=kit-changed, drift.plugins=[cc-dsh-orchestrator-0.1.158.tgz, cc-dsh-taskboard-0.1.158.tgz], plan=[write-profile-files cordis.patch.yml, install-plugins 0.1.158×2], applied=[]", "Таблица версий: profile/node_modules 0.1.157 orchestrator/taskboard против plugins/*/package.json 0.1.158; role-model 0.1.23, project-state-panel 0.1.154, designmap 1.0.20, test-cases 0.1.93, analysis 0.1.96, project-state 0.1.77 совпадают", "Qwen-мост 127.0.0.1:18081: /health 200, /v1/models 200 (три модели), POST /v1/chat/completions qwen4-max reasoning_effort high -> HTTP 200, finish_reason=stop, reasoning_present=true", "git: HEAD f447a0fd9ec5e239ca0fbe3111c06f1ce40fb6c9 на origin/harness-workflow-baseline; merge-base --is-ancestor 24b1d004... -> exit 0"]
resultSummary: "DEVOPS только чтением сверил установку и работающую сборку: :3080 — PID 1044011, старт 21.12 15:15:28, HTTP 401; установлены orchestrator/taskboard 0.1.157, role-model 0.1.23, project-state-panel 0.1.154, designmap 1.0.20, test-cases 0.1.93, analysis 0.1.96, project-state 0.1.77. Свежие tarball orchestrator/taskboard 0.1.158 (sha256 aeaef499…, 53282d95…) и профиль cordis.patch.yml ещё не установлены; kit-update --check сообщает drift kit-changed, plan [write-profile-files cordis.patch.yml, install-plugins 0.1.158×2], applied []. Qwen-мост 18081 жив: /health 200, /v1/models 200 (qwen4-max, qwen3.8-max, qwen3.8-flash), реальный POST qwen4-max reasoning_effort high — 200 за 2.2 с с содержательным ответом. Git: ветка harness-workflow-baseline, HEAD f447a0fd, remote origin совпадает, оба коммита TASK-588 на remote. Ничего не устанавливалось и не перезапускалось."
role: DEVOPS
---

Только чтение, без установки, правок, остановки и перезапуска. Сверь фактическую установку и работающую сборку dsh-kit: (1) процесс :3080 (PID, время старта, порт, HTTP-ответ), (2) установленные версии плагинов в профиле и node_modules для role-model, orchestrator, taskboard, project-state-panel, designmap, test-cases, analysis, project-state; версии в plugins/*/package.json и собранных tarball с sha256; (3) штатную проверку расхождения (`node scripts/kit-update.mjs --check --json` или существующий механизм) — полный итог, есть ли отличия установленного от профиля и исходников; (4) Qwen-мост на 127.0.0.1:18081: /health, /v1/models, реальный POST /v1/chat/completions для qwen4-max с reasoning_effort high (HTTP-код и содержательный ответ, без печати токенов); (5) git: ветка, HEAD, status, remote, последние коммиты и подтверждение push из TASK-588 (24b1d0046486ac22f9b5d8bf8cf5986412bac70b, f447a0fd9ec5e239ca0fbe3111c06f1ce40fb6c9), без изменений; (6) назови, совпадает ли работающая сборка с последними собранными tarball/исходниками (taskboard/orchestrator 0.1.158, role-model 0.1.23 и др.) и какие версии реально установлены. Не выводи секреты и токены. Верни команды, вывод и коды возврата; ничего не меняй.
