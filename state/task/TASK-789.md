---
id: TASK-789
kind: task
title: "Пересобрать архив test-cases и проверить упаковку"
status: done
revision: 5
createdAt: 2026-12-05T19:12:50.871Z
updatedAt: 2026-12-05T19:17:03.889Z
boardId: task-mxasi0ac-x9gcmo
nonScope: ["plugins/test-cases/lib/schema.mjs и тесты — уже изменены, не трогать", "docs/cases/ — кейс обновит TESTER", "state/, .dsh/, установленный профиль, сервер"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-331]
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/test-cases → 0.1.60 -> 0.1.61, tarball cc-dsh-test-cases-0.1.61.tgz, sha256 a03a4d54…, старый удалён, exit 0", "node scripts/check-portability.mjs → 22/22 portability and packaging checks passed, exit 0, включая tarball:matches-source", "node --test tests/w3/surface.test.mjs → tests 5, pass 5, fail 0, exit 0", "Побайтовая сверка: 15 файлов архива равны источнику; packed schema.mjs sha256 e5d5459f… = source"]
resultSummary: "Архив плагина кейсов пересобран после правки fileHash: 0.1.61, старый удалён, 22/22 проверки портируемости зелёные, поверхностный тест 5/5, упакованный schema.mjs побайтово равен источнику."
role: DEVOPS
scope: [plugins/test-cases/package.json, "plugins/cc-dsh-test-cases-*.tgz"]
---

Пересобрать архив плагина кейсов после правки fileHash: новый архив должен совпадать с источником, иначе проверка портируемости (tarball:matches-source) красная и кейс B-1 не может дать зелёный прогон.
