---
id: TASK-138
kind: task
title: "Закрытие TASK-085 и TASK-136 на составе 0.1.125"
status: done
revision: 5
createdAt: 2026-12-04T18:18:25.914Z
updatedAt: 2026-12-04T18:19:06.617Z
acceptance:
  - text: "TASK-085 закрыт своим измеренным кейсом на новом составе; resultRuns несут caseId и lastVerified runId кейса EX-4 с тремя критериями."
    done: false
  - text: "TASK-136 закрыт с доказательством правки гейта: тест 11/12 → 12/12, архивы 0.1.125/0.1.59, make verify 22/22."
    done: false
  - text: "Оба закрытия приняты; если отказ — точный код и сообщение, без форсирования."
    done: false
boardId: task-mx9b4dku-b9h4mu
nonScope: ["Не править код и кейсы", "Не перезапускать сервер", "Не трогать другие строки"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["TASK-136 task-mx9ax1u5-o1e79b закрыт: status done, revision 6 — тест кейс-автора 11/12 → 12/12, реальный гейт EX-4 без флага CASE_UNLINKED, с флагом ok:true и покрытие AC-1…AC-3, make verify 22/22", "TASK-085 отказал не гейтом приёмки, а владением чатом: строка из session-c05b636b, текущая сессия — ребёнок session-250fa333; other_chat, затем workspace_scope_child", "Кейс EX-4 rev 9 verified, lastVerified mx9b03mi-cl14y-1, exit 0, AC-1…AC-3; plugins/state-feed/index.mjs = HEAD (git status и git diff пусты)"]
resultSummary: "TASK-136 закрыт на составе 0.1.125: флаг caseAuthorOnly действует, гейт на EX-4 без флага даёт CASE_UNLINKED, с флагом — ok и покрытие трёх критериев; тест 11/12 → 12/12. TASK-085 уперлась не в приёмку, а в владение чатом: строка создана в другом чате, ребёнок писать туда не может."
role: BACKEND
---

Закрыть две последние строки на перезапущенном составе.

1. `case_get` кейса EX-4 → возьми `lastVerified.runId` и `coveredCriterionIds`.
2. `task_close` TASK-085 (`task-mx8r2k7r-uicu28`) с `resultRuns [{caseId, runId, coveredCriterionIds}]`; если гейт попросит подпись — `shellResolution {reason:"plugins/state-feed/index.mjs байт-в-байт равен HEAD; нарушения нет", by:"backend"}`.
3. `task_close` TASK-136 (`task-mx9ax1u5-o1e79b`) с evidence: тест кейс-автора красный 11/12 на старом коде и зелёный 12/12; реальный гейт на EX-4 без флага `CASE_UNLINKED`, с флагом `ok:true` и покрытие трёх критериев; версии и sha архивов; `make verify` 22/22.
4. Если отказ — верни `code` и `message` как есть.

Верни: статусы обеих строк, переданные runId, коды ответов, что не проверено.
