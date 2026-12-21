---
id: TASK-524
kind: task
title: "DEVOPS — установить TASK-522 сейчас с остановкой :3080, перезапуск владельцем"
status: done
revision: 7
createdAt: 2026-12-19T10:23:08.527Z
updatedAt: 2026-12-19T11:00:10.367Z
acceptance:
  - text: "Запланирован отсоединённый процесс: через ~45 секунд останов :3080 → kit-update --apply → /tmp/task-522-install.log; сервер не запускается; команда/лог названы."
    done: false
boardId: task-mxu9qxa0-mm4r27
chore: true
choreReason: "Установка TASK-522 по порядку владельца; перезапуск оставлен владельцу."
nonScope: ["Не запускать :3080 после установки; не менять код, docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Установленные пакеты: @cc/dsh-role-model 0.1.20, @cc/dsh-orchestrator 0.1.155", "TASK-514 route provider openai-codex, model gpt-6.3-astra, reasoningEffort xhigh; session projcache modelSelection.lastUsed gpt-6.3-astra xhigh", "Ответ архитектора получен на Astra; /tmp/task-522-install.log: START 13:24:24, STOP_PID 3356645 (лог оборван на остановке, установка подтверждена файлами)"]
resultSummary: "TASK-522 установлена после остановки :3080: установленные role-model 0.1.20 и orchestrator 0.1.155; сервер перезапущен владельцем. Архитектор фактически выполнен на openai-codex/gpt-6.3-astra xhigh (route xhigh, modelSelection.lastUsed); подмена на deepseek не происходит."
role: DEVOPS
scope: [scripts/kit-update.mjs, profile/cordis.patch.yml, plugins/cc-dsh-orchestrator-0.1.155.tgz, plugins/cc-dsh-role-model-0.1.20.tgz]
---

По установленному порядку владельца (остановить :3080 → kit-update --apply → владелец перезапускает) установи TASK-522 сейчас: запланируй отсоединённый процесс (setsid/nohup) с задержкой ~45 секунд, который остановит dsh web на :3080 (найди текущий PID, ранее 3356645), дождётся закрытия порта, выполнит cd /home/iustimov/dsh-kit && node scripts/kit-update.mjs --apply и запишет вывод/код/проверку версий и маркеров в /tmp/task-522-install.log (строки START, STOP_PID, PORT_CLOSED, EXIT, installed versions, sha256, grep маркеров, CHECK, DONE); НЕ запускай сервер снова. Верни команду, PID планировщика, путь лога и что владельцу дождаться DONE/EXIT:0 перед перезапуском. Не меняй код, docs, state, запись анализа; не выводи секреты.
