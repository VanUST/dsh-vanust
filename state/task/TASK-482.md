---
id: TASK-482
kind: task
title: "H03 — итоговое ревью архитектором после третьих исправлений"
status: done
revision: 7
createdAt: 2026-12-18T14:20:15.016Z
updatedAt: 2026-12-18T14:40:56.027Z
acceptance:
  - text: "Вынесен вердикт принято или отклонено по H03 с находками и file:line; названо непроверенное; файлы и требования не изменены."
    done: false
boardId: task-mxt2rzp3-6hjens
chore: true
choreReason: "Итоговое ревью архитектора H03 после исправлений третьего ревью; это оценка, а не реализация требования."
nonScope: ["Не менять файлы, запись анализа, требования R-H01–R-H24 и решения ARCH-H-1–7", "Не перезапускать :3080; не продолжать H04–H10"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
resultEvidence: ["Вердикт task-mxt2rzp3-6hjens (архитектор GPT-6.3 Astra): H03 отклонено, таблица находок", "Исправления BACKEND (task-mxqa10f6-3rod5q): analysis-document-intake.mjs, analysis-basis.mjs; тесты analysis 106/106; три кейса exit 0", "Повторные измерения TESTER (task-mxt2gcy6-kyzm9r): red exit 1, green exit 0, case_gate ok true"]
resultSummary: "Четвёртое ревью архитектора H03: отклонено с четырьмя находками (исключение verification_invalid при приёме документа, изменённое требование остаётся draft:false до записи, повтор выбирает черновики по id включая отказанные, pasted-источник отвергается безусловно). BACKEND исправил все четыре; TESTER усилил кейсы; после новых правок требуется итоговое ревью."
role: ARCHITECT
scope: ["docs/ARCHITECTURE.md — только чтение"]
---

Проверь H03 после исправления пяти находок третьего ревью: (1) при отказе записи кейса или пункта плана приём документа не подтверждает требования (остаются draft/refused) и не сохраняет operationId как завершённую операцию; повтор после восстановления подтверждает существующий черновик один раз; (2) consentValidate проверяет все живые пункты state/plan, пропущенная или изменённая ревизия — acceptance_plan_revision_mismatch, ошибка чтения — acceptance_plan_revision_unknown, снимок не подменяет живой план; (3) operationId сохраняется и при приёме документа; (4) pasted:-источник не читается как файл (authority_document_pasted), проверяется по sha256/разделу; (5) измерение сборки требуется всегда, включая отсутствие каталога state/: без измерения/дрейфа — build_measurement_unknown; принимается только канонический sha256 {profileHash, plugins}. Проверь код, docs/ARCHITECTURE.md (:44, :52, :62), docs/GUIDE.md (:411–419), кейсы docs/cases/h03-consent/{rights,versions,rules}.mjs (red exit 1 на копии без H03, green exit 0, case_gate ok true, blockers []) и тесты analysis 105/105. Верни вердикт по H03 (принято или отклонено) с находками и file:line, назови непроверенное; файлы, требования и запись анализа не меняй; :3080 не трогай.
