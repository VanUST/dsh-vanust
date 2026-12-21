---
id: TASK-585
kind: task
title: "Ревизия планов H01–H13 и состояния работ"
status: review
revision: 5
createdAt: 2026-12-21T13:28:25.133Z
updatedAt: 2026-12-21T13:30:57.664Z
acceptance:
  - text: "Ревизия по H01–H13 содержит честный статус каждого пункта с доказательствами, список реализованного/проверенного/оставшегося/устаревшего и чёткий план обновления документации."
    done: false
boardId: task-mxxb8vfe-scl96o
chore: true
choreReason: "Ревизия состояния планов перед обновлением документации и отправкой изменений по прямому запросу владельца."
nonScope: ["Не менять файлы, план, анализ, state; не перезапускать :3080; без секретов", "Не читать/менять docs/cases (занято TASK-531)"]
owner:
  kind: agent
  label: CONTEXT
  sessionId: e63de964-c4f0-4d5c-a31d-065e8b0e4b7d
preset: gatherer
role: CONTEXT
scope: [HARNESS-PLAN.md, state/views/, docs/analysis/harness-evolution.json, docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md, docs/INDEX.md, rules/DEPLOYMENT.md, plugins/]
sessions:
  - sessionId: e63de964-c4f0-4d5c-a31d-065e8b0e4b7d
    label: CONTEXT
    role: CONTEXT
    status: sleeping
    createdAt: 2026-12-16T14:42:19.639Z
---

Провести ревизию harness-evolution по плану H01–H13 и всем связанным планам/требованиям: сверить HARNESS-PLAN.md, state/views/plan.md, docs/analysis/harness-evolution.json (rev 117), taskboard (50 незакрытых, review 44), docs/INDEX.md, docs/ARCHITECTURE.md, docs/GUIDE.md, docs/TERMINOLOGY.md, rules/DEPLOYMENT.md, установленные версии пакетов и состояние git (без изменений). Вернуть таблицу по каждому пункту плана H01–H13: статус плана (approved/proposed), что реально реализовано, что проверено кейсами/адоптировано, что осталось, какие задачи ждут приёмки, какие документы устарели или не отражают H13/R-H51–R-H55/Qwen-архитектора, какие изменения не закоммичены. Отдельно: что уже проверено; что только в исходниках, но не установлено/не проверено; что заблокировано (H07 red, H13 независимые кейсы, H12, R-H51 установка, Qwen compaction 0.5). Только чтение, ничего не менять; file:line/команды как доказательства. Без общих слов.
