---
id: TEST-072
kind: test
title: "H06: реальные роли, права, навыки UX/UI, R-H28 и стоимость инструкций"
status: verified
revision: 6
createdAt: 2026-12-19T09:34:27.725Z
updatedAt: 2026-12-19T09:40:49.288Z
authorRole: tester
caseId: h06-realnye-roli-prava-navyki-ux-ui-r-h28-i-stoimost-instruk
command: "node docs/cases/h06-roles/roles.mjs"
evidenceRefs: [mxu80kcf-tebsc-1:red:fail, mxu824ea-3h8oa-1:green:fail, mxu86hw6-mw9z6-1:red:fail, mxu87kno-qhwht-1:green:pass]
frozenHash: e3c6a4a816e5ef220c254b3e5114c12afe4a3fb238d78d907dacab906f1ccf81
reqId: R-H15
testPath: docs/cases/h06-roles/roles.mjs
---

H06 AC-1: реально загружаемые пресеты проходят проверки kit (check-preset-configs, check-role-table, audit-preset-composition, check-prompt-budget); полный текст Ponytail не дублируется в профиле; UX/UI называет доступные UI-навыки по запросу; CONTEXT только чтение, DOCS пишет и право записи есть не у всех; инструкции ревьюера несут R-H28; стоимость инструкций после правки — max prefix 4410 B и файл 150729 B (R-H15, R-H16, R-H28).
