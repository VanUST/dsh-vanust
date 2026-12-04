---
id: TASK-162
kind: task
title: "Установка project-state 0.1.50"
status: done
revision: 4
createdAt: 2026-12-04T19:20:43.903Z
updatedAt: 2026-12-04T19:21:32.502Z
acceptance:
  - text: "project-state 0.1.50 установлен, sha совпадает, kit-update --check пуст."
    done: false
  - text: "Названа точная команда запуска из любого каталога и что проверить после: событие start с составом в журнале проекта, drift in-sync, домашний журнал не пополняется."
    done: false
  - text: "Сервер не тронут."
    done: false
boardId: task-mx9dci12-vcfbae
nonScope: ["Не перезапускать сервер", "Не править исходники", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
preset: devops
reqIds: [REQ-022]
resultEvidence: ["kit-update --apply exit 0; kit-update --check после: drift null, plan [], applied [], exit 0", "Версия из профиля: @cc/dsh-project-state 0.1.50; sha256 b104e114…", "Установленный index.mjs:150 публикует projectRoot: (cwd) => resolveProjectRoot(...)", "start.sh:34 DSH_HOME=$HOME/.dsh, :39 DSH_BIN=${DSH_HOME}/bin/dsh, :94 exec \"${DSH_BIN}\"; ~/.dsh/bin/dsh (22:20:53) содержит DSH_PROJECT_ROOT", "make verify exit 0; сервер не тронут — PID 672244, curl 401; бэкап reports/deploy-12-04h/backup/"]
resultSummary: "project-state 0.1.50 установлен и синхронизирован: установленный index.mjs публикует projectRoot, start.sh берёт установленный запускатор с DSH_HOME=~/.dsh, kit-update --check пуст, make verify зелёный. Фикс вступит в силу после запуска."
role: DEVOPS
scope: [plugins/cc-dsh-project-state-0.1.50.tgz, .dsh-kit-state.json]
sessions:
  - sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Поставить project-state 0.1.50 в профиль и синхронизировать запись состояния.

1. Сверь sha256 архива.
2. Установи штатным путём, чтобы обновились `file:`-ссылки, пакет и `.dsh-kit-state.json`.
3. Проверь снаружи: версия 0.1.50 резолвится; `kit-update --check --json` — drift null; `make verify` зелёный.
4. Не перезапускай. Назови точную команду запуска из любого каталога и что проверить после.

Верни: версию, sha, вывод kit-update --check до/после, код make verify, бэкап, что не проверено.
