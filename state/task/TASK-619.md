---
id: TASK-619
kind: task
title: "H08 — убрать дубликат команды /docs и активировать панель"
status: done
revision: 7
createdAt: 2026-12-22T10:25:04.425Z
updatedAt: 2026-12-22T13:40:33.677Z
acceptance:
  - text: "Названы изменённые файлы, версия пакета, команды/вывод/коды тестов и сборки, что не проверено."
    done: false
boardId: task-mxyk4y05-03al7i
chore: true
choreReason: "Исправление конфликта регистрации команды /docs, найденного на живом кандидате H08; интеграция панели с ядром состояния."
nonScope: ["Не менять project-state, designmap, analysis, taskboard, profile, state, docs и :3080; не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: UX/UI
preset: ux
resultEvidence: ["node plugins/project-state-panel/build-client.mjs -> client.js 520.1 KiB, BUILD_EXIT 0", "node --test plugins/project-state-panel/test/*.test.mjs -> tests 105 pass 105 fail 0, TEST_EXIT 0", "apply проверен: inject [commands], registered [docs-register]; команды docs нет", "client: register -> /docs-register, clipboard/overview -> /docs; tests docs-handoff/docs-register-command/docs-register-form/counts-and-sort обновлены", "package.json версия 0.1.155"]
resultSummary: "Панель больше не регистрирует /docs: команда панели переименована в docs-register (только op register), clipboard/overview уходят в core /docs; inject сужен до commands. Версия project-state-panel поднята до 0.1.155, client.js пересобран (520.1 KiB), тесты панели 105/105 pass, apply регистрирует только docs-register; docs/ARCHITECTURE.md не менялся, :3080/state/docs/profile не затронуты."
role: UX/UI
scope: [plugins/project-state-panel/]
---

Исправить дубликат команды /docs в H08: по docs/ARCHITECTURE.md служба /docs принадлежит ядру состояния (plugins/project-state, операции clipboard и overview). В plugins/project-state-panel: не регистрировать команду с именем docs; зарегистрировать отдельную команду для записи в реестр (например docs-register) и отправлять op register в неё, а clipboard/overview — в core /docs. Обновить src/docs-command-host.mjs, src/store/docs-command.mjs, index.mjs, тесты панели (docs-handoff, docs-register-command, docs-register-form при необходимости), пересобрать client.js, поднять версию пакета по правилу перед перепаковкой (например 0.1.155). Проверить тестами панели и сборкой; :3080 и production/state/docs не менять; временный кандидат на :3081 обновит DEVOPS после исправления. Вернуть изменённые файлы, команды/вывод/коды, версию и что не проверено.
