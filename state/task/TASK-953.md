---
id: TASK-953
kind: task
title: "Сверить документы с проекцией и убрать двойное правило устаревания"
status: done
revision: 7
createdAt: 2026-12-08T12:27:45.162Z
updatedAt: 2026-12-08T12:35:59.982Z
boardId: task-mxeocuxg-dyzdtl
nonScope: ["Не менять код проверки и ядра (scripts/check-documentation.mjs, plugins/project-state/lib/docs-registry.mjs) — только назвать правку; не трогать продукт, записи анализа и state/."]
owner:
  kind: agent
  label: DOCS
  sessionId: 5ab264e8-bb0e-4620-a101-a14dc7441a28
preset: docs
reqIds: [R-5]
resultEvidence: ["node scripts/check-documentation.mjs: до — exit 1, 6 находок; после — exit 1, 2 находки (undeclared_document OWNER-BRIEF, document_stale PLAN.md)", "docs/INDEX.md:21 — строка OWNER-BRIEF (доменный, владелец-человек, проверка 2026-12-08, срок 2027-03-05)", "docs/GUIDE.md:14, :233, :588 и docs/ARCHITECTURE.md:61 — смысл сверен с scripts/kit-update.mjs и scripts/dsh-wrapper.sh, даты 2026-12-08 после сверки", "plugins/project-state/README.md:134, :151 — описание проекта реестра и строка docs.json приведены к записи ядра (core.mjs:1255 → views.mjs:1233 → docs-registry.mjs:111)", "Два правила: docs-registry.mjs:88-107 (владелец) против scripts/check-documentation.mjs:167-185 (дубль) + DOCUMENT_ALLOWLIST:84, отказ 145-150; правка названа, не применена", "node scripts/check-glossary.mjs exit 0; lychee по четырём документам 16/16 OK; check-portability — tarball:matches-source красный по project-state/README.md (нужна переупаковка)"]
resultSummary: "Документы сверены с кодом и приведены в соответствие: OWNER-BRIEF зарегистрирован, описание проекции docs.json приведено к записи ядра, GUIDE и ARCHITECTURE сверены по смыслу с kit-update и dsh-wrapper и датированы после сверки. Оба правила устаревания воспроизведены: владелец — реестр (docs-registry.mjs:88-107), дубль — scripts/check-documentation.mjs:167-185 плюс жёсткий список трёх документов (:84, :145-150); правка названа, не применена. Проверка: было 6 находок, стало 2 — undeclared OWNER-BRIEF (снимается кодом) и PLAN.md (настоящая изменённая зависимость). Плагин project-state требует переупаковки."
role: DOCS
scope: [docs/INDEX.md, docs/GUIDE.md, docs/ARCHITECTURE.md, plugins/project-state/README.md]
sessions:
  - sessionId: 5ab264e8-bb0e-4620-a101-a14dc7441a28
    label: DOCS
    role: DOCS
    status: sleeping
---

По R-5: зарегистрировать docs/OWNER-BRIEF.md в docs/INDEX.md; сверить описание проекции в plugins/project-state/README.md с записью ядром (plugins/project-state/lib/core.mjs) и исправить смысл; сверить docs/GUIDE.md и docs/ARCHITECTURE.md с scripts/kit-update.mjs и scripts/dsh-wrapper.sh, поправить смысл и дату после сверки; воспроизвести два разных правила устаревания (проекция state/views/docs.json против node scripts/check-documentation.mjs), назвать точное место кодом и предложить, какое из двух — владелец; повторить проверку и привести вывод до/после. Код не менять.
