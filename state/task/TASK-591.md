---
id: TASK-591
kind: task
title: "Собрать панель с английским интерфейсом"
status: active
revision: 2
createdAt: 2026-11-30T08:20:16.362Z
updatedAt: 2026-11-30T08:20:16.798Z
boardId: task-mx2zzs03-1i0kle
chore: true
choreReason: "Интерфейс переведён на английский по решению владельца — нужен пакет и коммит для живого экрана."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить панель с английским интерфейсом: стадии, шапка с единицами счёта, группы, сортировка, пустые состояния. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
