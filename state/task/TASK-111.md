---
id: TASK-111
kind: task
title: "Установить архивы починки гейтов и B11 в живой дом"
status: done
revision: 6
createdAt: 2026-12-04T16:47:23.282Z
updatedAt: 2026-12-04T17:43:33.102Z
boardId: task-mx97vbgy-dqayve
chore: true
choreReason: "Владелец выбрал «развернуть сейчас»: починка гейтов и B11 уже упакованы, но установленный дом держит старые версии, и восемь строк плюс доказательство B-1 не закрываются. Установка пакетов без перезапуска — единственная живая задача развёртывания; в рабочем дереве она ничего не меняет."
nonScope: ["Не перезапускать и не останавливать сервер — это делает владелец", "Не менять код и архивы в дереве", "Не править state/ и docs/", "Не закрывать строки доски"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["node scripts/kit-update.mjs --apply --keep-model-config --no-tools --port 3080 — exit 0, actions=write-launcher,write-profile-files,write-rules,patch-harness-identity,install-plugins,sync-mcp-servers, plugins.verified по всем 30 архивам", "После: kit-update --check --json — drift null, plan [], applied [], harness 0.2.2-rc.5; profileHash e75c9e78… совпал с пересчётом по четырём файлам на диске", "Установленный профиль: analysis 0.1.35, orchestrator 0.1.114, project-state 0.1.42, panel 0.1.84, state-feed 0.1.22, taskboard 0.1.121, test-cases 0.1.54; role-tools.mjs close: ['task_close']; cordis.patch.yml task_close в allow-листе backend; taskboard.mjs change_class_invalid и shellFilesForTask", "Бэкап reports/deploy-12-04/backup/ (8 файлов + SHA256SUMS) и собственный бэкап установщика ~/.dsh/.dsh-kit-backups/20261204-194825/; логи reports/deploy-12-04/", "Поведение нового состава после перезапуска подтверждено в этой сессии: task_update применил changeClass L0→L2 (TASK-111 rev 5→6) — поле, которое старый taskboard 0.1.120 молча игнорировал"]
resultSummary: "Архивы установлены в живой дом: analysis 0.1.35, orchestrator 0.1.114, project-state 0.1.42, panel 0.1.84, state-feed 0.1.22, taskboard 0.1.121, test-cases 0.1.54; kit-update --check после установки даёт drift null, plan [], applied []; бэкап профиля и .dsh-kit-state.json в reports/deploy-12-04/backup/, логи там же. Сервер не перезапускался (PID 494519, curl 401); перезапуск сделал владелец, после чего новое поведение подтвердилось: task_update применил changeClass, чего старый taskboard не делал."
role: DEVOPS
---

Установить собранные пакеты в живой дом без перезапуска и доказать, что установленный состав — новый, а работающий процесс — прежний (его перезапустит владелец).

Шаги:
1. До: `node scripts/kit-update.mjs --check --json --no-tools --port 3080` (записать drift/plan/applied), версии установленных плагинов в профиле `web`, PID сервера, `curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:3080/`.
2. Бэкап: `.dsh-kit-state.json` и файлы профиля, которые установка перезапишет (список и SHA-256), в `reports/deploy-12-04/backup/`.
3. Установка: `node scripts/kit-update.mjs --apply` (штатный порядок; если нужен другой флаг — сверить `--help`). Коды возврата и вывод — в отчёт.
4. После: `kit-update --check --json` — drift 0, plan [], applied []; версии в профиле: taskboard 0.1.121, test-cases 0.1.54, orchestrator 0.1.114, project-state 0.1.42, project-state-panel 0.1.84, analysis 0.1.35; в установленном `role-tools.mjs` — `close: ['task_close']`, в установленном `cordis.patch.yml` — `task_close` в allow-листе BACKEND, в установленном `taskboard.mjs` — `change_class_invalid` и `shellFilesForTask`.
5. Работающий процесс: PID не изменился, `curl` тот же код. Явно сказать, что процесс всё ещё на старых модулях и перезапуск за владельцем.

Верни: команды, выводы, коды возврата, версии до/после, пути бэкапа и логов, что осталось за владельцем. Сервер не перезапускай.
