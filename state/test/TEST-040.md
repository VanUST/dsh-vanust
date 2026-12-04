---
id: TEST-040
kind: test
title: "Набор инструментов роли выводится из работы, профиль без инструмента валит линт"
status: verified
revision: 4
createdAt: 2026-12-03T19:51:12.227Z
updatedAt: 2026-12-03T19:51:52.489Z
authorRole: tester
caseId: nabor-instrumentov-roli-vyvoditsya-iz-raboty-profil-bez-inst
command: "node docs/cases/drivers/t-live-e1.mjs"
evidenceRefs: [mx7z0p6o-m0e73-1:red:fail, mx7z0r3k-2anwb-1:green:pass]
frozenHash: 9487f0fcd5e599a4ac6ff56ee3abaf1b33ed1f99c6f86d00b2f0e6e8f73fa975
reqId: REQ-011
testPath: docs/cases/drivers/t-live-e1.mjs
---

E1 AC-1: набор инструментов роли выводится из её работы, и профиль, не выдающий требуемый инструмент, валит make verify (class C, role_tool_missing).
