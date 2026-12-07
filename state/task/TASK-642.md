---
id: TASK-642
kind: task
title: "D-VERIFY-GREEN Подтвердить зелёные проверки после правки даты"
status: done
revision: 8
createdAt: 2026-12-03T18:42:08.098Z
updatedAt: 2026-12-03T20:06:46.991Z
boardId: task-mx7wj1zi-ja9iyj
chore: true
choreReason: "Проверка `make verify` падала на document_stale; дата обновлена, нужно подтверждение командой, что всё зелено, и что пакет taskboard 0.1.111 собирается."
nonScope: ["Код не менять", "Сервер не трогать"]
owner:
  kind: agent
  label: DEVOPS
preset: devops
resultEvidence: ["make verify → exit 0, 73 [PASS], 0 [FAIL], 11/11 проверок", "node scripts/check-documentation.mjs → documentation ok, exit 0", "reports/d1/VERIFY-GREEN.txt и логи verify-green-2-*.log"]
resultSummary: "Подтверждено командой: после правки дат весь make verify зелёный — 73 PASS, 0 FAIL, прошли все 11 проверок (раньше прогон останавливался на document_stale и до восьми последних не доходил)."
role: DEVOPS
scope: [reports/d1/]
---

Подтвердить командой, что проверки зелёные после правки даты.

1. `node scripts/check-documentation.mjs` — код возврата и вывод.
2. `make verify` — код возврата и последние строки (ожидается 20/20 и зелёный документ).
3. Если что-то красное — назвать первый красный и его файл/правило.

Ответ: три результата с кодами. Верни сводку в задачу.
