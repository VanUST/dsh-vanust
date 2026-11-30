---
id: TASK-600
kind: task
title: "Тесты панели и сборка с английским интерфейсом"
status: active
revision: 2
createdAt: 2026-11-30T08:36:56.137Z
updatedAt: 2026-11-30T08:36:56.618Z
boardId: task-mx30l747-jlyjrx
chore: true
choreReason: "Английский интерфейс во всех режимах плюс ожидания относительного времени в тесте — нужен пакет, тесты и коммит."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json, plugins/project-state-panel/test/]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: active
---

Собери и закоммить панель с английским интерфейсом во всех режимах. Сначала прогони тесты панели и приложи итог — правка ожиданий относительного времени уже внесена, надо подтвердить, что набор снова зелёный. Затем подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify до и после коммита, закоммить и запушь. Верни: итог тестов, версию и sha256, коды verify и push, коммит, план kit-update.
