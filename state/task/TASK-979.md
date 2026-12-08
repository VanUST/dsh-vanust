---
id: TASK-979
kind: task
title: "Страж: не приписывать сессии чужую правку"
status: done
revision: 6
createdAt: 2026-12-08T14:57:28.605Z
updatedAt: 2026-12-08T14:59:29.350Z
acceptance:
  - text: "Аудит оболочки больше не приписывает сессии файл, который в том же окне изменила другая сессия через write/edit: для такой сессии нарушения не записывается."
    done: false
  - text: "Реальная запись файла продукта самой оболочкой по-прежнему записывается и блокирует строку (product_shell_violation)."
    done: false
  - text: "Тесты proof-guard зелёные, включая новый тест с двумя сессиями; поведение ledger/runtime-исключений не изменилось."
    done: false
boardId: task-mxetpd4q-d3rnhh
chore: true
choreReason: "Дефект стража: аудит оболочки приписывает сессии чужую правку, записанную другой сессией в том же окне; четыре строки доски из-за этого не закрываются."
nonScope: ["Не менять taskboard, правило shellResolution и вердикты; не трогать state/ и :3080."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
preset: backend
resultEvidence: ["node --test plugins/proof-guard/test/*.test.mjs → 14/14, exit 0; новый тест на HEAD-версии плагина — 5/6, exit 1", "proof-guard.mjs:372-390 карта lastWriters; :470-486 вычитание чужой записи из diff; :536-551 запись писателя в pre-execute write/edit", "Новый тест: после записи DOCS-сессии в окне у sess-tester нарушений нет; прямая запись оболочкой — ровно одно нарушение src/product.mjs"]
resultSummary: "Атрибуция стража исправлена: аудит оболочки запоминает последнего писателя по пути (sessionId из pre-execute write/edit) и вычитает чужую запись, попавшую в окно; реальная запись продукта оболочкой, запись из прошлого окна и неизвестный писатель по-прежнему фиксируются. Тесты 14/14; новый тест на прежней версии красный."
role: BACKEND
scope: [plugins/proof-guard/]
sessions:
  - sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Устранить ложную атрибуцию аудита оболочки: сессия не должна получать нарушение за файл, который в том же окне изменила другая сессия через write/edit. Вести учёт последнего писателя по пути (sessionId) из pre-execute write/edit и исключать такие файлы из diff оболочки; реальная запись файла продукта самой оболочкой по-прежнему фиксируется; неизвестный писатель — нарушение. Добавить тест с двумя сессиями; все тесты proof-guard зелёные.
