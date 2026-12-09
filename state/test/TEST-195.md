---
id: TEST-195
kind: test
title: "Публичные поверхности принимаются, линт называет виновных"
status: verified
revision: 8
createdAt: 2026-12-03T20:26:00.376Z
updatedAt: 2026-12-09T11:22:26.779Z
authorRole: tester
caseId: publichnye-poverkhnosti-prinimayutsya-lint-nazyvaet-vinovnyk
command: "node docs/cases/drivers/t-live-w3.mjs"
evidenceRefs: [mx808u7j-rwt7v-1:red:fail, mx808wcg-bpkho-1:green:pass, mxg121kr-4xak3-1:green:fail, mxg1d1al-uogsv-1:green:pass, mxg1fttj-gg5vs-1:red:fail, mxg1gq0e-fnybb-1:green:pass]
frozenHash: 5371275ef68f956f46e2b1d1745ea2e2a98ffdee144918db340dd008a3795e7b
reqId: W-3
testPath: docs/cases/drivers/t-live-w3.mjs
---

W3 AC-2: публичная поверхность принимается — компонент §2, tool:<id>/имя инструмента из allow-листа, cmd:<команда> из GUIDE; линт называет виновные кейсы и не трогает публичные.
