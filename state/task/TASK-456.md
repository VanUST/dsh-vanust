---
id: TASK-456
kind: task
title: "H02 — актуализировать описание плана в архитектуре"
status: done
revision: 7
createdAt: 2026-12-16T15:05:39.047Z
updatedAt: 2026-12-16T15:34:07.943Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-PLAN и S-9 описывают section/dependsOn, производный раздел, порядок отдельно, циклы/неизвестные ссылки, пустой план и перенос/возврат; GUIDE/TERMINOLOGY не противоречат."
    done: false
  - text: "node scripts/check-documentation.mjs проходит; названы команды, вывод, код возврата и что не проверено."
    done: false
boardId: task-mxq9inv8-hl7rcz
chore: true
choreReason: "Актуализация действующей документации архитектуры после H02; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H24 и решения ARCH-H-1–7", "Не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:62, :131; docs/GUIDE.md:164; docs/TERMINOLOGY.md:79 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/lint-case-surfaces.mjs → 60 case(s), 0 internal surface names, exit 0", "node scripts/check-glossary.mjs → glossary ok (99 owner words), exit 0", "node scripts/check-documentation.mjs → [FAIL] document_stale rules/DEPLOYMENT.md — dependency install.sh changed on 2026-12-16 after review 2026-12-15, exit 1", "node scripts/emit-language-rules.mjs --check → plugins/analysis/language-rules.json differs, exit 1"]
resultSummary: "docs/ARCHITECTURE.md CT-PLAN и S-9, docs/GUIDE.md и docs/TERMINOLOGY.md актуализированы под модель H02 (section, dependsOn, производный раздел, отдельный order, циклы, неизвестные ссылки, пустой план, повтор/возврат). node scripts/check-documentation.mjs --documents-only — exit 0; node scripts/lint-case-surfaces.mjs — exit 0; node scripts/check-glossary.mjs — exit 0. Общая check-documentation остаётся exit 1 из-за не связанной устаревшей записи rules/DEPLOYMENT.md; emit-language-rules --check — exit 1 из-за устаревшего сгенерированного файла."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Актуализируй действующее описание после H02: в docs/ARCHITECTURE.md CT-PLAN (строка ~62) добавь необязательные section и dependsOn (раздел — производное объединение пунктов инициативы, без отдельной записи/статуса/истории), порядок order отдельно от зависимостей, циклы и неизвестные ссылки, пустой план не подменяется инициативой, повтор/возврат при переносе; правило S-9 (~131) обнови под новые поля и проверки; проверь docs/GUIDE.md и docs/TERMINOLOGY.md на прямое противоречие или отсутствующий термин и поправь в том же духе. Требования R-H01–R-H24 не менять. Запусти node scripts/check-documentation.mjs и node scripts/lint-case-surfaces.mjs (если относится), верни команды, вывод, код возврата и назови, что не проверено. Не перезапускай :3080.
