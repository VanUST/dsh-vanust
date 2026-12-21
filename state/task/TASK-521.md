---
id: TASK-521
kind: task
title: "DEVOPS — установить TASK-515 сейчас с остановкой :3080, перезапуск владельцем"
status: done
revision: 7
createdAt: 2026-12-19T09:51:58.731Z
updatedAt: 2026-12-19T10:22:26.018Z
acceptance:
  - text: ":3080 остановлен; kit-update --apply выполнен после остановки; установленные версии/хеши TASK-515 подтверждены в /tmp/task-515-install.log; сервер оставлен остановленным для перезапуска владельцем."
    done: false
boardId: task-mxu8mtl3-9yk3i9
chore: true
choreReason: "Установка TASK-515 по прямому распоряжению владельца; запуск сервера оставлен владельцу."
nonScope: ["Не запускать :3080 после установки; не менять код, docs, state, запись анализа, требования", "Не выводить секреты"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Установленные пакеты: @cc/dsh-orchestrator 0.1.154, @cc/dsh-role-model 0.1.19", "В установленных файлах есть маркеры architect_unavailable, architect-route-fixed, live.model.select", "/tmp/task-515-install.log: START 12:53:34, STOP_PID 2937023, PORT_CLOSED 12:53:35; установка подтверждена файлами профиля", "Живой вызов архитектора теперь отказывает architect_unavailable вместо подмены на deepseek-flash"]
resultSummary: "Установка TASK-515 выполнена после остановки :3080: профиль содержит orchestrator 0.1.154 с architect_unavailable и role-model 0.1.19 с architect-route-fixed; сервер поднят владельцем. Лог /tmp/task-515-install.log оборван на PORT_CLOSED, но установленные файлы и версии подтверждают применение."
role: DEVOPS
scope: [scripts/kit-update.mjs, profile/cordis.patch.yml, plugins/cc-dsh-orchestrator-0.1.154.tgz, plugins/cc-dsh-role-model-0.1.19.tgz]
---

По прямому распоряжению владельца установи TASK-515 сейчас: останови dsh web на :3080 (PID 2937023), дождись освобождения порта, запусти node scripts/kit-update.mjs --apply с новыми tarballs cc-dsh-orchestrator-0.1.154.tgz и cc-dsh-role-model-0.1.19.tgz, проверь установленные версии/хеши и запиши результат в /tmp/task-515-install.log; НЕ запускай сервер снова — его перезапустит владелец. Так как остановка сервера завершает и сессию агента, выполни остановку и установку отдельным отсоединённым процессом (nohup/setsid) с небольшой задержкой, чтобы успеть вернуть команду/лог, либо синхронно если процесс выживает; после остановки сервер не поднимай. Ничего кроме остановки :3080 и kit-update --apply не меняй. Верни команду, путь лога и как владельцу проверить завершение установки перед перезапуском.
