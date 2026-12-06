---
id: TASK-786
kind: task
title: "Хеш поверхности: каталог компонента как дерево файлов"
status: done
revision: 5
createdAt: 2026-12-05T19:09:56.205Z
updatedAt: 2026-12-05T19:23:24.922Z
acceptance:
  - text: "fileHash каталога меняется при изменении вложенного файла и совпадает для двух одинаковых деревьев; fileHash файла не изменился"
    done: false
  - text: "resolveSurface('plugins/analysis/', policy) даёт ok; линт печатает исторические имена и выходит 0"
    done: false
  - text: "tests/w3/surface.test.mjs — exit 0, включая отказ SURFACE_HASH_UNAVAILABLE для нечитаемой поверхности"
    done: false
  - text: "case_record с surfaceFiles: ['plugins/analysis/'] пишет непустой sha256; нечитаемая поверхность не пишет кейс"
    done: false
boardId: task-mxaseel9-f8mzdu
inline: true
reqId: REQ-331
reqIds: [REQ-331]
resultEvidence: ["node --test tests/w3/surface.test.mjs → 5/5, exit 0; проверяет хеш дерева и SURFACE_HASH_UNAVAILABLE", "node --test plugins/test-cases/test/*.test.mjs → 83/83, exit 0; фикстура run-cwd-pinned дополнена файлом поверхности", "node scripts/check-portability.mjs → 22/22, exit 0; архив 0.1.62 совпадает с источником"]
resultSummary: "Исполнено ARCH-SURFACE-1: fileHash считает каталог компонента деревом, пустая поверхность отвергается (SURFACE_HASH_UNAVAILABLE). Проверки 5/5 поверхности и 83/83 библиотеки зелёные, архив 0.1.62 совпадает с источником."
scope: [plugins/test-cases/lib/schema.mjs, plugins/test-cases/test-cases.mjs, tests/w3/surface.test.mjs]
---

Исполнить ARCH-SURFACE-1: fileHash в plugins/test-cases/lib/schema.mjs считает каталог компонента деревом файлов, чтобы правка plugins/analysis/store.mjs или plugins/project-state/lib/views.mjs переводила кейс в stale. Добавить проверки в tests/w3/surface.test.mjs.
