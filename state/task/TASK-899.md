---
id: TASK-899
kind: task
title: "pnpm в лаунчере и мобильный плагин dsh-web-mobile"
status: open
revision: 1
createdAt: 2026-12-11T18:06:12.249Z
updatedAt: 2026-12-11T18:06:12.249Z
acceptance:
  - text: "`dsh plugin --profile web why dshmarket` проходит при работающем сервере и печатает dshmarket@1.87.1"
    done: false
  - text: "--dump-config показывает по одной строке dsh-market и dsh-web-mobile"
    done: false
  - text: "живой сервер :3094 грузится без ошибок консоли, на 390px включается мобильная раскладка"
    done: false
  - text: "make verify не даёт новых находок (0 ошибок разбора ps1 и sh)"
    done: false
boardId: task-mxjarg3u-107992
chore: true
choreReason: "владелец попросил починить запуск dsh plugin и поставить мобильный плагин; это настройка профиля и лаунчера, нового требования продукта нет"
inline: true
nonScope: ["plugins/** — сторонний плагин не входит в кит", "profile/cordis.patch.yml — оба плагина подключаются бандлами"]
scope: [scripts/dsh-wrapper.ps1, scripts/dsh-wrapper.sh, install.ps1, scripts/kit-update.mjs, profile/package.json]
steps: ["диагноз: профиль собран pnpm 11.7.0, PATH отдаёт 10.18.0", "шим pnpm 11.7.0 в PATH только для процесса dsh (ps1 и sh)", "install.ps1 и kit-update подставляют пин в лаунчер", "ветка web отделена: команда не чистит web-url.txt и не пишет в занятый лог", "проверка dsh plugin why dshmarket при живом сервере", "установка dsh-web-mobile 3.3.6 и бандл в live+kit", "композиция и живой запуск :3094, мобильная раскладка 390px", "make verify"]
stepsDone: 0
---

Команда `dsh plugin --profile web add` работает при живом сервере: лаунчер ставит в PATH шим pnpm 11.7.0 (профиль собран этим major-ом) и не пишет в занятый server-stderr.log для не-web команд. В профиль web установлен и смонтирован самый безопасный мобильный плагин dsh-web-mobile 3.3.6 (только клиентская адаптация UI).
