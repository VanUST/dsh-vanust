---
id: TASK-557
kind: task
title: "Собрать панель с новым видом плана"
status: done
revision: 5
createdAt: 2026-11-29T16:29:05.770Z
updatedAt: 2026-11-29T16:45:26.443Z
boardId: task-mx220kcc-97xr8e
chore: true
choreReason: "Панель переделана (карточки, прогресс, чипы) — нужно собрать пакет, закоммитить, чтобы владелец увидел новый вид."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит db2313c (17 файлов, +297/−97), push b109ab5..db2313c, локальное и удалённое совпадают.", "project-state-panel 0.1.57 → 0.1.58, sha256 66281c61…; прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита.", "kit-update план: install-plugins cc-dsh-project-state-panel-0.1.58.tgz; установлена 0.1.57."]
resultSummary: "Панель 0.1.58 с новым видом вкладки плана собрана, закоммичена и запушена; на сервер попадёт после перезапуска."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить новый вид вкладки плана. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: какая версия панели встанет после перезапуска. Верни: версию и sha256, коды verify и push, коммит, план.
