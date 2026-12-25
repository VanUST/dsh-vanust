---
id: TASK-670
kind: task
title: "DOCS — освежить зависимые документы после правки GUIDE/TERMINOLOGY"
status: done
revision: 7
createdAt: 2026-12-22T15:26:27.317Z
updatedAt: 2026-12-23T10:24:19.413Z
acceptance:
  - text: "Названы проверенные документы, изменения в docs/INDEX.md и результат check-documentation."
    done: false
boardId: task-mxyuwiov-md2d09
chore: true
choreReason: "Обновление дат проверки и сверка зависимых документов после правки H11-документации; продукт не меняется."
nonScope: ["Не менять продукт, state, план и :3080; не выводить секреты"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["node scripts/check-documentation.mjs -> exit 0, documentation ok", "lychee --offline README.md AGENTS.md docs/OWNER-BRIEF.md docs/archive/PLAN.md docs/INDEX.md -> exit 0, 12 OK", "docs/INDEX.md: четыре строки обновлены; README.md: битые ссылки заменены"]
resultSummary: "Проверены README.md, AGENTS.md, docs/OWNER-BRIEF.md, docs/archive/PLAN.md; в docs/INDEX.md дата проверки 2026-12-22, срок 2027-03-22. В README исправлены устаревшие ссылки на разделы и битый путь; check-documentation exit 0 (documentation ok), lychee 12/12 OK."
role: DOCS
scope: [docs/INDEX.md, README.md, AGENTS.md, docs/OWNER-BRIEF.md, docs/archive/PLAN.md]
---

После обновления docs/GUIDE.md и docs/TERMINOLOGY.md (H11/T5) реестр docs/INDEX.md показывает stale у README.md, AGENTS.md, docs/OWNER-BRIEF.md, docs/archive/PLAN.md: их дата проверки 2026-12-16 старше изменения зависимых документов. Проверить каждый из четырёх документов на актуальность (не переписывая содержание без необходимости), обновить в docs/INDEX.md Дата проверки и Срок для проверенных, при необходимости поправить устаревшие факты. Прогнать node scripts/check-documentation.mjs и вернуть результат; не менять продукт, state, план и :3080. Acceptance: документы проверены, реестр не показывает их stale (кроме честно названных), команды/вывод/коды названы.
