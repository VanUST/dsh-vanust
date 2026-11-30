---
id: TASK-587
kind: task
title: "Собрать панель с правкой переполнения"
status: done
revision: 5
createdAt: 2026-11-30T08:07:02.830Z
updatedAt: 2026-11-30T08:20:17.248Z
boardId: task-mx2zirrz-etdo82
chore: true
choreReason: "Найдена и устранена причина внутреннего переполнения панели; нужен пакет и коммит, чтобы правка дошла до живого сервера."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["project-state-panel 0.1.63 → 0.1.64, sha256 62a771d9…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит 45a2d7f (21 файл, +287/−56) запушен, локальное и удалённое совпадают.", "kit-update --check: drift kit-changed, план install project-state-panel 0.1.64, установлена 0.1.63."]
resultSummary: "Панель 0.1.64 собрана и запушена (45a2d7f): правка переполнения, баланс колонок и токен дорожки; verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить панель с правкой переполнения (nowrap-абзац .ps-meta больше не держит минимум 532 px), балансом колонок и токеном дорожки. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
