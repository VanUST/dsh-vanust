---
id: TASK-480
kind: task
title: "H03 — убрать исключение отсутствия каталога состояния из описания"
status: done
revision: 7
createdAt: 2026-12-18T14:11:21.235Z
updatedAt: 2026-12-18T14:44:31.967Z
acceptance:
  - text: "ARCHITECTURE.md и GUIDE.md не допускают приёмку без измерения при отсутствии каталога состояния, описывают проверку всех затронутых пунктов по живому state/plan с отказом при ошибке чтения/пропуске, operationId при приёме документа и pasted-источник; check-documentation --documents-only и check-glossary проходят; команды/вывод/коды возврата названы."
    done: false
boardId: task-mxt2gkje-501yc7
chore: true
choreReason: "Выравнивание описания архитектуры с исправлениями H03 после третьего ревью; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H24 и решения ARCH-H-1–7; не перезапускать :3080"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:44, :52, :62; docs/GUIDE.md:411–419 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok (101 owner words), exit 0", "node docs/cases/h03-consent/rules.mjs → exit 0"]
resultSummary: "docs/ARCHITECTURE.md и docs/GUIDE.md выровнены с третьим исправлением H03: измерение сборки требуется всегда (без исключения для отсутствующего каталога состояния), отказ build_measurement_unknown; проверка всех живых пунктов state/plan с отказом при пропуске/ошибке чтения; pasted-источник не читается как файл; operationId сохраняется и при приёме документа. check-documentation --documents-only и check-glossary проходят."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Обнови docs/ARCHITECTURE.md:52 и docs/GUIDE.md:411–417: убрать исключение для отсутствующего каталога state/ — измерение сборки требуется всегда, без измерения/дрейфа приёмка отказывает build_measurement_unknown; в CT-PLAN (:62) описать проверку всех затронутых пунктов плана по живому state/plan без замены снимком при ошибке чтения (пропущенная ревизия или ошибка чтения — отказ), operationId сохраняется и при приёме документа, pasted-источник не читается как файл. Проверь, что текст не опережает код; запусти node scripts/check-documentation.mjs --documents-only и node scripts/check-glossary.mjs; верни команды/вывод/коды возврата и что не проверено. Не меняй код, требования и state/; :3080 не перезапускай.
