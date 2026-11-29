---
id: TASK-560
kind: task
title: "Батч: возврат доказательства и заголовки"
status: active
revision: 2
createdAt: 2026-11-29T16:45:26.049Z
updatedAt: 2026-11-29T16:45:26.249Z
boardId: task-mx22lkns-y8s7d2
chore: true
choreReason: "Возврат упавшего доказательства и полные заголовки готовы, но пакеты не пересобраны: make verify красный, живой сервер на старых бандлах."
nonScope: ["Не менять код по существу.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json, state/views/]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить батч возврата доказательства. Сделай: (1) подними версии project-state и project-state-panel, пересобери пакеты, удали прежние tgz; (2) перегенерируй виды командой состояния и приложи числа: сколько требований попало в «Требования без доказательства», сколько инициатив вернулось в работу, размер plan.yaml; (3) make verify до и после коммита; (4) коммит и push; (5) скажи, падает ли scripts/analysis-before-decomposition-proof.mjs и падал ли на HEAD без правки; (6) приложи план kit-update. Верни: версии и sha256, числа по видам, коды verify и push, коммит, план, статус того падения.
