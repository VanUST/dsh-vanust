---
id: TASK-161
kind: task
title: "R-1: сервис отдаёт projectRoot, start.sh берёт запускатор"
status: done
revision: 5
createdAt: 2026-12-04T19:17:49.932Z
updatedAt: 2026-12-04T19:21:43.409Z
acceptance:
  - text: "Сервис, который публикует project-state, отдаёт projectRoot; state-feed вызывает его и при cwd вне проекта пишет событие в журнал проекта."
    done: false
  - text: "start.sh вызывает установленный запускатор (~/.dsh/bin/dsh) и по умолчанию берёт DSH_HOME=~/.dsh, а не глобальный dsh из PATH."
    done: false
  - text: "Тесты: сервис отдаёт projectRoot (красный до правки), запуск с cwd в чужом каталоге пишет в журнал корня; make test и make verify зелёные; архив project-state перепакован."
    done: false
boardId: task-mx9d8rnn-u38t7a
nonScope: ["Не переписывать правила резолва корня", "Не перезапускать сервер", "Не менять state/ и записи"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["plugins/project-state/index.mjs — в публикуемый сервис добавлен projectRoot(cwd), импортирован resolveProjectRoot; тест сервиса красный до (AssertionError: ccProjectState must publish projectRoot) и зелёный после", "tests/b22/project-root.test.mjs — два новых теста: state-feed с DSH_LAUNCH_CWD во вложенном каталоге пишет в журнал корня; start.sh запускает переданный DSH_BIN, а не dsh из PATH; 6/6 зелёные", "start.sh — DSH_HOME по умолчанию $HOME/.dsh, DSH_BIN=${DSH_BIN:-${DSH_HOME}/bin/dsh}, exec \"${DSH_BIN}\" web; явные переопределения сохранены", "Полный make test 143/143 exit 0; make verify 22/22 exit 0; архив project-state 0.1.50 b104e114…"]
resultSummary: "Оба разрыва закрыты в коде и тестах: публикуемый сервис project-state отдаёт projectRoot, поэтому state-feed при запуске из чужого каталога пишет в журнал корня; start.sh запускает установленный запускатор с DSH_HOME=~/.dsh, а не dsh из PATH. Интеграционный тест на оба поведения, полный прогон 143/143."
role: BACKEND
scope: [plugins/project-state/index.mjs, plugins/project-state/package.json, plugins/project-state/test/, start.sh, scripts/dsh-wrapper.sh, tests/b22/, plugins/cc-dsh-project-state-0.1.50.tgz]
---

Закрыть оба разрыва, из-за которых запуск из чужого каталога не попадает в журнал проекта.

1. `plugins/project-state/index.mjs` — публикуемый сервис (`ctx.provide('ccProjectState', …)`) должен отдавать `projectRoot`, который уже реализован в `lib/core.mjs` (`service.projectRoot`). Проверь, что state-feed получает функцию и вызывает её.
2. `start.sh` — вызывать установленный запускатор `$DSH_HOME/bin/dsh` (или полный путь к нему), а не `dsh` из PATH; `DSH_HOME` по умолчанию — `~/.dsh`, чтобы живой дом совпадал с установленным профилем. Сохранить возможность явно переопределить и то, и другое.
3. Тесты: сервис отдаёт `projectRoot` (тест красный до правки); state-feed с cwd в чужом каталоге пишет событие в журнал корня; `start.sh` выбирает правильный бинарь (тест на разрешение пути или проверка скрипта).
4. Перепакуй `project-state` с подъёмом версии; `make test` и `make verify` — коды.

Верни: что изменено, выводы тестов до/после, версию и sha архива, как теперь выглядит команда запуска из любого каталога, что не проверено.
