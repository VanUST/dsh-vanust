---
id: TASK-788
kind: task
title: "Пересобрать архив test-cases после правки хеша"
status: cancelled
revision: 5
createdAt: 2026-12-05T19:11:45.696Z
updatedAt: 2026-12-05T20:01:35.321Z
boardId: task-mxasgliv-owxmph
nonScope: ["plugins/test-cases/lib/schema.mjs и тесты — уже изменены, не трогать", "docs/cases/ — кейс обновит TESTER", "state/, .dsh/, установленный профиль, сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-331]
role: BACKEND
scope: [plugins/test-cases/package.json, "plugins/cc-dsh-test-cases-*.tgz"]
---

Пересобрать архив плагина кейсов после правки fileHash: новый архив должен совпадать с источником, иначе проверка портируемости (tarball:matches-source) красная и кейс B-1 не может дать зелёный прогон.
