---
id: TASK-553
kind: task
title: "H08 — панель: копирование документов и Overview без редактора карты"
status: review
revision: 6
createdAt: 2026-12-21T10:49:00.301Z
updatedAt: 2026-12-21T10:57:55.239Z
acceptance:
  - text: "Кнопка копирования вызывает clipboard-службу, копирует только возвращённый текст, показывает объём/пропуски/скрытые строки; отказ буфера не выдаётся за успех."
    done: false
  - text: "Overview открывается из панели в изолированном iframe: без скриптов/сети/хранилища; при отсутствии страницы виден текст; старые карты не изменены."
    done: false
  - text: "Тесты панели и сборка client.js проходят; :3080 не перезапускался; названо что не проверено в браузере."
    done: false
boardId: task-mxx5jvrr-gqd2m1
nonScope: ["Не менять plugins/project-state/, plugins/designmap/, plugins/analysis/, profile/, docs/, state/", "Не перезапускать :3080; не удалять старые карты; не писать документы на диск; не выводить секреты"]
owner:
  kind: agent
  label: UX/UI
preset: ux
reqIds: [R-H39, R-H40]
role: UX/UI
scope: [plugins/project-state-panel/]
---

Подключить в plugins/project-state-panel готовую серверную службу документов: (1) кнопка копирования разрешённых документов (все/выбранные) через существующий путь runDocsCommand и /docs {op:'clipboard'}; передавать в navigator.clipboard.writeText только возвращённый text; показывать количество документов, totalBytes, skipped с причинами, redactedLines; пустой выбор не означает все; при отказе буфера показать подготовленный текст для ручного копирования, не сообщать об успехе; (2) кнопка Overview открывает страницу из /docs {op:'overview'} в sandbox iframe без allow-scripts/allow-same-origin, содержимое через srcDoc; при html=null/ошибке показать text и missing; не давать странице доступ к сессии/командам/хранилищу; (3) убрать обязательность редактора карты для Overview: кнопка Overview доступна без импорта редактора; старые рисунки и их открытие сохранить, не удалять; если возможно, убрать обязательное подключение карты из core.mjs/package/build-client, но только если старые карты остаются доступными; (4) тесты панели и сборка client.js; не менять project-state/designmap/analysis/profile/docs/state/:3080; назвать что не проверено в браузере.
