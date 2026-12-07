---
id: TASK-833
kind: task
title: "Повторная проверка основания после записи связи текста"
status: done
revision: 6
createdAt: 2026-12-06T14:28:59.143Z
updatedAt: 2026-12-06T14:42:00.440Z
acceptance:
  - text: "Для всех пяти требований исходный authorityOf на docs/analysis/harness-review.json возвращает approved:true"
    done: false
  - text: "Если хоть одно не одобрено — назван точный код и причина (specHash не совпал с requirementBasisHash)"
    done: false
  - text: "Ничего не изменено; приведён вывод по каждому требованию"
    done: false
boardId: task-mxbxsxae-xdu3fh
chore: true
choreReason: "Проверка, что записанный specHash одобряет основание, — последний вход перед перезапуском."
nonScope: ["Изменение записи и кода", "Развёртывание"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["authorityOf после записи: approved:true у R-1…R-5, kind document, code отсутствует", "specHash совпал с requirementBasisHash у всех пяти; file_sha256 6e9237…, recordRev 24, allApproved true, exit 0"]
resultSummary: "После записи связи текста основание одобрено у всех пяти требований; прежний отказ authority_text_changed не воспроизводится."
role: TESTER
---

Повторить проверку основания после записи specHash: для каждого из пяти требований harness-review вызвать authorityOf и напечатать approved/code. Ожидается approved:true у всех. Ничего не менять.
