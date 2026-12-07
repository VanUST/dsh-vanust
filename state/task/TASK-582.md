---
id: TASK-582
kind: task
title: "Собрать панель после второй атаки"
status: done
revision: 5
createdAt: 2026-11-29T18:04:42.014Z
updatedAt: 2026-11-30T07:43:58.686Z
boardId: task-mx25fh7a-2k3ee8
chore: true
choreReason: "Панель правилась после последней сборки (шесть стадий, одна метрика, сообщения пустой инициативы, удаление мёртвого блока) — пакет и коммит нужны для живого экрана."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["project-state-panel 0.1.62 → 0.1.63, sha256 bbf159ac…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит c95e448 (21 файл, +284/−113) запушен, локальное и удалённое совпадают.", "kit-update --check: drift kit-changed, план install project-state-panel 0.1.63, установлена 0.1.60 — один перезапуск закроет три пропущенные версии."]
resultSummary: "Панель 0.1.63 собрана и запушена (c95e448): шесть стадий, одна метрика, три сообщения пустой инициативы, мёртвый блок удалён; verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить панель после второй атаки критика: шесть стадий в шапке, одна метрика N/M, три сообщения пустой инициативы, удалённый мёртвый блок. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
