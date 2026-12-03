---
id: TASK-031
kind: task
title: "D-LAUNCHER Поставить живой запускатор с DSH_LOADED_PLUGINS"
status: done
revision: 5
createdAt: 2026-12-02T19:58:56.405Z
updatedAt: 2026-12-02T20:10:38.253Z
boardId: task-mx6jtyfn-fkxctq
chore: true
choreReason: "Живой запускатор в ~/.dsh/bin/dsh не содержит DSH_LOADED_PLUGINS: сведение его не обновляет, поэтому новое событие старта честно пишет plugins: null."
nonScope: ["Сервер не останавливать и не перезапускать", "Продуктовый код в дереве не менять", "Профиль и пакеты не трогать"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["reports/d1/launcher-2259.txt — бэкап, sha256 до/после, bash -n, разбор блока из установленного файла", "sha256 до 676ef38c… (14 939 B, 21:08), после 80480963… (16 398 B, 22:59); бэкап reports/d1/backup/bin-dsh-2026-12-02-2258 (+.sha256)", "bash -n → 0; в файле 4 вхождения DSH_LOADED_PROFILE_HASH и 4 — DSH_LOADED_PLUGINS; diff с деревом — только строка KIT=", "kit-update --profile-hash --json --home /home/omega-luler/.dsh --profile web → exit 0, profileHash a10f66ba…, 29 версий; блок из установленного файла в подоболочке: hash_len=64, plugins_json_len=878, plugins_count=29", "Живой сервер 169677 не тронут: :3080 → 401 до и после; событие старта появится при следующем boot"]
resultSummary: "Живой запускатор заменён на собранный из дерева: в нём DSH_LOADED_PROFILE_HASH и DSH_LOADED_PLUGINS, синтаксис проверен, блок экспорта выполнен в подоболочке и дал отпечаток 64 символа и 29 версий плагинов, совпадающих с записью установки. Живой сервер не тронут; событие старта с измеренным составом появится при следующем перезапуске."
role: DEVOPS
scope: [reports/d1/]
---

Поставить живой запускатор из дерева, чтобы событие старта несло измеренный состав.

1. Сохранить текущий `/home/omega-luler/.dsh/bin/dsh` в `reports/d1/backup/bin-dsh-2026-12-02-2258` и записать его sha256.
2. Установить новую копию из `scripts/dsh-wrapper.sh` той же подстановкой KIT_DIR, что в `install.sh` (KIT=/home/omega-luler/tasks/dsh-vanust), режим 755.
3. Проверить: `bash -n` — синтаксис; в файле есть и `DSH_LOADED_PROFILE_HASH`, и `DSH_LOADED_PLUGINS`; `node scripts/kit-update.mjs --profile-hash --json --home /home/omega-luler/.dsh --profile web` отдаёт 29 версий, и тот же разбор, что в обёртке, даёт непустой JSON; sha256 новой копии.
4. Убедиться, что живой сервер (PID 169677) продолжает работать на старом коде до перезапуска; ничего не останавливать.

Ответ: sha256 до и после, что проверено, что появится в событии старта после перезапуска. Верни сводку в задачу.
