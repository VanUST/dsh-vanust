---
id: TASK-148
kind: task
title: "Полный make test: долг human в старых тестах"
status: done
revision: 5
createdAt: 2026-12-04T18:33:53.195Z
updatedAt: 2026-12-04T18:36:01.752Z
acceptance:
  - text: "Все падения вида human_required в старых тестах устранены правкой фикстур (человеческая формулировка добавлена), ассерты не ослаблены."
    done: false
  - text: "Полный `make test` зелёный (142/142) или назван следующий шаг с другой причиной."
    done: false
  - text: "make verify зелёный; перечень затронутых тестов и что в каждом изменено."
    done: false
boardId: task-mx9bo923-312use
chore: true
choreReason: "Долг B14 в старых тестах: они создают записи без обязательного human и останавливают полный make test на шаге 125/142; фикстуры нужно дополнить, иначе финальный прогон не зелёный."
nonScope: ["Не ослаблять проверки human и поверхности", "Не менять продуктовый код", "Не перезапускать сервер"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-017]
resultEvidence: ["tests/w3/surface.test.mjs: фикстура дополнена human, ассерты не тронуты; 4/4 зелёные", "Сбор падений по 13 каталогам одним node --test: единственное human_required — w3/surface.test.mjs", "Полный make test дошёл до шага 128/142; следующее падение — scripts/independent-verification-proof.mjs, тот же human_required в proof-скрипте", "make verify 22/22 exit 0"]
resultSummary: "Долг B14 в старых тестах закрыт: единственное падение human_required было в w3/surface.test.mjs, фикстура дополнена, ассерты не тронуты. Полный make test сдвинулся с 125 на 128 из 142; следующий такой же долг — в proof-скрипте scripts/independent-verification-proof.mjs."
role: BACKEND
scope: [tests/w3/, tests/b5/, tests/b6/, tests/b7/, tests/b10/, tests/b17/, tests/b18/, tests/b19/, tests/b20/, tests/b21/, tests/e2/, tests/e3/, tests/e4/]
---

Закрыть долг B14 в старых тестах: они создают записи без обязательного `human` и останавливают полный `make test`.

1. Прогони `make test` и собери все падения с `human_required` (не только первое).
2. В каждом таком тесте дополни фикстуру полем `human` с четырьмя непустыми частями; ассерты не ослаблять, проверяемое поведение не менять.
3. Прогони `make test` целиком; если он остановится на другом дефекте — назови шаг и причину.
4. `make verify` — код.

Верни: список затронутых тестов и что в каждом изменено, коды `make test` (или шаг остановки) и `make verify`, что не проверено.
