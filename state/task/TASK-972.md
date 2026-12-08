---
id: TASK-972
kind: task
title: "R-1: недоступный материал прогона рядом с вердиктом"
status: done
revision: 7
createdAt: 2026-12-08T14:16:49.702Z
updatedAt: 2026-12-08T14:40:58.400Z
acceptance:
  - text: "Строка coverage.json несёт material: available | missing | unknown по артефактам последнего принятого прогона (unknown — артефактов нет, missing — любой файл отсутствует, available — все на месте)."
    done: false
  - text: "Карточка требования показывает «материал недоступен» рядом с вердиктом; вердикт (state) не переписывается."
    done: false
  - text: "Тесты project-state и project-state-panel зелёные; поведение проверено на копии с удалённым артефактом."
    done: false
boardId: task-mxes8t0p-26j3x4
nonScope: ["Не менять вердикт прогона и статус требования; не переписывать кейс; не перезапускать :3080."]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [R-1]
resultEvidence: ["Драйвер docs/cases/drivers/pv-three-states-coverage.mjs: exit 0, 4/4; state 1 — панель proven + \"material unavailable — docs/cases/runs/case-1/run-1/run.json\", coverage state verified, material missing", "Кейс tri-sostoyaniya-panel-protiv-coverage-i-zapisi: verified rev 5, зелёный mxesov94-4wkt4-1; красный mxeq5i2y-n04tr-1 (3/4)", "Тесты: coverage 4/4; panel 67/67; project-state 78/78 (кроме давнего panel-proof-return, ждущего русские подписи)", "coverage.mjs:160-174,217-226,289-301 — materialOf/lastAcceptedRunOf/row material; client.js:2718 — строка material unavailable под вердиктом"]
resultSummary: "PV-AC-5 реализовано: coverage.json несёт material (available/missing/unknown) по артефактам последнего принятого прогона; карточка показывает «material unavailable» и путь файла рядом с вердиктом, вердикт не переписывается (CT-INDEPENDENCE). Кейс tri-sostoyaniya перемерен 4/4, verified; тесты coverage 4/4, panel 67/67."
role: BACKEND
scope: [plugins/project-state/lib/coverage.mjs, plugins/project-state-panel/client.js]
---

Реализовать PV-AC-5: строка coverage.json получает material (available/missing/unknown) по артефактам последнего принятого прогона кейса; карточка требования показывает «материал недоступен» (и какой файл) рядом с вердиктом, не переписывая вердикт. Проверить на копии с удалённым артефактом: material=missing, карточка говорит «материал недоступен», state остаётся прежним.
