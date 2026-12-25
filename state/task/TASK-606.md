---
id: TASK-606
kind: task
title: "H07 — исправить падение панели на Requirements и правую колонку Cases"
status: done
revision: 8
createdAt: 2026-12-21T17:12:23.813Z
updatedAt: 2026-12-22T10:25:26.513Z
acceptance:
  - text: "Requirements Edit/Change status не роняют панель; Drawer получает требование; Cases Open case открывает Case details в правой колонке; client.js пересобран; тесты панели проходят; названы команды/вывод/коды и что не проверено."
    done: false
boardId: task-mxxj8ir0-e2jl2g
chore: true
choreReason: "Исправление двух дефектов панели H07, найденных независимой живой приёмкой; существующие требования H07/PLAN-007."
nonScope: ["Не менять другие плагины, profile/, state/, docs/; не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: UX/UI
preset: ux
resultEvidence: ["node plugins/project-state-panel/build-client.mjs -> client.js 520.0 KiB, exit 0", "node --test plugins/project-state-panel/test/*.test.mjs -> tests 104, pass 104, fail 0, exit 0", "Живой сценарий с пересобранным бандлом: {\"ok\":true,\"intermediate\":[\"panel-open\",\"plan-order-and-events\",\"owner-status-nine\",\"requirements-content\",\"tasks-right-switch\",\"documents-register\",\"cases-right\",\"return\",\"axe-keyboard-narrow\"],\"axe\":{\"violations\":0,\"serious\":0}} exit 0", "Изменены plugins/project-state-panel/src/{requirements,dialogs,page-actions,page-view,cases-mode,tests,styles/layout}.mjs и client.js; добавлены регрессионные тесты в requirement-record.test.mjs"]
resultSummary: "Исправлены оба дефекта project-state-panel: Requirements Change status падал из-за отсутствующего onFilter, Edit — из-за Drawer, читавшего entity.body/indexRow.evidenceRefs у строки без REQ-файла; Cases теперь открывает Case details в правой колонке #ps-rail, inline-детали убраны. client.js пересобран (520.0 KiB), тесты панели 104/104 pass, живой сценарий H07 с пересобранным бандлом (через перехват /plugins в браузере) прошёл все промежуточные состояния, axe 0 нарушений, узкий экран 390 без переполнения. Установленный на :3080 клиент ещё старый и требует переустановки/перезапуска или замены client.js."
role: UX/UI
scope: [plugins/project-state-panel/]
---

Исправить два дефекта project-state-panel по результатам живой приёмки H07: 1) Requirements → быстрые действия Edit / Change status на любой строке роняют панель: TypeError: Cannot read properties of undefined (reading 'body') в Drawer, слот main исчезает; найти корень (ожидание entity.body у строки/черновика) и исправить в plugins/project-state-panel/src, чтобы Edit/Change status открывали требование и меняли статус без падения; 2) Cases → Open case раскрывает Case details внутри строки списка, а #ps-rail остаётся пустым; по R-H36/TASK-546 подробности тестового кейса должны открываться в правой колонке, как в Plan/Requirements/Tasks/Documents. Пересобрать client.js штатным build-client.mjs, прогнать тесты project-state-panel и живой сценарий node docs/cases/h07-panel/live.mjs (если :3080 использует собранный client.js — проверить; не перезапускать :3080 и не менять профиль/state/другие плагины). Верни изменённые файлы, команды/вывод/коды и что не проверено.
