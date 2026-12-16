---
id: TEST-047
kind: test
title: "Общий блок документации в промптах профиля генерируется из одного источника"
status: verified
revision: 4
createdAt: 2026-12-16T10:49:53.126Z
updatedAt: 2026-12-16T10:58:01.646Z
authorRole: tester
caseId: obshchiy-blok-dokumentatsii-v-promptakh-profilya-generiruets
command: "node scripts/emit-shared-doc-block.mjs --check"
evidenceRefs: [mxq0earn-9c88c-1:red:fail, mxq0evf0-g95x3-1:green:pass]
frozenHash: bbbe91178a32d67c844d4fa37a88e938a2d50386f46b18138b0e68ebbf359af7
reqId: R-DOCSRC
testPath: scripts/emit-shared-doc-block.mjs
---

У общих правил документации в промптах пресетов один источник: копии в профиле генерируются из него, и проверка ловит их расхождение. Критерии R-DOCSRC AC-1 и AC-2.
