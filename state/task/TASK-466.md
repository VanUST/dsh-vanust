---
id: TASK-466
kind: task
title: "H03 — актуализировать описание прав, версий и согласия"
status: done
revision: 7
createdAt: 2026-12-16T15:33:45.349Z
updatedAt: 2026-12-18T13:25:28.389Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT, CT-PLAN описывают права/версии/согласие/приёмку H03; GUIDE и TERMINOLOGY не противоречат."
    done: false
  - text: "check-documentation --documents-only и check-glossary проходят; названы команды, вывод, коды возврата и что не проверено."
    done: false
boardId: task-mxqaitki-gouvy2
chore: true
choreReason: "Актуализация действующей документации архитектуры после H03; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H24 и решения ARCH-H-1–7", "Не перезапускать :3080; не выводить секреты"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:44, :46, :48, :52, :62; docs/GUIDE.md:166; docs/TERMINOLOGY.md:79–80 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok (101 owner words), exit 0", "node scripts/emit-language-rules.mjs --check → differs, exit 1 (99 против 101 слов)", "node docs/cases/h03-consent/rights.mjs и versions.mjs → exit 0"]
resultSummary: "docs/ARCHITECTURE.md CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT, CT-PLAN, docs/GUIDE.md и docs/TERMINOLOGY.md актуализированы под H03 (approvals/productAcceptances, права и согласие, версии, повтор operationId, неизменяемый итог владельца). check-documentation --documents-only и check-glossary прошли; emit-language-rules --check остаётся exit 1 после двух новых слов словаря. Документация отметила пробел реализации: сверка версий решений и ревизий пунктов в коде H03 не найдена."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Актуализируй docs/ARCHITECTURE.md по итогам H03: CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT и CT-PLAN (строки ~44–62) — отдельные approvals[] и productAcceptances[] в записи анализа, разделение авторства/согласования требований/выбора архитектуры/подтверждения результата/приёмки владельцем, сравнение версий (ревизия записи, хеш документа, версии требований/решений, ревизии пунктов, хеш сборки), отказ старому просмотру и агенту-самоподтверждению, безопасный повтор по operationId, неизменяемый итог владельца с версией/объёмом/прогонами/ограничениями/возвратом, что согласованное предложение не выдаётся за действующее описание. Проверь docs/GUIDE.md и docs/TERMINOLOGY.md на прямое противоречие; если термин нужен — добавь по правилам словаря. Требования R-H01–R-H24 не менять. Запусти node scripts/check-documentation.mjs --documents-only, node scripts/check-glossary.mjs, node scripts/emit-language-rules.mjs --check (если словарь менялся — перегенерируй только при необходимости? не меняй plugins/ вне области; сообщи). Верни команды, вывод, коды возврата и что не проверено. Не перезапускай :3080.
