---
id: TASK-527
kind: task
title: "Батч: иерархия в панели и виды"
status: active
revision: 2
createdAt: 2026-11-29T11:54:32.974Z
updatedAt: 2026-11-29T11:54:33.261Z
boardId: task-mx1s7hsm-57bsxf
chore: true
choreReason: "Нужно выкатить генератор видов и панель, иначе работающий сервер перезаписывает индекс старой версией и иерархия показывает пустоту."
nonScope: ["Не менять код по существу.", "Не трогать посторонние неотслеживаемые файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить иерархию: генератор видов (инициатива в строке требования, индекс кейсов) и панель (три уровня, живой режим, поиск). Подними версии project-state и project-state-panel, пересобери пакеты, удали прежние tgz, прогони make verify, закоммить и запушь. Отдельно приложи план kit-update: какие версии сейчас установлены и какие встанут после перезапуска. Верни: коммит, версии и sha256, вывод verify и push, план.
