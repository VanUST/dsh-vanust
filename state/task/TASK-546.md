---
id: TASK-546
kind: task
title: "Привязать кейсы приёмки к своим требованиям"
status: done
revision: 6
createdAt: 2026-11-29T12:55:07.540Z
updatedAt: 2026-11-29T12:56:28.735Z
boardId: task-mx1udecf-vcnbj5
chore: true
choreReason: "Запись анализа не может отметить R1 доказанным: у трёх кейсов приёмки в поле reqId один и тот же REQ-313, поэтому REQ-312 не имеет теста с красным-зелёным."
nonScope: ["Не менять продукт.", "Не перезаписывать заново те же прогоны, если привязка меняется без них."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-312, REQ-313, REQ-314]
resultEvidence: ["the-plan-tab-opens-… → REQ-312 (rev 5, verified), red mx1ty264-tyvxm-1 exit 1 → green mx1u0qrp-mlhcf-1 exit 0.", "a-plan-tab-reaches-… → REQ-313 (rev 4, verified), red mx1tyxmb-idi7a-1 exit 1 → green mx1u18ca-ljr9w-1 exit 0.", "search-covers-… → REQ-314 (rev 5, verified), red mx1tzt5l-3zr7q-1 exit 1 → green mx1u1pwb-p7dfj-1 exit 0.", "Каждое из трёх требований теперь имеет verified-кейс с парой красный/зелёный; прогоны не переделывались, метки R1/R3 исправлены с REQ-313."]
resultSummary: "Три кейса приёмки привязаны к своим требованиям (REQ-312, REQ-313, REQ-314), прогоны сохранены; у каждого требования есть пара красный-зелёный."
role: TESTER
scope: [docs/cases/]
---

Исправь привязку трёх кейсов приёмки к требованиям. Сейчас все три несут reqId REQ-313, из-за чего REQ-312 и REQ-314 остались без теста, и запись анализа не может отметить R1 и R3 доказанными. Перевяжи: кейс про живой режим (R1) → REQ-312, кейс про глубину переходов (R2) → REQ-313, кейс про поиск (R3) → REQ-314. Прогоны красный и зелёный оставь те же — они действительны. Верни: новый reqId каждого кейса, статусы, номера прогонов красного и зелёного с кодами, и подтверждение, что теперь у каждого из трёх требований есть тест с парой.
