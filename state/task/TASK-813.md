---
id: TASK-813
kind: task
title: "ARCH-HARNESS-1: основание требования и точка независимого подтверждения"
status: done
revision: 5
createdAt: 2026-12-06T10:19:29.586Z
updatedAt: 2026-12-06T11:06:19.621Z
acceptance:
  - text: "analysis_read harness-review показывает decisions[] с ARCH-HARNESS-1, alternatives непусты, requirementIds названы"
    done: false
  - text: "docs/ARCHITECTURE.md содержит CT-AUTHORITY, CT-INDEPENDENCE и инварианты с проверкой (файл-тест или команда)"
    done: false
  - text: "Решение называет точку реализации для каждого из трёх вопросов: форма основания, кто отдаёт вердикт независимости, семантика refusal vs not-proven"
    done: false
  - text: "Решение называет, что происходит со старыми записями и с уже подтверждёнными требованиями"
    done: false
  - text: "analysis_check harness-review остаётся ok по готовности; git status показывает изменения только в docs/"
    done: false
boardId: task-mxbovmr6-6hqkfx
nonScope: ["Не менять код плагинов и тестов: это делает BACKEND по вашему решению", "Не запускать продукт, не перезапускать сервер, не устанавливать пакеты", "Не переписывать HARNESS-REVIEW.md и PLAN.md", "Не трогать docs/INDEX.md и docs/GUIDE.md: ими занят DOCS"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
reqIds: [REQ-346, REQ-347, REQ-348]
resultEvidence: ["docs/analysis/harness-review.json: decisions[] содержит ARCH-HARNESS-1 с decision, rationale, четырьмя alternatives и requirementIds [R-1,R-2,R-3]; rev 5, readiness ok", "docs/ARCHITECTURE.md: CT-AUTHORITY, CT-INDEPENDENCE и CT-BRIEF записаны с проверками и инвариантами INV-AUTH-1, INV-EVID-1 (строки 44–56, 107–109)", "Решение называет точку реализации каждого вопроса и семантику «не подтверждено» против отказа в закрытии; прежние записи и история не пересматриваются"]
resultSummary: "Записано архитектурное решение ARCH-HARNESS-1: проверяемое основание требования в requirements[].source (message/document/proposal), подтверждение по вердикту библиотеки кейсов о точном прогоне и исполнителе из таскборда, прямой переход в proven только через proofRuns с той же проверкой. Альтернативы названы, контракты и инварианты внесены в карту."
role: ARCHITECT
scope: [docs/ARCHITECTURE.md, docs/analysis/harness-review.json]
---

Принять и записать одно архитектурное решение ARCH-HARNESS-1 по двум контрактам из HARNESS-REVIEW.md §1–§2 и §3, чтобы исполнитель реализовал его, а не изобретал форму: (1) основание требования (источник, документ с версией и разделом, одобрение предложения агента) и (2) точка, где требование становится подтверждённым — проверка независимости прогона от исполнителя продукта. Решение должно опираться на уже существующие механизмы кита, не вводить второе хранилище согласований и не повышать уровень проверки каждой мелкой задачи. Записать решение в docs/analysis/harness-review.json (decisions[]) и отразить принятые контракты и инварианты в docs/ARCHITECTURE.md.
