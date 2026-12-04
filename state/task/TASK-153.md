---
id: TASK-153
kind: task
title: "Запуск из любого каталога: корень проекта вместо cwd"
status: done
revision: 6
createdAt: 2026-12-04T18:47:43.519Z
updatedAt: 2026-12-04T19:37:17.245Z
acceptance:
  - text: "Корень проекта определяется по трём источникам в объявленном порядке (DSH_PROJECT_ROOT → ближайший предок cwd с признаками проекта → projectRoot из .dsh-kit-state.json); при отсутствии всех трёх — явное сообщение, а не запись в случайный каталог."
    done: false
  - text: "Запуск из чужого каталога пишет событие старта в журнал проекта; два проекта не смешиваются."
    done: false
  - text: "Тесты: красные на текущем коде и зелёные после; make test и make verify зелёные; архивы перепакованы."
    done: false
boardId: task-mx9c61n5-chddhv
nonScope: ["Не менять формат журнала, проекций и события", "Не менять правила требований, задач и кейсов", "Не перезапускать сервер и не устанавливать архивы"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-022]
resultEvidence: ["Кейс r-1-zapusk-iz-lyubogo-kataloga-koren-proekta-i-ustanovlennyy (TEST-074) rev 3: verified, lastVerified mx9dx966-x3074-1, exit 0, 2/2, покрытие R-1-C01…C03", "Красный mx9dx6r7-iwrmk-1 на дереве до правки (d83fa9be): 6 тестов корня падают, start.sh берёт $HOME/.npm/dsh и не имеет DSH_BIN — exit 1", "project-state 0.1.50 публикует projectRoot; start.sh DSH_HOME=$HOME/.dsh, DSH_BIN=${DSH_HOME}/bin/dsh, exec \"${DSH_BIN}\"", "make test 143/143, make verify 22/22 на текущем дереве; коммиты 8bac98d и bb78046", "case_gate по TASK-153: blockers [], errors [], кейс в evidence"]
resultSummary: "Запуск из любого каталога закрыт измеренным кейсом: журнал, проекции и событие старта принадлежат проекту (три источника корня, отказ без корня, два проекта не смешиваются), а start.sh запускает установленный запускатор с DSH_HOME=~/.dsh. Красный снят на дереве до правки, зелёный на текущем — 2/2, три критерия."
role: BACKEND
scope: [plugins/project-state/lib/core.mjs, plugins/project-state/package.json, plugins/state-feed/index.mjs, plugins/state-feed/package.json, scripts/kit-update.mjs, scripts/dsh-wrapper.sh, tests/b22/, plugins/cc-dsh-project-state-0.1.47.tgz, plugins/cc-dsh-state-feed-0.1.24.tgz]
---

Сделать запуск сервера независимым от каталога: журнал, проекции и событие старта принадлежат проекту.

1. Ввести определение корня проекта: `DSH_PROJECT_ROOT` → ближайший предок рабочего каталога с признаками проекта (`state/` + `profile/`) → `projectRoot` из `.dsh-kit-state.json`. Ни один не найден — явное сообщение «журнал недоступен» и работа без журнала, а не запись в случайный каталог.
2. Использовать этот корень в ядре состояния (журнал, проекции) и в записи события старта.
3. Запускатор `scripts/dsh-wrapper.sh` экспортирует `DSH_PROJECT_ROOT`; установщик пишет `projectRoot` в `.dsh-kit-state.json`.
4. Тесты: запуск из чужого каталога пишет в журнал проекта; отсутствие всех источников даёт сообщение и не пишет; два корня не смешиваются. Красные на текущем коде, зелёные после.
5. Перепаковать изменённые плагины с подъёмом версий; `make test` и `make verify` — коды.

Верни: где принималось решение о корне, что изменено по файлам, выводы тестов до/после, версии и SHA-256 архивов, что не проверено.
