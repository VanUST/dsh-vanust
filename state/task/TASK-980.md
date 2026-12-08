---
id: TASK-980
kind: task
title: "Собрать правку стража и подготовить перезапуск"
status: active
revision: 3
createdAt: 2026-12-08T14:59:23.736Z
updatedAt: 2026-12-08T14:59:26.279Z
acceptance:
  - text: "proof-guard переупакован и установлен; check-portability exit 0; коммит и пуш, remote HEAD совпадает."
    done: false
  - text: "kit-update --apply exit 0 и --check без расхождений; установленная версия proof-guard названа; сервер не перезапущен."
    done: false
  - text: "В отчёте — команда перезапуска через обёртку."
    done: false
boardId: task-mxetrtzm-w1k8vr
chore: true
choreReason: "Собрать и установить правку стража, подготовить перезапуск по просьбе владельца."
nonScope: ["Не перезапускать :3080; не менять профиль вручную; не трогать .dsh-записи нарушений."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
preset: devops
role: DEVOPS
scope: [plugins/proof-guard/]
sessions:
  - sessionId: 0be38a63-e126-4a54-854e-9f7e02097563
    label: DEVOPS
    role: DEVOPS
    status: active
---

Переупаковать proof-guard с правкой атрибуции, проверить portability, закоммитить и запушить всё дерево, выполнить kit-update --apply и --check без расхождений; назвать установленную версию. Сервер не перезапускать; в отчёте — команда перезапуска.
