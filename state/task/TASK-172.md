---
id: TASK-172
kind: task
title: "Запускатор: умолчание дома ~/.dsh"
status: done
revision: 5
createdAt: 2026-12-04T19:41:40.828Z
updatedAt: 2026-12-04T19:42:44.969Z
acceptance:
  - text: "Запускатор по умолчанию берёт живой дом ~/.dsh, если DSH_HOME не задан; явный DSH_HOME по-прежнему главнее."
    done: false
  - text: "Тест: скрипт с пустым окружением выбирает ~/.dsh, а не ~/.npm/dsh; красный на текущем скрипте и зелёный после."
    done: false
  - text: "Установленный запускатор обновлён (kit-update --apply), make verify зелёный."
    done: false
boardId: task-mx9e3fiy-2flrjh
nonScope: ["Не менять измерение профиля и экспорт переменных", "Не перезапускать сервер", "Не править state/"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["scripts/dsh-wrapper.sh:47 — HOME_DIR=${DSH_HOME:-$HOME/.dsh}; тест B22 красный на старом скрипте (HOME_DIR=…/.npm/dsh) и зелёный после (7/7)", "Установленный ~/.dsh/bin/dsh обновлён: node scripts/kit-update.mjs --install-launcher --home $HOME/.dsh, exit 0; строка 47 совпадает с исходником", "env -i HOME=/tmp/… bash -x ~/.dsh/bin/dsh --version → HOME_DIR=/tmp/…/.dsh, версия 0.2.2-rc.5, exit 0", "make verify 22/22 exit 0"]
resultSummary: "Умолчание дома в запускаторе исправлено: без DSH_HOME он берёт живой ~/.dsh, явный DSH_HOME остаётся главнее. Тест красный до правки и зелёный после, установленный ~/.dsh/bin/dsh обновлён и проверен в чистом окружении, make verify 22/22."
role: BACKEND
scope: [scripts/dsh-wrapper.sh, tests/b22/]
---

Убрать ловушку в запускаторе: прямой вызов `~/.dsh/bin/dsh` без DSH_HOME должен мерить живой дом `~/.dsh`, а не старый `~/.npm/dsh`.

1. Поправь умолчание в `scripts/dsh-wrapper.sh:47` на `$HOME/.dsh`, сохранив приоритет явного `DSH_HOME`.
2. Тест: запусти скрипт с пустым окружением (без DSH_HOME) и покажи, что он выбирает `~/.dsh`; красный на текущем скрипте, зелёный после.
3. Установи обновлённый запускатор штатным путём (`kit-update --apply`), чтобы `~/.dsh/bin/dsh` содержал исправление; проверь, что `~/.dsh/bin/dsh` и `scripts/dsh-wrapper.sh` совпадают по байтам по ключевому фрагменту.
4. `make verify` — код.

Верни: что изменено, вывод теста до/после, подтверждение обновления установленного запускатора, код make verify, что не проверено.
