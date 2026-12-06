---
id: TEST-222
kind: test
title: "Поверхность-каталог хешируется деревом: свежий прогон не объявляется устаревшим"
status: verified
revision: 14
createdAt: 2026-12-06T12:22:45.400Z
updatedAt: 2026-12-06T16:17:09.447Z
authorRole: tester
caseId: poverkhnost-katalog-kheshiruetsya-derevom-svezhiy-progon-ne
command: "node docs/cases/drivers/t-accept-surface-directory.mjs"
evidenceRefs: [mxbtattk-remjp-1:green:pass, mxbtaxhs-3zcf2-1:red:fail, mxbtb0hj-wtchu-1:green:pass, mxc1flik-ephqp-1:green:fail, mxc1k4zg-bbo7d-1:red:fail, mxc1kyl9-xufxp-1:red:fail, mxc1mnaw-498vs-1:red:fail, mxc1n6ru-nlquc-1:red:fail, mxc1nxzz-q4zkv-1:red:fail, mxc1o692-d39sa-1:green:pass]
frozenHash: e5fe2083648e3d1cba28639afad45539828a472b916581737d52dbc5ae247b07
reqId: REQ-347
testPath: docs/cases/drivers/t-accept-surface-directory.mjs
---

Доказательство требования принимается по измеренному прогону: поверхность кейса может быть каталогом, и она сверяется деревом (относительный путь + sha256 байтов, сортировка, без времени), поэтому свежий зелёный прогон после пересборки не может быть объявлен изменившимся. Критерии DRIFT-1 (установленная сборка 0.1.44 отклоняет свежий прогон как evidence_drift) и DRIFT-2 (исправленный исходник подтверждает требование и пишет runId).
