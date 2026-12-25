---
id: TASK-714
kind: task
title: "B4 — BACKEND: согласование API задач и кейсов"
status: done
revision: 9
createdAt: 2026-12-23T14:02:24.146Z
updatedAt: 2026-12-23T14:12:42.587Z
acceptance:
  - text: "Названы diff, проверки схем/форм/attach/case_verify/case_run и массовой перепроверки, команды/вывод/коды и что не проверено."
    done: false
boardId: task-my07c9oq-ii862v
nonScope: ["Не менять DSH, :3080, установленный профиль, state и analysis без необходимости; не выводить секреты", "Не реализовывать B2/B3"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqId: R-BUG-5
reqIds: [R-BUG-5]
resultEvidence: ["B4 case green my07n9r4-1qxtz-1; proof R-BUG-5 rev 14", "tests 152/139/110 pass", "case_gate ok"]
resultSummary: "B4 реализован; R-BUG-5 доказан."
role: BACKEND
scope: [plugins/taskboard/, plugins/orchestrator/, plugins/test-cases/]
---

Реализовать батч B4 из harness-bugfix-design (ARCH-BUG-5, R-BUG-5): (1) task_batch create принимает те же поля, что task_create (changeClass, verification, human) — устранить additionalProperties:false расхождение; (2) acceptance одной формы: task_create возвращает строки, delegate_task принимает строки (не объекты); (3) delegate_task с taskId не требует title; (4) case_verify с redFirst не перезаписывает уже измеренный wrong-product red ручным наблюдением; (5) case_run работает из подкаталога через рабочий каталог (WRONG_PRODUCT_TREE_INVALID не должен зависеть от cwd); (6) массовая перепроверка/перепривязка общего драйвера при TEST_CHANGED — минимальная операция, без переписывания всех кейсов вручную (если это требует нового инструмента/контракта, спроектировать минимально; не ломать существующие кейсы). Использовать один контракт в одном владельце; сохранить обратную совместимость, где возможно. Не реализовывать B2/B3; не менять DSH, :3080, установленный профиль, state/analysis без необходимости; не выводить секреты. Вернуть diff, команды/вывод/коды проверок (включая наблюдение на реальных сервисах/копии), что не проверено.
