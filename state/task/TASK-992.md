---
id: TASK-992
kind: task
title: "Собрать статичное окно, запушить и установить"
status: active
revision: 3
createdAt: 2026-12-08T16:59:33.239Z
updatedAt: 2026-12-08T16:59:39.049Z
acceptance:
  - text: "Панель переупакована (0.1.108 → 0.1.109), check-portability exit 0; панельные тесты 67/67."
    done: false
  - text: "Коммит и пуш всего дерева (кроме .tmp/), remote HEAD совпадает."
    done: false
  - text: "kit-update --apply exit 0 и --check без расхождений; установленная версия панели названа; сервер не перезапущен; в отчёте — команда перезапуска."
    done: false
boardId: task-mxey2cpe-4u9yn1
chore: true
choreReason: "Собрать и опубликовать статичное окно состояний и закрытие без сдвига по просьбе владельца («запуши все»)."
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

Переупаковать панель с правками (закрытие без сдвига и статичное окно), прогнать панельные тесты 67/67, check-portability; закоммитить и запушить всё дерево; kit-update --apply и --check без расхождений; назвать установленную версию панели. Сервер не перезапускать; в отчёте — команда перезапуска.
