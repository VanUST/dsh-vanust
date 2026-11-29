---
id: TASK-576
kind: task
title: "Собрать панель: сортировка и читаемость"
status: done
revision: 5
createdAt: 2026-11-29T17:43:57.350Z
updatedAt: 2026-11-29T18:04:43.280Z
boardId: task-mx24oth8-rlez9d
chore: true
choreReason: "Три раунда правок панели (навигатор, сортировка, читаемость) лежат только в исходнике: нужен пакет и коммит, чтобы владелец увидел их живьём."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["project-state-panel 0.1.61 → 0.1.62, sha256 77035cb5…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит 9d32e70 (21 файл, +405/−92) запушен, локальное и удалённое совпадают.", "kit-update --check: drift kit-changed, план install project-state-panel 0.1.62, установлена 0.1.60 — один перезапуск закроет оба пропущенных пакета."]
resultSummary: "Панель 0.1.62 собрана и запушена (9d32e70): навигатор, сортировка и читаемость строки в одном пакете; verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить последние правки вкладки плана: навигатор, сортировка, читаемость строки, ориентация. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
