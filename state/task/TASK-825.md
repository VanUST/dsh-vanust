---
id: TASK-825
kind: task
title: "Публичная запись основания: схема принимает kind и document"
status: done
revision: 6
createdAt: 2026-12-06T11:07:41.157Z
updatedAt: 2026-12-06T14:59:47.161Z
acceptance:
  - text: "analysis_upsert с source {kind:'document', document:{path,sha256,section}} на временной записи возвращает ok и запись читается с тем же основанием"
    done: false
  - text: "authorityOf признаёт это основание одобренным (approved:true); неверный sha256 даёт authority_document_version, отсутствующий раздел — authority_document_section, а не invalid_record"
    done: false
  - text: "source {by,quote} без kind по-прежнему валиден и читается как раньше"
    done: false
  - text: "Тест через публичный путь записи (analysis_upsert/сервис), а не только через прямой вызов authorityOf; тест падает на прежней форме (unknown_key) и проходит после"
    done: false
  - text: "Приведены команда и код возврата; другие поля требования не затронуты"
    done: false
boardId: task-mxbqlc03-a1rt1w
nonScope: ["Правила независимости и подтверждения — они уже зелёные", "docs/cases/ и тесты тестировщика", docs/ARCHITECTURE.md, "Развёртывание"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [REQ-346]
resultEvidence: ["plugins/analysis/test/authority-schema.test.mjs: зелёный; на прежней форме — invalid_record unknown_key", "Живой analysis_upsert rev 24 принял source {kind:'document', document:{path,sha256,section}} и запись читается", "authorityOf на реальной записи: approved:true у всех пяти; неверный хеш даёт authority_document_version, отсутствующий раздел — authority_document_section"]
resultSummary: "Публичная запись основания работает: analysis_upsert принимает kind и document, authorityOf различает верный документ, неверный хеш и отсутствующий раздел; старое {by, quote} остаётся валидным."
role: BACKEND
scope: [plugins/analysis/store.mjs, plugins/analysis/test/]
---

Сделать так, чтобы проверяемое основание требования можно было записать публичным путём: analysis_upsert отклоняет source.kind и source.document как unknown_key, хотя normalizeSource и authorityOf их принимают. Схема записи должна разрешать и проверять те же ключи, что и нормализация: kind (message|document|proposal), message, document {path, sha256, section}, approval. Старое основание {by, quote} остаётся валидным. Доказать через анализ записи с настоящим документом (HARNESS-REVIEW.md) и через отказ на неверном хеше и отсутствующем разделе.
