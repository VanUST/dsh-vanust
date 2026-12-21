---
id: TASK-472
kind: task
title: "H03 — уточнить описание версий, сборки и допуска в архитектуре"
status: done
revision: 10
createdAt: 2026-12-18T13:25:07.694Z
updatedAt: 2026-12-18T13:51:52.885Z
acceptance:
  - text: "docs/ARCHITECTURE.md CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT, CT-PLAN описывают version требования, buildHash и ограничение, decisionVersions/planRevisions, условие допуска, expectedRev/documentHash/operationId; GUIDE и TERMINOLOGY не противоречат."
    done: false
  - text: "check-documentation --documents-only и check-glossary проходят; названы команды, вывод, коды возврата и что не проверено."
    done: false
boardId: task-mxt0t49u-9ndsim
chore: true
choreReason: "Актуализация действующей документации после исправлений H03; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H24 и решения ARCH-H-1–7; не перезапускать :3080"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:44, :46, :48, :52, :62; docs/GUIDE.md:398, :405–410 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok (101 owner words), exit 0", "node --test plugins/analysis/test/document-intake.test.mjs → 3 pass, exit 0; три кейса H03 exit 0"]
resultSummary: "docs/ARCHITECTURE.md (CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT, CT-PLAN) и docs/GUIDE.md актуализированы под H03: version требования, buildHash и ограничение, decisionVersions/planRevisions, условие допуска по approvals, expectedRev/documentHash/operationId, источник документа как document и порядок записи с согласием последним. check-documentation --documents-only и check-glossary прошли; emit-language-rules --check остаётся exit 1 (99 против 101 слов)."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Актуализируй docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md по итогам исправлений H03: requirements[].version (с 1, растёт при изменении kind/text/capability/критериев; статус/прогоны/соседние требования не меняют; старые записи читаются с 1; scope[].version сверяется перед приёмкой); buildHash = sha256 канонического {profileHash, plugins} из drift.running с устойчивой сортировкой, требование in-sync и отказ unknown/behind/несовпадение, честное ограничение (профиль и плагины, без node_modules/pnpm/git HEAD; расширение измерения к финальной приёмке H10); decisionVersions [{decisionId,hash}] и planRevisions [{planId,revision}] с отказом при расхождении; условие допуска зависимой работы: approvals[] с kind 'architecture', decision 'approved', by 'owner' и совпадением decisionId/хеша в decisionVersions, productAcceptances не проверять; обязательный expectedRev, сверка documentHash при приёме, operationId и безопасный повтор, настоящий источник документа не подменяется цитатой владельца. Обнови CT-AUTHORITY, CT-INDEPENDENCE, CT-DECISION, CT-DRIFT, CT-PLAN и при необходимости GUIDE/TERMINOLOGY. Требования не меняй. Запусти node scripts/check-documentation.mjs --documents-only, node scripts/check-glossary.mjs, node scripts/emit-language-rules.mjs --check; верни команды, вывод, коды возврата, что не проверено. Не перезапускай :3080.
