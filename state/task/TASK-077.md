---
id: TASK-077
kind: task
title: "B20 Класс при закрытии: объявленный легче фактического — отказ"
status: done
revision: 28
createdAt: 2026-12-03T20:44:13.736Z
updatedAt: 2026-12-04T16:53:16.989Z
acceptance:
  - text: "при закрытии задачи класс пересчитывается по фактическому диффу и сравнивается с объявленным"
    done: false
  - text: "объявленный класс легче фактического — отказ с кодом, задача не закрывается"
    done: false
  - text: "равный или более тяжёлый объявленный класс закрытие не блокирует"
    done: false
  - text: "make test ONLY=orchestrator и ONLY=taskboard зелёные, make verify зелёный"
    done: false
boardId: task-mx80w2yn-jm3c3p
nonScope: ["Менять классификатор при делегировании (B7)", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
  sessionId: 7f70a59e-c738-43ad-b269-50da65f3534b
preset: backend
reqId: W-2
reqIds: [W-2]
resultEvidence: ["node scripts/accept-task.mjs --id task-mx80w2yn-jm3c3p"]
resultSummary: "work complete, acceptance via installed build"
role: BACKEND
scope: [plugins/orchestrator/, plugins/taskboard/, tests/w2/]
sessions:
  - sessionId: 7f70a59e-c738-43ad-b269-50da65f3534b
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Закрыть четвёртый критерий `W-2`: класс, объявленный легче фактического диффа, отклоняется **при закрытии**.

Сейчас `change_class_mismatch` работает только при делегировании (B7), а при закрытии никто не сверяет объявленный класс L0/L1/L2 с тем, что реально изменилось. Поэтому требование W-2 не может стать proven: его четвёртый критерий не измерен.

1. При закрытии задачи пересчитать класс по фактическому диффу (те же признаки, что у `computeChangeClass`: контракты, архитектура, данные, профиль; плюс число и характер файлов) и сравнить с объявленным классом строки.
2. Объявленный легче фактического → отказ с кодом (например `class_mismatch`), задача не закрывается, в отказе — объявленный и фактический.
3. Более тяжёлый или совпадающий объявленный класс не блокирует — ложных отказов быть не должно.
4. Один источник правды о классификации: использовать существующий `computeChangeClass`, а не второй список признаков.

Проверки: кейсы под `tests/w2/`, `make test ONLY=orchestrator`, `make test ONLY=taskboard`, `make verify`.

Ответ: как считается фактический класс при закрытии, коды отказов, что не проверено. Верни сводку в задачу.
