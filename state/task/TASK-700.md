---
id: TASK-700
kind: task
title: "Упаковать проверку перекрытий заметок для установки"
status: done
revision: 6
createdAt: 2026-12-04T15:04:59.301Z
updatedAt: 2026-12-04T15:51:14.667Z
acceptance:
  - text: "Архив новой версии содержит свежую серверную сборку; извлечённый из архива плагин находит перекрытие заметки на прежней странице и даёт 100/100 на исправленной. В архиве сохранены клиентские файлы."
    done: false
boardId: task-mx947nuu-3l9vox
chore: true
choreReason: "Доставить ранее проверенную правку карты в устанавливаемом архиве; новое поведение не добавляется."
nonScope: ["Не менять исходник, клиентскую сборку, карту, другие плагины, установленный профиль или сервер 3080."]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultArtifacts: [plugins/cc-dsh-designmap-1.0.6.tgz, /tmp/dm-pack/archive-lint.mjs, /tmp/dm-proof2/render/out/workflow.png]
resultEvidence: ["node build-client.mjs --host-only → 85.7 KiB, exit 0; SHA-256 e12be732df4461aee7e7abfe117281febd5dda7b9bb9210ea059ba08d5bfcd6a.", "node scripts/pack-plugin.mjs --dir plugins/designmap → 1.0.5 → 1.0.6, exit 0; SHA-256 архива 9bb7f9ab8875bcd46358852729693abc5bc7a136aac43f83fa5d0711494ba497. Сверены состав архива, совпадение серверной сборки и обоих клиентских файлов с деревом.", "node /tmp/dm-pack/archive-lint.mjs → прежняя страница 82/100, одно перекрытие t2/n2 площадью 9072 px²; исправленная 100/100, 0 замечаний; exit 0. Прочитан драйвер: вызывает зарегистрированный map_lint извлечённого плагина."]
resultSummary: "Плагин карты упакован в версии 1.0.6. Извлечённая из архива серверная сборка находит перекрытие на прежней странице; исправленная страница проходит без замечаний. Клиентские файлы не изменились."
role: BACKEND
scope: [plugins/designmap/dist/index.mjs, plugins/designmap/package.json, plugins/cc-dsh-designmap-1.0.5.tgz, plugins/cc-dsh-designmap-1.0.6.tgz]
---

Архив плагина карты содержит проверенное изменение: на исходной странице lint находит перекрытие, исправленная страница проходит чисто. Сервер не менять.
