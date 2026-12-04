---
id: TASK-166
kind: task
title: "Установка analysis 0.1.42"
status: done
revision: 4
createdAt: 2026-12-04T19:33:25.259Z
updatedAt: 2026-12-04T19:34:10.130Z
acceptance:
  - text: "analysis 0.1.42 установлен, sha совпадает, kit-update --check пуст."
    done: false
  - text: "Названа точная команда запуска из любого каталога и что проверить после: событие start с составом в журнале проекта, drift in-sync, docs.json 8 строк."
    done: false
  - text: "Сервер не тронут."
    done: false
boardId: task-mx9dst7s-icef9c
nonScope: ["Не перезапускать сервер", "Не править исходники", "Не закрывать задачи"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
preset: devops
reqIds: [REQ-022]
resultEvidence: ["kit-update --apply exit 0; kit-update --check после: drift null, plan [], applied [], exit 0", "Версия из профиля: @cc/dsh-analysis 0.1.42; sha256 cd324a8f…", "Запись состояния: projectRoot /home/omega-luler/tasks/dsh-vanust, appliedAt 19:33:36, 29 плагинов, analysis 0.1.42", "make verify exit 0; сервер не тронут — PID 672244, curl 401; бэкап reports/deploy-12-04i/backup/"]
resultSummary: "analysis 0.1.42 установлен и синхронизирован: debt() не считает черновик долгом, kit-update --check пуст, make verify зелёный. Сервер не тронут — новая версия вступит в силу после запуска."
role: DEVOPS
scope: [plugins/cc-dsh-analysis-0.1.42.tgz, .dsh-kit-state.json]
sessions:
  - sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Поставить analysis 0.1.42 в профиль и синхронизировать запись состояния.

1. Сверь sha256 архива.
2. Установи штатным путём, чтобы обновились `file:`-ссылки, пакет и `.dsh-kit-state.json`.
3. Проверь снаружи: версия 0.1.42 резолвится; `kit-update --check --json` — drift null; `make verify` зелёный.
4. Не перезапускай. Назови точную команду запуска из любого каталога и что проверить после.

Верни: версию, sha, вывод kit-update --check до/после, код make verify, бэкап, что не проверено.
