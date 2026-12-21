---
id: TASK-485
kind: task
title: "H03 — итоговое ревью архитектором после четвёртых исправлений"
status: done
revision: 7
createdAt: 2026-12-18T14:40:33.933Z
updatedAt: 2026-12-18T14:51:56.086Z
acceptance:
  - text: "Вынесен вердикт принято или отклонено по H03 с находками и file:line; названо непроверенное; файлы и требования не изменены."
    done: false
boardId: task-mxt3i44r-x8e2e1
chore: true
choreReason: "Итоговое ревью архитектора H03 после исправлений; это оценка, а не реализация требования."
nonScope: ["Не менять файлы, запись анализа, требования R-H01–R-H27 и решения ARCH-H-1–7", "Не перезапускать :3080; не продолжать H04–H10"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["Вердикт task-mxt3i44r-x8e2e1 (архитектор GPT-6.3 Astra): H03 отклонено, находки с file:line", "BACKEND исправил analysis-document-intake.mjs: повтор подтверждает изменённый черновик, сверяет section, снимает pendingImpacts; тесты 108/108", "TESTER: расширен rules.mjs, red exit 1 и green exit 0, case_gate ok true"]
resultSummary: "Пятое ревью архитектора H03 отклонено: повтор приёма не подтверждал ранее изменённое требование после отказа записи кейса (analysis-service-write.mjs:314–357; analysis-document-intake.mjs:303–305, 407–414) и не сверял раздел (:397–405); в ARCHITECTURE.md:44 оставался устаревший authority_document_pasted. Все три исправлены, кейсы расширены и переизмерены."
role: ARCHITECT
scope: ["docs/ARCHITECTURE.md — только чтение"]
---

Проверь H03 после исправления четырёх находок четвёртого ревью и дефекта owner_confirm_required: (1) любой отказ записи пункта или кейса, включая verification_invalid, блокирует подтверждение требований и завершение операции; (2) изменённые ранее подтверждённые требования остаются черновиками до успешного завершения приёма; (3) повтор подтверждает только прошедшие проверку требования того же документа (по хешу/разделу), отказанные не подтверждает; (4) pasted-документ проверяется по встроенному sha256 и разделу (authority_document_version/authority_document_section), не читается как файл и не отвергается безусловно; (5) новый черновик требования с draft: true и source.kind proposal принимается в готовой записи анализа без owner_confirm_required, подмена owner-текста по-прежнему отвергается. Проверь код, docs/ARCHITECTURE.md (:44, :52, :62), docs/GUIDE.md (:411–419), кейсы docs/cases/h03-consent/{rights,versions,rules}.mjs (green exit 0, case_gate ok true) и тесты analysis 107/107. Верни вердикт по H03 (принято или отклонено) с находками и file:line, назови непроверенное; файлы, требования и запись анализа не меняй; :3080 не трогай.
