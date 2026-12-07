---
id: TASK-750
kind: task
title: "Финальная установка: taskboard 0.1.126 и state-feed 0.1.23"
status: done
revision: 5
createdAt: 2026-12-04T18:40:00.459Z
updatedAt: 2026-12-04T18:59:02.350Z
acceptance:
  - text: "taskboard 0.1.126 и state-feed 0.1.23 установлены; sha256 совпадают; версии резолвятся из профиля снаружи."
    done: false
  - text: "kit-update --check не показывает drift; сервер не тронут."
    done: false
  - text: "Названы команда перезапуска через ./start.sh и проверки после."
    done: false
boardId: task-mx9bw4ua-scs04y
nonScope: ["Не перезапускать и не останавливать сервер", "Не править исходники и документы", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-341]
resultEvidence: ["sha256 совпали: taskboard 0.1.126 7832ac9d…, state-feed 0.1.23 af4830a9…", "kit-update --check до: drift.plugins [state-feed 0.1.23, taskboard 0.1.126]; после: drift null, plan [], applied [], exit 0", "kit-update --apply (exit 0): plugins.installed ok, plugins.verified, kit.state-written profileHash 457e41c0… = пересчёт по четырём файлам профиля", "Версии из профиля: taskboard 0.1.126, state-feed 0.1.23; make verify exit 0; сервер не тронут — PID 587334, curl 401", "Бэкап reports/deploy-12-04f/backup/ и ~/.dsh/.dsh-kit-backups/20261204-214009/"]
resultSummary: "Финальная пара архивов установлена штатным установщиком, запись состояния синхронизирована: kit-update --check даёт drift null и пустой план, версии резолвятся из профиля, make verify зелёный. Сервер не тронут — новые версии вступят в силу после перезапуска владельцем."
role: DEVOPS
scope: [plugins/cc-dsh-taskboard-0.1.126.tgz, plugins/cc-dsh-state-feed-0.1.23.tgz, .dsh-kit-state.json]
---

Поставить финальные два архива в профиль и синхронизировать запись состояния, не трогая сервер.

1. Сверь sha256 двух архивов.
2. Установи штатным путём (`kit-update --apply --keep-model-config --no-tools --port 3080` или эквивалент), чтобы обновились и `file:`-ссылки, и `.dsh-kit-state.json`.
3. Проверь снаружи: версии 0.1.126 и 0.1.23 резолвятся; `kit-update --check --json` — drift null, plan пуст; `make verify` зелёный.
4. Не перезапускай. Назови команду (`cd /home/omega-luler/tasks/dsh-vanust && ./start.sh`) и что проверить после: событие старта с составом, `drift: in-sync`, закрытие TASK-141 своим кейсом.

Верни: версии, sha, вывод kit-update --check до/после, код make verify, бэкап, что не проверено.
