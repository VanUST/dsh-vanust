---
id: TASK-591
kind: task
title: "Собрать панель с английским интерфейсом"
status: done
revision: 5
createdAt: 2026-11-30T08:20:16.362Z
updatedAt: 2026-11-30T08:25:26.026Z
boardId: task-mx2zzs03-1i0kle
chore: true
choreReason: "Интерфейс переведён на английский по решению владельца — нужен пакет и коммит для живого экрана."
nonScope: ["Не менять другие плагины.", "Не трогать посторонние untracked файлы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["project-state-panel 0.1.64 → 0.1.65, sha256 83d974a0…, прежний tgz удалён; tarball:matches-source PASS.", "make verify exit 0 до и после коммита; коммит 4c303dc (20 файлов, +278/−64) запушен, локальное и удалённое совпадают.", "kit-update --check: drift kit-changed, план install project-state-panel 0.1.65, установлена 0.1.64."]
resultSummary: "Панель 0.1.65 собрана и запушена (4c303dc): английский интерфейс вкладки плана; verify зелёный до и после коммита."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить панель с английским интерфейсом: стадии, шапка с единицами счёта, группы, сортировка, пустые состояния. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Верни: версию и sha256, коды verify и push, коммит, план kit-update.
