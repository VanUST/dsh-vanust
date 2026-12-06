---
id: TASK-809
kind: task
title: "Пересборка панели 0.1.89"
status: done
revision: 5
createdAt: 2026-12-05T20:35:45.524Z
updatedAt: 2026-12-05T20:37:32.119Z
boardId: task-mxavg5tm-bgehfb
chore: true
choreReason: "Пересборка архива после починки client.js: без неё дерево не проходит check-portability (tarball:matches-source), а живой профиль остаётся на старой панели."
nonScope: ["Другие плагины — не пересобирать", "Сервер, профиль, state/ — не трогать", "client.js — не менять"]
owner:
  kind: agent
  label: DEVOPS
  sessionId: 2c7e9cbe-8b0b-46fd-8ca0-085f98248929
preset: devops
resultEvidence: ["plugins/cc-dsh-project-state-panel-0.1.89.tgz, sha256 14910ab3…, манифест 0.1.89; старый 0.1.88 удалён", "node scripts/check-portability.mjs → 22/22 pass, exit 0", "Сервер и профиль не тронуты: :3080 HTTP 401; установленная панель 0.1.87, пин на удалённый 0.1.87.tgz"]
resultSummary: "Панель пересобрана в 0.1.89, переносимость 22/22, старый архив удалён; сервер не тронут, установка остаётся за перезапуском владельца."
role: DEVOPS
sessions:
  - sessionId: 2c7e9cbe-8b0b-46fd-8ca0-085f98248929
    label: DEVOPS
    role: DEVOPS
    status: sleeping
---

Пересобрать архив плагина панели после починки client.js: поднять версию до 0.1.89, собрать plugins/cc-dsh-project-state-panel-0.1.89.tgz, проверить переносимость (22/22) и убрать старый архив 0.1.88. Сервер не перезапускать.
