---
id: TASK-899
kind: task
title: "pnpm в лаунчере и мобильный плагин dsh-web-mobile"
status: done
revision: 4
createdAt: 2026-12-11T18:06:12.249Z
updatedAt: 2026-12-11T18:07:05.001Z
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
resultEvidence: ["dsh plugin --profile web why dshmarket -> dshmarket@1.87.1, exit 0, при работающем сервере :3080", "dsh plugin --profile web add --save-exact dsh-web-mobile@3.3.6 -> pnpm v11.7.0, Packages: +1", "node bin.js --profile web --dump-config -> ровно одна строка dsh-market и одна dsh-web-mobile", "альтернативный сервер :3094: обе строки смонтированы, консоль 0 ошибок; на 390px боковая панель ушла в кнопку-дровер", "ps1 parse: 0 errors; bash -n dsh-wrapper.sh: exit 0; make verify: 22/22 portability, гейт документации красный только на двух находках, которые уже есть в HEAD", "~/.dsh/bin/dsh.ps1: $pnpmPin = '11.7.0'"]
resultSummary: "Лаунчер кита ставит в PATH шим pnpm 11.7.0 только для своего процесса: `dsh plugin --profile web add` снова работает, при живом сервере не падает на занятом server-stderr.log и не чистит web-url.txt. В профиль web установлен dsh-web-mobile 3.3.6 (клиентская адаптация UI) рядом с dshmarket."
scope: [scripts/dsh-wrapper.ps1, scripts/dsh-wrapper.sh, install.ps1, scripts/kit-update.mjs, profile/package.json]
steps: ["диагноз: профиль собран pnpm 11.7.0, PATH отдаёт 10.18.0", "шим pnpm 11.7.0 в PATH только для процесса dsh (ps1 и sh)", "install.ps1 и kit-update подставляют пин в лаунчер", "ветка web отделена: команда не чистит web-url.txt и не пишет в занятый лог", "проверка dsh plugin why dshmarket при живом сервере", "установка dsh-web-mobile 3.3.6 и бандл в live+kit", "композиция и живой запуск :3094, мобильная раскладка 390px", "make verify"]
stepsDone: 8
---

Команда `dsh plugin --profile web add` работает при живом сервере: лаунчер ставит в PATH шим pnpm 11.7.0 (профиль собран этим major-ом) и не пишет в занятый server-stderr.log для не-web команд. В профиль web установлен и смонтирован самый безопасный мобильный плагин dsh-web-mobile 3.3.6 (только клиентская адаптация UI).
