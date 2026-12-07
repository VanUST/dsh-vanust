---
id: TASK-832
kind: task
title: "Проверка основания: authorityOf на реальной записи"
status: done
revision: 6
createdAt: 2026-12-06T14:27:59.176Z
updatedAt: 2026-12-06T14:41:59.290Z
acceptance:
  - text: "Для каждого из пяти требований harness-review (R-1…R-5) вызван исходный authorityOf из plugins/analysis/store.mjs на реальной записи docs/analysis/harness-review.json и напечатан результат: approved и code (или kind)"
    done: false
  - text: "Напечатан фактический sha256 файла HARNESS-REVIEW.md и сравнён с тем, что записан в source.document.sha256 каждого требования"
    done: false
  - text: "Если какое-то требование не одобрено — назван точный код (authority_unknown / authority_document_version / authority_document_section) и что именно не совпало"
    done: false
  - text: "Ничего не изменено: ни запись анализа, ни документ, ни код"
    done: false
boardId: task-mxbxrmgu-by0vqn
chore: true
choreReason: "Проверка основания перед последним перезапуском: закрытие требует одобренного основания, и лучше узнать это сейчас, чем после перезапуска."
nonScope: ["Изменения записи анализа и документа", "Продуктовый код", "Развёртывание"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["authorityOf на docs/analysis/harness-review.json до правки: approved:false, authority_text_changed, specHash null у R-1…R-5", "sha256(HARNESS-REVIEW.md) = 6e9237…, разделы ## 1.…## 5. найдены — версия и раздел не виноваты"]
resultSummary: "Проверка вскрыла причину отказа основания: у всех пяти требований отсутствовал source.specHash, поэтому authorityOf возвращал authority_text_changed. Документ и разделы верны."
role: TESTER
---

Проверить, что основание пяти требований записи harness-review действительно одобряется: для каждого требования вызвать исходный authorityOf и напечатать approved/code, а также фактический sha256 HARNESS-REVIEW.md и сравнить с записанным. Это последний неизвестный вход перед перезапуском.
