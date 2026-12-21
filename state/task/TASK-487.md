---
id: TASK-487
kind: task
title: "H03 — убрать устаревший отказ pasted из описания архитектуры"
status: done
revision: 7
createdAt: 2026-12-18T14:43:48.015Z
updatedAt: 2026-12-19T08:40:44.975Z
acceptance:
  - text: "ARCHITECTURE.md и GUIDE.md не содержат authority_document_pasted, описывают проверку хеша и раздела pasted-документа, повтор изменённого требования и отказ отказанным разбором; check-documentation --documents-only и check-glossary проходят; команды/вывод/коды возврата названы."
    done: false
boardId: task-mxt3ma0f-mkwv5p
chore: true
choreReason: "Выравнивание описания архитектуры с исправлением H03; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H27 и решения ARCH-H-1–7; не перезапускать :3080"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:44; docs/GUIDE.md:411–421 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok, exit 0", "authority_document_pasted в ARCHITECTURE.md и GUIDE.md не встречается"]
resultSummary: "docs/ARCHITECTURE.md и docs/GUIDE.md выровнены: убран authority_document_pasted, описана проверка встроенного sha256 и раздела (authority_document_version/authority_document_section), повтор приёма сверяет document.sha256/section/path, подтверждает ранее изменённое требование один раз, снимает свои pendingImpacts и возвращает запись в ready; отказанные разбором не подтверждаются. check-documentation --documents-only и check-glossary проходят."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md]
---

Обнови docs/ARCHITECTURE.md:44 (и при необходимости GUIDE.md): убери устаревший отказ authority_document_pasted — вставленный документ проверяется по встроенному sha256 и разделу (authority_document_version/authority_document_section), не читается как файл; опиши, что повтор приёма сверяет document.sha256, section и путь pasted:<hash>#<sha256(section)>, подтверждает ранее изменённое требование-черновик после восстановления записи один раз, снимает собственные незакрытые изменения и возвращает запись в ready; отказанные разбором требования не подтверждаются. Проверь, что текст соответствует коду; запусти node scripts/check-documentation.mjs --documents-only и node scripts/check-glossary.mjs; верни команды/вывод/коды возврата и что не проверено. Не меняй код, требования и state/; :3080 не перезапускай.
