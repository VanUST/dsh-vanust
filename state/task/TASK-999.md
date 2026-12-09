---
id: TASK-999
kind: task
title: "Собрать строку мутации, запушить всё дерево, установить"
status: active
revision: 3
createdAt: 2026-12-09T11:28:36.421Z
updatedAt: 2026-12-09T11:28:41.071Z
acceptance:
  - text: "Панель переупакована (0.1.109 → 0.1.110), check-portability exit 0, панельные тесты 67/67."
    done: false
  - text: "Коммит и пуш всего дерева (кроме .tmp/), включая ARCHITECT-HANDOVER.md, обновлённые кейсы и строку мутации; remote HEAD совпадает."
    done: false
  - text: "kit-update --apply и --check без расхождений; установленная версия панели названа; сервер не перезапущен; команда перезапуска в отчёте."
    done: false
boardId: task-mxg1okhl-wg8587
chore: true
choreReason: "Собрать и опубликовать строку метрик мутации и обновлённые кейсы по просьбе владельца («запуши все»)."
nonScope: ["Не перезапускать :3080; не менять профиль вручную; не трогать .dsh-записи нарушений."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [plugins/project-state-panel/]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: active
---

Переупаковать панель со строкой метрик мутации (0.1.110), прогнать тесты и check-portability; закоммитить и запушить всё дерево, включая ARCHITECT-HANDOVER.md и обновлённые кейсы; kit-update --apply и --check без расхождений; назвать установленную версию и команду перезапуска. Сервер не перезапускать.
