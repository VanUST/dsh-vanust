---
id: TASK-533
kind: task
title: "DEVOPS — собрать и установить исправление кнопки оркестратор/архитектор"
status: done
revision: 7
createdAt: 2026-12-19T11:14:02.365Z
updatedAt: 2026-12-24T10:30:10.733Z
acceptance:
  - text: "project-state-panel перепакован с кнопкой в обеих лентах; установка запланирована отсоединённым процессом; команда, PID, лог /tmp/switch-install.log названы; сервер не запускается."
    done: false
boardId: task-mxubkdk6-e41g2s
chore: true
choreReason: "Упаковка и установка исправления переключателя по жалобе владельца; перезапуск оставлен владельцу."
nonScope: ["Не запускать :3080 после установки; не менять код, docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Сообщение владельца 24.12.2026: «прими 89 задач - сделай задним числом. ручное живое наблюдение достаточное»"]
resultSummary: "Принято владельцем 24.12.2026 задним числом: владелец распорядился принять 89 незакрытых задач; отдельная проверка по этой задаче не перепроверялась."
role: DEVOPS
scope: [plugins/project-state-panel/, profile/cordis.patch.yml, scripts/kit-update.mjs]
---

Упакуй исправление TASK-532 (project-state-panel: одна кнопка Оркестратор↔Архитектор в обеих лентах, client.js 479.3 KiB) и запланируй установку по порядку владельца: (1) node scripts/pack-plugin.mjs --dir plugins/project-state-panel; назови версию (ожидается 0.1.153) и sha256; (2) отсоединённый процесс (setsid/nohup, задержка ~120 секунд): остановить dsh web :3080 (найти PID), дождаться закрытия порта, выполнить node scripts/kit-update.mjs --apply, записать в /tmp/switch-install.log installed project-state-panel version, grep маркера architectSwitchPair/одной кнопки, CHECK_EXIT, EXIT, DONE; сервер НЕ запускай; (3) верни команду, PID, лог и что владельцу дождаться DONE/EXIT:0 перед перезапуском. Не меняй код, docs, state, запись анализа; не выводи секреты.
