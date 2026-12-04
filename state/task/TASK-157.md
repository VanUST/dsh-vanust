---
id: TASK-157
kind: task
title: "Установка корня проекта: project-state 0.1.49 и state-feed 0.1.24"
status: done
revision: 5
createdAt: 2026-12-04T18:59:01.475Z
updatedAt: 2026-12-04T19:15:30.714Z
acceptance:
  - text: "project-state 0.1.49 и state-feed 0.1.24 установлены; sha256 совпадают; kit-update --check без drift."
    done: false
  - text: "После установки названа команда запуска из любого каталога и то, что она должна доказать: событие start с измеренным составом в журнале проекта и drift in-sync."
    done: false
  - text: "Сервер не тронут."
    done: false
boardId: task-mx9cklab-8b5776
nonScope: ["Не перезапускать и не останавливать сервер", "Не править исходники и документы", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-022]
resultEvidence: ["kit-update --apply exit 0: plugins.installed ok, plugins.verified, kit.state-written", "kit-update --check --json после: drift null, plan [], applied [], harness 0.2.2-rc.5, server 3080 running HTTP 401", "Версии из профиля: project-state 0.1.49 929d8fd0…, state-feed 0.1.24 e2928d4c…", "Запись установки: projectRoot \"/home/omega-luler/tasks/dsh-vanust\", appliedAt 18:59:14, 29 плагинов", "Установленный запускатор $DSH_HOME/bin/dsh экспортирует DSH_PROJECT_ROOT (строки 309 и 330); make verify exit 0", "Бэкап reports/deploy-12-04g/backup/ и ~/.dsh/.dsh-kit-backups/20261204-215910/"]
resultSummary: "Корень проекта установлен и записан в состояние установки: project-state 0.1.49 и state-feed 0.1.24 в профиле, projectRoot = рабочее дерево, запускатор экспортирует DSH_PROJECT_ROOT, kit-update --check пуст. Сервер не тронут — новые правила вступают в силу при следующем запуске."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-0.1.49.tgz, plugins/cc-dsh-state-feed-0.1.24.tgz, .dsh-kit-state.json]
---

Поставить финальные архивы корня проекта в профиль и синхронизировать запись состояния.

1. Сверь sha256 двух архивов.
2. Установи штатным путём (`kit-update --apply --keep-model-config --no-tools --port 3080`), чтобы обновились `file:`-ссылки, профиль и `.dsh-kit-state.json` (в нём должен появиться `projectRoot`).
3. Проверь снаружи: версии 0.1.49 и 0.1.24 резолвятся; `kit-update --check --json` — drift null; `make verify` зелёный.
4. Не перезапускай. Назови команду запуска из любого каталога (`cd /home/omega-luler && /home/omega-luler/tasks/dsh-vanust/start.sh` или эквивалент) и что проверить после: `state/events.jsonl` проекта получает событие start с составом, `drift: in-sync`, `/home/omega-luler/state/events.jsonl` больше не пополняется.

Верни: версии, sha, вывод kit-update --check до/после, код make verify, бэкап, что не проверено.
