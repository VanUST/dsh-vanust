---
id: TASK-569
kind: task
title: "Финальный батч: стадии, связь требований, предупреждение"
status: active
revision: 2
createdAt: 2026-11-29T17:08:45.908Z
updatedAt: 2026-11-29T17:08:46.068Z
boardId: task-mx23fku7-9gzod1
chore: true
choreReason: "Финальный батч: три плагина изменены, пакеты не пересобраны, make verify красный на tarball:matches-source."
nonScope: ["Не менять код по существу.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state/package.json, plugins/project-state-panel/package.json, plugins/analysis/package.json, state/views/]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери финальный батч. Сделай: (1) подними версии project-state, project-state-panel и analysis, пересобери три пакета, удали прежние tgz; (2) перегенерируй виды и приложи числа по стадиям и по инициативам с работой; (3) прогони make verify до и после коммита, приложи check-portability; (4) закоммить и запушь; (5) приложи план kit-update и отдельно скажи статус scripts/analysis-before-decomposition-proof.mjs. Верни: версии и sha256, числа по видам, коды verify и push, коммит, план.
