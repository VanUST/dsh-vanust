---
id: TASK-572
kind: task
title: "Собрать панель с навигатором"
status: done
revision: 5
createdAt: 2026-11-29T17:21:38.263Z
updatedAt: 2026-11-29T17:43:58.626Z
boardId: task-mx23w4s9-lbenun
chore: true
choreReason: "Панель переделана в две области — нужно собрать пакет и закоммитить, чтобы владелец увидел новый экран."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["project-state-panel 0.1.60 → 0.1.61, sha256 29d2b69d…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит b2a0781 (20 файлов, +675/−133) запушен, локальное и удалённое совпадают.", "kit-update --check: drift kit-changed, план install project-state-panel 0.1.61, установлена 0.1.60."]
resultSummary: "Панель с навигатором собрана и запушена (b2a0781): версия 0.1.61, verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить новую вкладку плана с навигатором. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
