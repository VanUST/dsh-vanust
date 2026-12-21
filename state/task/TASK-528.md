---
id: TASK-528
kind: task
title: "H08 — независимая приёмка передачи документов и Overview"
status: done
revision: 8
createdAt: 2026-12-19T10:56:57.789Z
updatedAt: 2026-12-19T11:07:09.228Z
acceptance:
  - text: "Кейс H08 независимо измерен: red exit 1 на копии до H08, green exit 0 на текущем; все пункты AC-1 проверены; вердикт записан, case_gate без блокеров; названо непроверенное."
    done: false
boardId: task-mxuayf2o-wyfcrz
chore: true
choreReason: "Независимая приёмка H08; не реализация требования."
nonScope: ["Не менять продукт, plugins/designmap/, плагины, scripts/, state/, docs/ARCHITECTURE.md, docs/analysis/harness-evolution.json", "Не перезапускать :3080; не менять требования; не выводить секреты"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["red /tmp/h08-red-docs runId mxub0uum-lx3h7-1 exit 1", "green runId mxub0xvv-t91a3-1 exit 0; sources 4, copied docs/notes.md+docs/plan.md, skipped 6, redacted true, oldPageUnchanged true", "case_gate task-mxuamsln-nkowqq → ok true, blockers [], checked 73"]
resultSummary: "H08 независимо проверен: кейс docs/cases/h08-docs/overview-copy.mjs; red на копии до H08 exit 1, green на текущем exit 0; проверены Overview, изоляция, текстовая замена, copy-docs, секреты, пропуски, явный selected/allowed, сохранность старых карт и читаемость передачи; case_gate без блокеров."
role: TESTER
scope: [docs/cases/]
---

Независимо проверь H08 (task-mxuamsln-nkowqq, AC-1) и запиши кейс в docs/cases/h08-docs/: (1) designmap overview строит docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md, docs/INDEX.md в статическую designmap/out/overview.html и текстовую замену overview.txt; HTML изолирован: CSP default-src 'none', нет script, network, localStorage/sessionStorage, команд; содержимое экранируется; при ошибке/недоступности есть читаемая текстовая замена; Overview — производная страница, не второй источник; (2) copy-docs копирует разрешённые документы в designmap/out/handoff, показывает объём, список скопированных и пропущенных с причинами; маскирует строки с секретами; исключает секретные пути, docs/analysis, docs/cases и выход за пределы проекта; явный список selected/allowed проверить отдельно; (3) старые designmap/pages/*.excalidraw остаются как данные, не удаляются и не изменяются; обязательные связи/проверки только с заменой; (4) слепая передача: по скопированному набору без истории чата назвать владельца правила, связи и способ проверки — проверь фактическим чтением скопированного набора; (5) red на копии до H08 (HEAD designmap) exit 1 и green на текущем exit 0; запиши кейс purpose acceptance, automated, linkedTaskId task-mxuamsln-nkowqq, покрытие AC-1, case_verify, case_gate. Продукт и docs/designmap не меняй; верни runId, вывод, коды, case_gate и что не проверено.
