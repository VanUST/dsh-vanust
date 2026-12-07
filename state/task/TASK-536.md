---
id: TASK-536
kind: task
title: "Батч: поиск решений"
status: done
revision: 5
createdAt: 2026-11-29T12:29:21.523Z
updatedAt: 2026-11-29T12:37:08.033Z
boardId: task-mx1tg93j-oxj33y
chore: true
choreReason: "Правка поиска и сбоя завершённых инициатив готова: нужна сборка панели, коммит и push."
nonScope: ["Не менять project-state.", "Не останавливать серверы."]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["Коммит 7d0c867: 22 файла, +615/−71; push 2c41076..7d0c867 main -> main, локальное и удалённое совпадают.", "Пакет project-state-panel 0.1.56 → 0.1.57 (sha256 6e55b869…); project-state не менялся, в работе 0.1.27.", "make verify exit 0 до и после коммита; check-portability прошёл tarball:matches-source.", "kit-update: install-plugins project-state 0.1.27 и project-state-panel 0.1.57; установлены 0.1.25 и 0.1.54 — правка поиска в работе ещё не активна."]
resultSummary: "Батч поиска решений закоммичен и запушен (7d0c867): панель 0.1.57 собрана, verify зелёный; для живой работы нужен один перезапуск, который поднимет 0.1.27 и 0.1.57."
role: DEVOPS
scope: [packages/, plugins/project-state-panel/package.json]
---

Собери и закоммить правку поиска решений. Подними версию project-state-panel, пересобери пакет, удали прежний tgz, прогони make verify, закоммить и запушь. Приложи план kit-update: что установлено сейчас и что встанет после перезапуска рабочего сервера. Верни: коммит, версия и sha256, коды verify и push, план.
