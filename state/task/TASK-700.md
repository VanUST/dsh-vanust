---
id: TASK-700
kind: task
title: "Установка обновлённых сборок в профиль без перезапуска :3080"
status: done
revision: 7
createdAt: 2026-12-23T12:09:35.127Z
updatedAt: 2026-12-23T12:52:30.324Z
acceptance:
  - text: "Названы установленные пакеты и хэши, команды/вывод/коды, состояние :3080, результат kit-update --check и инструкция когда перезагрузить."
    done: false
boardId: task-my03b64y-b9h4im
chore: true
choreReason: "Установка обновлённых сборок плагинов в установленный профиль по прямому запросу владельца; поведение продукта не меняется."
nonScope: ["Не перезапускать и не останавливать :3080; не менять текущую сессию", "Не менять state, docs, analysis, cases; не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["7 tarball'ов собраны node scripts/pack-plugin.mjs --dir plugins/<p> -> exit 0; diff -r tarball/package vs installed -> MATCH для всех 7", "project-state-panel client.js installed sha256 d576f1fe741208613f4130544dbe1fcb2b8275839ffcb80e8de1672937d507b7, 540440 B", "node scripts/kit-update.mjs --check --json -> drift install-plugins на 7 tarball'ов; --apply -> exit 1 'refusing --apply: a dsh web server is running'", "ps/curl: :3080 PID 1333933, HTTP 401 до и после установки"]
resultSummary: "В установленный профиль установлены 7 обновлённых пакетов (analysis 0.1.98, host-kit 0.1.9, orchestrator 0.1.160, taskboard 0.1.159, test-cases 0.1.94, tool-families 0.1.21, project-state-panel 0.1.157); client.js панели совпадает с рабочим деревом d576f1fe… (540440 B). :3080 не перезапускался. Для загрузки нового кода нужен перезапуск :3080; kit-update --apply откажет, пока сервер запущен, и применит план install-plugins после остановки/при следующем запуске через обёртку."
role: DEVOPS
scope: [/home/iustimov/.npm/dsh/profiles/web/, plugins/]
---

Владелец просит установить обновлённые сборки и сказать, когда перезагрузить. Выполнить установку из рабочего дерева в установленный профиль без остановки и перезапуска :3080. Сначала снять состояние: node scripts/kit-update.mjs --check --json (и/или --check); определить расходятся ли plugins и profile. Собрать/упаковать и установить изменённые пакеты в /home/iustimov/.npm/dsh/profiles/web/node_modules/@cc/ (в первую очередь @cc/dsh-project-state-panel: в рабочем дереве client.js sha256 d576f1fe74120861… 540440 B, в профиле старый 19e8a0183fab744c… 539417 B; также все иные расходящиеся пакеты, например orchestrator, test-cases, analysis, project-state), не перезаписывая установленный профиль устаревшими или чужими правками. Можно использовать штатный kit-update --apply, если он ставит именно исходники рабочего дерева; проверить результат. После установки: сверить версии/хэши установленных пакетов с рабочими, выполнить node scripts/kit-update.mjs --check --json и сообщить drift; проверить, что :3080 остался с прежним PID/HTTP (снаружи), не перезапускать его. Не менять state, docs, analysis, cases и не выводить секреты. Вернуть: что установлено (пакеты/версии/хэши), команды/вывод/коды, состояние :3080 до/после, результат --check и когда/что нужно перезагрузить, чтобы новый код загрузился.
