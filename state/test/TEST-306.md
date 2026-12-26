---
id: TEST-306
kind: test
title: "H06: реальные роли, права, навыки UX/UI, R-H28 и стоимость инструкций"
status: verified
revision: 19
createdAt: 2026-12-19T09:34:27.725Z
updatedAt: 2026-12-23T11:33:50.406Z
authorRole: tester
caseId: h06-realnye-roli-prava-navyki-ux-ui-r-h28-i-stoimost-instruk
command: "node docs/cases/h06-roles/roles.mjs"
evidenceRefs: [mxu80kcf-tebsc-1:red:fail, mxu824ea-3h8oa-1:green:fail, mxu86hw6-mw9z6-1:red:fail, mxu87kno-qhwht-1:green:pass, mxyv4n3m-u9q3i-1:green:fail, mxyvfys4-bkozn-1:green:pass, mxyvj5ym-f8mt5-1:red:fail, mxyvkkgf-pmr9k-1:green:pass, mxyvob42-l4sck-1:red:fail, mxyvohoc-8lylq-1:green:pass, my01zuz3-g4lm7-1:red:fail, my01zxyf-3agfu-1:green:pass]
frozenHash: 228b8f4141ea3670d0b6060ed7e0a3947f9c30b3f8e88c561f9293676dce9adc
reqId: R-H15
testPath: docs/cases/h06-roles/roles.mjs
---

H06: реально загружаемые пресеты проходят проверки kit; полный Ponytail не дублируется; UX/UI называет UI-навыки по запросу и не выдаёт макет за измерение; gatherer только читает, docs пишет, право записи есть не у всех; сокращение сохраняет границы безопасности и обязательные проверки (R-H15 AC-1/AC-2, R-H16 AC-1/AC-2). R-H28 в текущем профиле не проверяется: пресет reviewer и правило ревьюера удалены, а публичных механизмов рискованного брифа и автопроверки второй копии правил нет — это пробел.
