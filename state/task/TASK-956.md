---
id: TASK-956
kind: task
title: "Свести два правила устаревания к одному: реестр"
status: done
revision: 10
createdAt: 2026-12-08T12:43:23.711Z
updatedAt: 2026-12-08T12:49:23.356Z
boardId: task-mxeowyul-o2v7kk
nonScope: ["Не менять документы, PLAN.md, продукт, записи анализа, state/ и :3080; не ослаблять отказ новому неотслеживаемому документу."]
owner:
  kind: agent
  label: BACKEND
  sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
preset: backend
reqIds: [R-5]
resultEvidence: ["node scripts/check-documentation.mjs → exit 0, PLAN.md как [AUDIT]; --registry-only → exit 0", "node --test scripts/test/check-documentation.test.mjs → 17/17; tests/b20/registry-gate.test.mjs → 7/7 (включая новый «старый отслеживаемый — AUDIT, новый — отказ»)", "Фикстура с пропавшей объявленной зависимостью: --registry-only --root /tmp/doc-missing-dep → exit 1, document_link_broken", "scripts/check-documentation.mjs:232-243 — --registry-only читает checkRegistry с audit; scripts/check-documentation.mjs:108-143 — документы под docs/ по реестру"]
resultSummary: "Два правила сведены к одному: регистрация — только docs/INDEX.md (checkRegistry), устаревание — только projectRow (объявленные ссылки, дата, пропавший файл). Жёсткий список трёх документов, обход docs/ с undeclared_document и сравнение даты с любым упомянутым файлом сняты; запрет состояния, строка даты и срок 180 дней сохранены. Строгий режим --registry-only теперь, как полная проверка, печатает старый отслеживаемый PLAN.md как AUDIT (exit 0), новый неотслеживаемый файл по-прежнему отказывает. Проверка на дереве exit 0; тесты 17/17 и 7/7; пропавшая объявленная зависимость по-прежнему красная."
role: BACKEND
scope: [scripts/check-documentation.mjs, scripts/test/check-documentation.test.mjs, tests/b20/registry-gate.test.mjs]
sessions:
  - sessionId: 16c0ef0a-ecb6-4a71-9094-bbcb5d767233
    label: BACKEND
    role: BACKEND
    status: sleeping
---

Довести правило до конца: строгий режим --registry-only должен, как и полная проверка, показывать старый незарегистрированный документ (PLAN.md, уже отслеживаемый) как AUDIT с кодом 0, а новый неотслеживаемый .md по-прежнему отказывать. Обновить/добавить тест на это различие; прогнать --registry-only на дереве (exit 0), тесты check-documentation и registry-gate, драйвер R-5 (зелёный).
