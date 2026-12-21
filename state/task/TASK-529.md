---
id: TASK-529
kind: task
title: "DEVOPS — собрать H07/H08 и установить со следующим перезапуском :3080"
status: done
revision: 10
createdAt: 2026-12-19T10:59:50.277Z
updatedAt: 2026-12-19T11:14:23.720Z
acceptance:
  - text: "H07/H08 перепакованы и установка запланирована отсоединённым процессом; команда, PID, лог /tmp/h07-h08-install.log названы; сервер не запускается."
    done: false
boardId: task-mxub23nb-3ujuov
chore: true
choreReason: "Упаковка и установка H07/H08; перезапуск оставлен владельцу."
nonScope: ["Не запускать :3080 после установки; не менять код, docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Установленные пакеты: @cc/dsh-project-state-panel 0.1.152, @cc/dsh-designmap 1.0.19", "Tarballs: project-state-panel 0.1.152 sha c08df9ba…; designmap 1.0.19 sha 969e544a…", "/tmp/h07-h08-install.log START 14:04:37, STOP_PID 3422159, PORT_CLOSED 14:04:40; лог оборван на остановке, установка подтверждена файлами профиля"]
resultSummary: "H07/H08 упакованы и установлены после остановки :3080: project-state-panel 0.1.152, designmap 1.0.19 (dist содержит overview/copy-docs); сервер поднят владельцем."
role: DEVOPS
scope: [plugins/designmap/, plugins/project-state-panel/, profile/cordis.patch.yml, scripts/kit-update.mjs]
---

Собери и установи H07 (project-state-panel) и H08 (designmap) по установленному порядку владельца: (1) node scripts/pack-plugin.mjs --dir plugins/project-state-panel; (2) node scripts/pack-plugin.mjs --dir plugins/designmap; назови новые версии и sha256; (3) запланируй отсоединённый процесс (setsid/nohup, задержка ~120 секунд), который остановит dsh web :3080 (найди текущий PID), дождётся закрытия порта, выполнит node scripts/kit-update.mjs --apply, запишет в /tmp/h07-h08-install.log версии installed, маркеры H07/H08 (owner-status/ownerAnswers/copy-docs/overview), CHECK_EXIT, EXIT, DONE; сервер НЕ запускай. Верни команду, PID, путь лога и что владельцу дождаться DONE/EXIT:0 перед перезапуском. Не меняй код, docs, state, запись анализа; не выводи секреты.
