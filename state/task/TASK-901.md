---
id: TASK-901
kind: task
title: "Телефонный плагин dsh-mobile-plugin поставлен и смонтирован"
status: open
revision: 1
createdAt: 2026-12-12T09:06:43.898Z
updatedAt: 2026-12-12T09:06:43.898Z
acceptance:
  - text: "dsh plugin --profile web add --save-exact dsh-mobile-plugin@0.5.182 проходит на pnpm v11.7.0"
    done: false
  - text: "--dump-config показывает строку dsh-mobile и не сообщает 'not found'"
    done: false
  - text: "в рабочем сервере :3080 живут sidecar и tailcat-процессы плагина, в UI есть ссылка на панель сопряжения"
    done: false
  - text: "альтернативный сервер :3096 грузится без ошибок, консоль чистая"
    done: false
boardId: task-mxk6xbrk-89bm3d
chore: true
choreReason: "владелец просил мобильный плагин; вчера установка из маркета упала на несовпадении pnpm, сегодня тот же путь проверен и плагин поставлен"
inline: true
nonScope: ["plugins/**", "profile/cordis.patch.yml — бандл подключается списком бандлов", "$DSH_HOME/profiles/web/cordis.patch.yml — машинный слой, только удалена мёртвая disabled-строка"]
scope: [profile/package.json]
steps: ["подтвердить, что маркет ставит через pnpm 11.7.0", "поставить dsh-mobile-plugin 0.5.182", "синхронизировать канонический профиль кита", "убрать выключенный dsh-web-mobile из кита", "проверить композицию и живой монтаж"]
stepsDone: 0
---

В профиле web стоит dsh-mobile-plugin 0.5.182 (телефонный доступ), он смонтирован в рабочем сервере: побочные процессы tailcat и sidecar живут под процессом :3080, в интерфейсе есть вход в панель сопряжения. dsh-web-mobile, выключенный владельцем в маркете, убран из канонического профиля кита, чтобы конвергенция его не вернула.
