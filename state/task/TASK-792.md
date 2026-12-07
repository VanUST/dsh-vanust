---
id: TASK-792
kind: task
title: "Прогон тестов кейсов после отказа пустой поверхности"
status: done
revision: 6
createdAt: 2026-12-05T19:21:48.512Z
updatedAt: 2026-12-05T19:31:18.467Z
boardId: task-mxasti7y-ibcm91
chore: true
choreReason: "После отказа SURFACE_HASH_UNAVAILABLE один тест библиотеки кейсов ждал ok:true на нечитаемой поверхности; фикстура дополнена файлом поверхности, нужен прогон."
nonScope: ["plugins/, tests/, docs/ — только чтение и запуск", "state/, .dsh/, установленный профиль"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-331]
resultEvidence: ["node --test plugins/test-cases/test/*.test.mjs → 83/83, exit 0", "node --test tests/w3/surface.test.mjs → 5/5, exit 0", "node scripts/check-portability.mjs → 22/22, exit 0"]
resultSummary: "Прогон зелёный: библиотека 83/83, поверхность 5/5, упаковка 22/22; хеш каталога и отказ пустой поверхности покрыты."
role: TESTER
---

Доказать, что после исправления фикстуры run-cwd-pinned тесты библиотеки кейсов снова зелёные и что хеш каталога, отказ SURFACE_HASH_UNAVAILABLE и упаковка 0.1.62 согласованы.
