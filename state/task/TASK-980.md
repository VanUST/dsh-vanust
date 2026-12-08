---
id: TASK-980
kind: task
title: "Собрать правку стража и подготовить перезапуск"
status: done
revision: 7
createdAt: 2026-12-08T14:59:23.736Z
updatedAt: 2026-12-08T16:59:36.301Z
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
preset: devops
resultEvidence: ["proof-guard 0.1.11→0.1.12, sha256 d3ab96b7…; check-portability 22/22", "Коммит e0426a8, push exit 0; kit-update --apply exit 0, --check drift null; установлен 0.1.12"]
resultSummary: "Правка стража собрана и установлена; профиль сведён."
role: DEVOPS
scope: [plugins/proof-guard/]
---

Переупаковать proof-guard с правкой атрибуции, проверить portability, закоммитить и запушить всё дерево, выполнить kit-update --apply и --check без расхождений; назвать установленную версию. Сервер не перезапускать; в отчёте — команда перезапуска.
