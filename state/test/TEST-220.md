---
id: TEST-220
kind: test
title: "R-5 одним прогоном: матрица ровно по критериям, поздний отказ читаем, реестр ловит пропажу"
status: verified
revision: 8
createdAt: 2026-12-06T11:06:37.036Z
updatedAt: 2026-12-06T16:10:20.709Z
authorRole: tester
caseId: r-5-odnim-progonom-matritsa-rovno-po-kriteriyam-pozdniy-otka
command: "node docs/cases/drivers/t-accept-r5-one-source.mjs"
evidenceRefs: [mxbqlu0i-gz2py-1:green:pass, mxbqmc7r-1y9tb-1:red:fail, mxbqmhw7-3eqgl-1:green:pass, mxbt5zmt-t5biy-1:green:pass, mxbxm71b-hkyqz-1:green:pass, mxby71gc-l0rem-1:green:pass, mxc1fdvg-lm0p9-1:green:pass]
frozenHash: 4feafc217d0e32a59542582e426038fe6e95bf5e24db20031c2bca93658f8172
reqId: REQ-350
testPath: docs/cases/drivers/t-accept-r5-one-source.mjs
---

R-5: план, доказательства и документы остаются одним источником — покрытие матрицы считает ровно названные критерии и общий AC-1 не связывает чужое требование, поздний измеренный отказ читаем и отличим от контрольного и от сбоя до запуска, реестр документов зелёный и ловит пропавшую зависимость. Один прогон покрывает R5-AC-1, R5-AC-2, R5-AC-3.
