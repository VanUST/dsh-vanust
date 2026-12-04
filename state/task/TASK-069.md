---
id: TASK-069
kind: task
title: "F2 Attach не обходит гейт оракула"
status: done
revision: 6
createdAt: 2026-12-03T20:19:09.393Z
updatedAt: 2026-12-03T20:22:07.394Z
acceptance:
  - text: "attach к строке без оракула, приёмочных условий и критериев отказывает `oracle_required` — как новая делегация"
    done: false
  - text: "attach к строке с целью проходит, ничего не ломается"
    done: false
  - text: "правило в одном месте: проверка читает состояние строки, а не путь вызова"
    done: false
  - text: "make test ONLY=orchestrator зелёный, make verify зелёный"
    done: false
boardId: task-mx7zzu2l-zekp4k
chore: true
choreReason: "Найдено при B19: attach к заранее созданной строке обходит гейт оракула — бриф напечатал Oracle MISSING, и делегация прошла."
nonScope: ["Менять формат брифа", "Сервер не перезапускать"]
owner:
  kind: agent
  label: BACKEND
preset: backend
resultEvidence: ["board-limit.test.mjs → 8 pass, 0 fail, включая новый тест: attach к строке без цели → oracle_required, 0 созданий, 0 запусков", "Удалено исключение `attachId === ''`; attach проверяет состояние строки тем же предикатом oracleRefusal", "Фикстуры attach в board-limit, debt-limit, delegation-basis, devops-lane, scope-overlap, session-reuse получили acceptance — их пустые acceptance и были обходом", "make test ONLY=orchestrator 14/14 (1 карантин), make verify exit 0; orchestrator 0.1.112 sha256 acf69f4f…"]
resultSummary: "Гейт оракула больше не зависит от пути вызова: attach проверяет состояние строки тем же предикатом, что и создание — строка без оракула, приёмочных условий и критериев получает oracle_required до создания ребёнка. Шесть фикстур делегирования, у которых acceptance был пуст, приведены к контракту: пустой acceptance и был обходом."
role: BACKEND
scope: [plugins/orchestrator/]
---

Закрыть обход гейта оракула через attach.

Сейчас `delegate_task` без цели отказывает `oracle_required`, но обходится в два шага: `task_create` пустой строки, затем делегация attach'ем к ней — attach исключён из проверки. При `B19` это и произошло: бриф напечатал `Oracle … MISSING`, и делегация прошла.

1. Проверка должна читать состояние строки: нет оракула, нет приёмочных условий, нет критериев — `oracle_required`, пришла ли строка из создания или из attach.
2. Существующие делегации с целью не ломаются.
3. Одно место правила: путь вызова не решает, проверяется строка.

Проверки: `make test ONLY=orchestrator`, `make verify`.

Ответ: что изменено, как проверено (отказ и проход), что не проверено.
