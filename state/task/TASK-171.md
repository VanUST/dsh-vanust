---
id: TASK-171
kind: task
title: "Диагноз: событие в проекте, но состав не измерен"
status: done
revision: 5
createdAt: 2026-12-04T19:40:48.328Z
updatedAt: 2026-12-04T19:41:44.961Z
acceptance:
  - text: "Названо: чем запущен процесс 705696 (cmdline, cwd) и есть ли в его окружении DSH_LOADED_PLUGINS/DSH_LOADED_PROFILE_HASH/DSH_PROJECT_ROOT."
    done: false
  - text: "Названо, почему состав не измерен: запускатор не запускался, запускатор не смог измерить, или переменные потерялись при передаче."
    done: false
  - text: "Доказательство: команда и вывод для каждой версии; если причина в запускаторе — строка скрипта, где измерение не происходит."
    done: false
  - text: "Решение: что чинить или какую команду запуска дать владельцу."
    done: false
boardId: task-mx9e2b9q-cyb5mn
nonScope: ["Не перезапускать сервер", "Не менять пакеты и профиль", "Не править state/"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
preset: devops
reqIds: [REQ-022]
resultEvidence: ["Процесс 705696: cmdline `node …/nvm/…/bin/dsh web`, cwd /home/omega-luler, DSH_* в environ — 0 строк; ppid 492872 — интерактивный bash", "start.sh:34–35 экспортирует DSH_HOME, :94 exec \"${DSH_BIN}\"; в процессе DSH_HOME нет → ни start.sh, ни запускатор не участвовали", "Запускатор сам измеряет: node scripts/kit-update.mjs --profile-hash --json --home /home/omega-luler/.dsh --profile web → profileHash eb70da74…, analysis 0.1.42, exit 0", "Резолв корня сработал: событие seq 1666 записано в журнал проекта — фикс project-state 0.1.50 подтверждён", "Риск: dsh-wrapper.sh:47 HOME_DIR=${DSH_HOME:-$HOME/.npm/dsh} — прямой вызов запускатора без DSH_HOME измерит старый дом"]
resultSummary: "Причина названа: процесс поднят сырым dsh из PATH — в окружении нет ни одной DSH_*, поэтому состав не измерен по контракту. Замер запускатора работает, резолв корня сработал (событие в журнале проекта). Найден отдельный риск: умолчание дома в запускаторе ~/.npm/dsh."
role: DEVOPS
sessions:
  - sessionId: ad55f6fa-122b-4f16-8b81-916c8149884e
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Разобраться, почему событие старта попало в журнал проекта (это сработало), но состав остался неизмеренным: `plugins: null`, `pluginsSource: null`.

1. Процесс 705696: cmdline, cwd, `/proc/<pid>/environ` — есть ли `DSH_LOADED_PLUGINS`, `DSH_LOADED_PROFILE_HASH`, `DSH_PROJECT_ROOT`.
2. Как запускался: если через `start.sh` — проверить, что `exec` ушёл в `~/.dsh/bin/dsh` (запускатор), а не в другой бинарь; если запускатор — почему он не экспортировал измерение (посмотреть код вокруг строк 300–340 и условие, при котором измерение пропускается).
3. Проверить, что запускатор сам по себе измеряет: запустить его «вхолостую» с `--profile-hash --json` (без запуска сервера) и показать вывод.
4. Вернуть: причину, что чинить или какую команду дать владельцу, доказательства с кодами.

Сервер не перезапускать.
