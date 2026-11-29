---
id: TASK-557
kind: task
title: "Собрать панель с новым видом плана"
status: active
revision: 2
createdAt: 2026-11-29T16:29:05.770Z
updatedAt: 2026-11-29T16:29:05.952Z
boardId: task-mx220kcc-97xr8e
chore: true
choreReason: "Панель переделана (карточки, прогресс, чипы) — нужно собрать пакет, закоммитить, чтобы владелец увидел новый вид."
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

Собери и закоммить новый вид вкладки плана. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: какая версия панели встанет после перезапуска. Верни: версию и sha256, коды verify и push, коммит, план.
