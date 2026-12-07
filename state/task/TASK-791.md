---
id: TASK-791
kind: task
title: "Пересобрать архив test-cases после отказа пустой поверхности"
status: done
revision: 5
createdAt: 2026-12-05T19:17:00.728Z
updatedAt: 2026-12-05T20:05:51.604Z
boardId: task-mxasncpv-zk2sjn
nonScope: ["plugins/test-cases/lib/schema.mjs, test-cases.mjs и тесты — уже изменены, не трогать", "docs/cases/ — кейс ждёт перезапуска сервера", "state/, .dsh/, установленный профиль, сервер"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
reqIds: [REQ-331]
resultEvidence: ["node scripts/pack-plugin.mjs --dir plugins/test-cases → 0.1.61 -> 0.1.62, cc-dsh-test-cases-0.1.62.tgz, sha256 c6a25b34…, старый удалён, exit 0", "node scripts/check-portability.mjs → 22/22 portability and packaging checks passed, exit 0", "node --test plugins/test-cases/test/*.test.mjs → tests 83, pass 83, fail 0, exit 0 (после фикстуры run-cwd-pinned)", "node --test tests/w3/surface.test.mjs → tests 5, pass 5, fail 0, exit 0"]
resultSummary: "Архив плагина кейсов пересобран после второй правки (хеш каталога + отказ SURFACE_HASH_UNAVAILABLE): 0.1.62, старый удалён, 22/22 проверки портируемости, тесты библиотеки 83/83 и поверхности 5/5 зелёные."
role: DEVOPS
scope: [plugins/test-cases/package.json, "plugins/cc-dsh-test-cases-*.tgz"]
---

Пересобрать архив плагина кейсов после второй правки (отказ SURFACE_HASH_UNAVAILABLE и хеш каталога) и доказать, что дерево консистентно: упаковка совпадает с источником, тесты поверхности и библиотеки кейсов зелёные.
