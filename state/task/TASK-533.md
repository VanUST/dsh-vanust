---
id: TASK-533
kind: task
title: "Батч: команда обновления видов и правки панели"
status: active
revision: 2
createdAt: 2026-11-29T12:13:09.341Z
updatedAt: 2026-11-29T12:13:09.654Z
boardId: task-mx1svexk-9pxzjr
chore: true
choreReason: "Накопились команда обновления проекций и правки панели по находкам критика — нужны сборка, коммит, push и обновление второго экземпляра для просмотра."
nonScope: ["Не останавливать 3080.", "Не менять код по существу."]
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

Собери батч и обнови второй экземпляр. Сделай: (1) подними версии project-state и project-state-panel, пересобери пакеты, удали прежние tgz; (2) прогони make verify, закоммить и запушь; (3) в staging-доме на 3081 поставь новые пакеты и перезапусти второй экземпляр (pid назови), 3080 не трогай; (4) перегенерируй виды через команду состояния и приложи, что в index.json поле initiative есть у всех требований, а generatedAt и lastSeq на месте; (5) назови адрес со токеном (или где его взять) и команду остановки второго экземпляра. Верни: коммит, версии и sha256, коды verify и push, состояние второго экземпляра.
