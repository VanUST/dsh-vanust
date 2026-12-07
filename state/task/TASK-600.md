---
id: TASK-600
kind: task
title: "Тесты панели и сборка с английским интерфейсом"
status: done
revision: 4
createdAt: 2026-11-30T08:36:56.137Z
updatedAt: 2026-11-30T08:38:31.508Z
boardId: task-mx30l747-jlyjrx
chore: true
choreReason: "Английский интерфейс во всех режимах плюс ожидания относительного времени в тесте — нужен пакет, тесты и коммит."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
preset: devops
resultEvidence: ["Тесты панели: node --test plugins/project-state-panel/test/*.test.mjs → tests 23, pass 23, fail 0, exit 0; правка ожиданий относительного времени подтверждена.", "project-state-panel 0.1.65 → 0.1.66, sha256 1ea80fd9…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит ebed1ff (25 файлов, +452/−69) запушен, локальное и удалённое совпадают.", "kit-update --check: план write-profile-files cordis.patch.yml | install project-state-panel 0.1.66; установлена 0.1.65."]
resultSummary: "Тесты панели зелёные (23/23), панель 0.1.66 собрана и запушена (ebed1ff); в плане установки появилась чужая незакоммиченная правка профиля."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json, plugins/project-state-panel/test/]
sessions:
  - sessionId: 9975a578-5800-4dd0-98ba-1926a948fb3a
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Собери и закоммить панель с английским интерфейсом во всех режимах. Сначала прогони тесты панели и приложи итог — правка ожиданий относительного времени уже внесена, надо подтвердить, что набор снова зелёный. Затем подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify до и после коммита, закоммить и запушь. Верни: итог тестов, версию и sha256, коды verify и push, коммит, план kit-update.
