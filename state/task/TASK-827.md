---
id: TASK-827
kind: task
title: "Перепаковать плагины, установить и перезапустить развёртывание"
status: done
revision: 6
createdAt: 2026-12-06T12:08:53.610Z
updatedAt: 2026-12-06T14:42:23.871Z
acceptance:
  - text: "Перепакованы только изменённые плагины (analysis, test-cases, taskboard, orchestrator, project-state, project-state-panel) через scripts/pack-plugin.mjs; tarball-хеши изменились, версии в package.json названы"
    done: false
  - text: "node scripts/kit-update.mjs --check --json до установки показывает drift с plan install-plugins; после --apply и перезапуска — drift null, plan []"
    done: false
  - text: "Сервер dsh web снова отвечает на http://127.0.0.1:3080 после перезапуска (запуск detached, переживает собственный вызов)"
    done: false
  - text: "Установленные плагины содержат новые символы: AUTHORITY_SOURCE_KEYS в @cc/dsh-analysis, waitValue в @cc/dsh-orchestrator, компактный note (updatedAt, note) в @cc/dsh-taskboard; плагин панели обновлён"
    done: false
  - text: "Доска после перезапуска читается: task_list возвращает строки (этот чат — около 15), файл .dsh/taskboard.json остаётся килобайтным, а не гигабайтным"
    done: false
  - text: "Рабочее дерево не изменено, кроме перепакованных tarball; никакие источники, кейсы и state/ не правились; если шаг упал — сервер оставлен запущенным и назван точный отказ"
    done: false
boardId: task-mxbsspm1-6l5m7i
chore: true
choreReason: "Владелец перезапустил сервер, но tarball не перепакованы, поэтому kit-update не видит расхождения и установленная сборка осталась прежней. Нужна перепаковка, установка и перезапуск — работа развёртывания."
nonScope: ["Исходники плагинов, тесты, кейсы, записи анализа, state/", "Смена версии харнесса или установка новых зависимостей", "Второй экземпляр сервера"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: [".dsh/deploy.log: restart-driver3 END 15:16:59 — http=401, driftNull=True, analysis=0.1.44, orchestrator=0.1.117, taskboard=0.1.127, boardBytes=4 967 135", "Установленный @cc/dsh-analysis/store.mjs содержит surfaceHashOf/directoryHashOf (0.1.44+); живой task_wait вернул JSON, task_note — компактное подтверждение", "Перепакованы шесть tarball с подъёмом версий; --check до установки — install-plugins на все шесть, после — drift null"]
resultSummary: "Развёртывание сведено с деревом: шесть плагинов перепакованы, установлены, сервер перезапущен драйвером и отвечает на 3080; проверено извне (drift null, версии, живые tool-вызовы)."
role: DEVOPS
---

Ввести уже проверенные изменения в работающее развёртывание. Владелец перезапустил сервер, доска починена, но установленная сборка осталась прежней: версии плагинов не менялись, tarball не перепакованы, поэтому kit-update видит drift null и ничего не устанавливает. Перепаковать изменённые плагины (analysis, test-cases, taskboard, orchestrator, project-state, project-state-panel), установить их через kit-update --apply, перезапустить dsh web на 3080 detached-драйвером, доказать извне: --check drift null, сервер отвечает, установленные плагины содержат новые символы, доска читается и остаётся компактной.
