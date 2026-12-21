---
id: TASK-477
kind: task
title: "H03 — выровнять описание архитектуры с последними правками"
status: done
revision: 7
createdAt: 2026-12-18T13:51:13.889Z
updatedAt: 2026-12-18T14:12:06.975Z
acceptance:
  - text: "ARCHITECTURE.md и GUIDE.md не содержат оговорки о необязательном хеше согласия и описывают отказ без измерения, канонический хеш, живой state/plan, обязательный documentHash, сохранение старых приёмок; check-documentation --documents-only и check-glossary проходят; команды/вывод/коды возврата названы."
    done: false
boardId: task-mxt1qovw-mo0pn0
chore: true
choreReason: "Выравнивание действующего описания архитектуры с реализацией H03 после повторного ревью; не реализация требования."
nonScope: ["Не менять код, плагины, scripts/, state/, docs/cases/, docs/analysis/harness-evolution.json, HARNESS-PLAN.md", "Не менять требования R-H01–R-H24 и решения ARCH-H-1–7; не перезапускать :3080"]
owner:
  kind: agent
  label: DOCS
preset: docs
resultEvidence: ["docs/ARCHITECTURE.md:44, :48, :52, :62; docs/GUIDE.md:411–417 обновлены", "node scripts/check-documentation.mjs --documents-only → documentation ok, exit 0", "node scripts/check-glossary.mjs → glossary ok (101 owner words), exit 0", "node docs/cases/h03-consent/rules.mjs → exit 0"]
resultSummary: "docs/ARCHITECTURE.md и docs/GUIDE.md выровнены с последними правками H03: согласие архитектуры требует decisionId и хеш действующего решения; приём документа требует documentHash (document_hash_required/document_changed), источник document с pasted:<documentHash>; при отсутствии измерения сборки отказ build_measurement_unknown, только канонический sha256; ревизии пунктов сверяются с живым state/plan; старые приёмки не пересверяются; согласие последним. check-documentation --documents-only и check-glossary проходят."
role: DOCS
scope: [docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md]
---

Обнови docs/ARCHITECTURE.md и при необходимости docs/GUIDE.md по последним правкам H03: в CT-DECISION убрать оговорку «хеш согласия, если назван» — согласие архитектуры без совпадения decisionId и хеша действующего решения не допускает зависимую работу; в CT-DRIFT/CT-PLAN описать: при наличии state/ без измерения или drift приёмка отказывает build_measurement_unknown, принимается только канонический sha256 {profileHash, plugins} (с ограничением), ревизии затронутых пунктов сверяются с живым state/plan (не с сохранённым снимком), старые приёмки не пересверяются при росте версии, documentHash обязателен при приёме документа (document_hash_required/document_changed), source.kind document с реальным путём/хешем, согласие пишется последним; проверь, что описание не опережает код. Запусти node scripts/check-documentation.mjs --documents-only и node scripts/check-glossary.mjs; верни команды/вывод/коды возврата и что не проверено. Не меняй код, требования и state/; :3080 не перезапускай.
