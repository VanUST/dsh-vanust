---
id: TASK-030
kind: task
title: "ARCH-BUDGET Вернуть архитектуру в бюджет 23040 байт"
status: done
revision: 8
createdAt: 2026-12-02T19:40:54.506Z
updatedAt: 2026-12-02T21:00:21.631Z
boardId: task-mx6j6sw4-j8coue
chore: true
choreReason: "После правки CT-DRIFT файл архитектуры вырос до 26435 байт при бюджете 23040, и проверка бюджета красная; резать должен владелец файла, а гейт долга пока не пускает новую задачу."
nonScope: ["Код плагинов не менять", "Контракты и инварианты не удалять, только сокращать формулировки"]
owner:
  kind: agent
  label: ARCHITECT
  sessionId: 4f3d78d0-22b8-4c88-8300-27109102132f
preset: architect
resultEvidence: ["docs/ARCHITECTURE.md — 21 122 байта (было 26 435), sha256 8f730964…", "reports/d1/ARCH-CHECK.txt — wc -c, 29/29 в plugins/state-feed/test, documentation ok", "Все пять контрактов и 21 строка инвариантов §4 сохранены; последний абзац файла не менялся"]
resultSummary: "Архитектура вернулась в бюджет: 21 122 байта при лимите 23 040. Сжата только форма — все пять контрактов (CT-RESTORE, CT-DEBT, CT-REQUIREMENT, CT-DRIFT по ARCH-DRIFT-2) и все строки инвариантов с командами проверки на месте; проверено командой: 29/29 в state-feed и documentation ok."
role: ARCHITECT
scope: [docs/ARCHITECTURE.md]
sessions:
  - sessionId: 4f3d78d0-22b8-4c88-8300-27109102132f
    label: ARCHITECT
    role: ARCHITECT
    status: sleeping
---

Вернуть docs/ARCHITECTURE.md в бюджет 23040 байт без потери решений.

Сейчас: 26435 байт, проверка бюджета красная в `plugins/state-feed/test/*` (28/29). Резать должен архитектор — файл его.

Что сделать: сжать прозу и повторы в контрактах §2, сохранить каждое решение (CT-RESTORE, CT-DEBT, CT-REQUIREMENT, CT-DRIFT с ARCH-DRIFT-2) и каждую строку инвариантов §4 с командой проверки; проверить `wc -c` ≤ 23040, `node --test plugins/state-feed/test/*.test.mjs` 29/29, `node scripts/check-documentation.mjs` зелёный.

Почему не сейчас: гейт долга (11 > 10) не пускает новую L1/L2 задачу; после доказательства FR-3 долг падает до 10 и задача стартует.
