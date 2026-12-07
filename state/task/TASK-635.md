---
id: TASK-635
kind: task
title: "D-ARCH-CHECK Замер бюджета архитектуры и прогон проверок"
status: done
revision: 7
createdAt: 2026-12-02T20:59:20.251Z
updatedAt: 2026-12-03T18:35:39.770Z
boardId: task-mx6lznvp-hqpgp7
chore: true
choreReason: "Архитектор не имеет shell и дважды ошибся в размере файла; нужен замер командой и прогон проверок, которые держат бюджет."
nonScope: ["Файл не править", "Сервер не трогать"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["reports/d1/ARCH-CHECK.txt — три результата с числами и кодами", "wc -c docs/ARCHITECTURE.md → 21 122 байт при бюджете 23 040, запас 1 918, sha256 8f730964…", "node --test plugins/state-feed/test/*.test.mjs → 29/29 pass, включая «the shipped architecture page arrives whole», exit 0", "node scripts/check-documentation.mjs → 16 PASS, 0 FAIL, «documentation ok», exit 0"]
resultSummary: "Бюджет архитектуры проверен командой: 21 122 байта при лимите 23 040, страница доезжает до L1 целиком, проверка документации зелёная (16 PASS, 0 FAIL)."
role: DEVOPS
scope: [reports/d1/]
---

Проверить командами, что docs/ARCHITECTURE.md вернулся в бюджет и что держащие его проверки зелёные.

1. `wc -c docs/ARCHITECTURE.md` — назвать точное число; ожидается ≤ 23040.
2. `node --test plugins/state-feed/test/*.test.mjs` — назвать итог; ожидается 29/29, включая проверку, что страница доезжает до L1 целиком.
3. `node scripts/check-documentation.mjs` — код возврата и вывод.
4. Если бюджет всё ещё превышен — назвать превышение в байтах и какие разделы самые длинные (`awk`/`grep -c` по строкам), чтобы архитектор резал адресно.

Ответ: три результата с числами и кодами возврата. Верни сводку в задачу.
