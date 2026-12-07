---
id: TASK-871
kind: task
title: "Поверхность и красный для трёх кейсов панели"
status: done
revision: 8
createdAt: 2026-12-06T19:29:13.345Z
updatedAt: 2026-12-06T19:51:38.323Z
boardId: task-mxc8iwb7-ya9xev
nonScope: ["Продуктовый код и драйверы не менять, кроме правки surfaceFiles в кейсах", "Сервер 3080 не трогать", "Другие кейсы не менять"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-353, REQ-354, REQ-357]
resultEvidence: ["Три кейса verified с поверхностью plugins/project-state-panel/", "Красные wrong-product приняты: mxc8jww7-bkgrb-1, mxc8k338-r2ssg-1, mxc8kaql-b8fcn-1", "Зелёные: 13/13, 8/8, 9/9; case_gate без блокеров"]
resultSummary: "Три кейса панели получили поверхность компонента и принятый красный; все verified."
role: TESTER
scope: [docs/cases/]
---

Дать трём кейсам панели поверхность компонента и приёмочный красный, чтобы требования панели можно было подтвердить.

Сделай:
1. У трёх кейсов панели замени surfaceFiles на [\"plugins/project-state-panel/\"] (каталог компонента — это его публичная поверхность по CT-SURFACE). Правь через case_update с expectedRevision, прочитав кейс заново.
2. После замены кейсы станут stale — перезапиши зелёные прогоны через case_run на текущем дереве (драйверы те же).
3. Сними приёмочный красный на неверном продукте: копия дерева с client.js из HEAD (как в ручном прогоне pv-red-head), прогони те же драйверы и запиши красный через case_run mode red redSource wrong-product. Если раннер снова откажет (WRONG_PRODUCT_HEAD_NOT_PREVIOUS / EPERM), назови код и оставь ручное наблюдение с причиной.
4. Покажи case_gate по каждому кейсу (блокеры пусто или причина) и итоговые статусы.
5. Прогони три драйвера на текущем дереве ещё раз после правки кейсов и приведи коды возврата.
