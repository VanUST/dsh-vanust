---
id: TEST-071
kind: test
title: "D-1: реестр живых документов и гейт записи — отказ эфемерному документу"
status: verified
revision: 6
createdAt: 2026-12-04T17:40:32.622Z
updatedAt: 2026-12-04T17:41:21.864Z
authorRole: tester
caseId: d-1-reestr-zhivykh-dokumentov-i-geyt-zapisi-otkaz-efemernomu
command: "node docs/cases/drivers/t-live-docs.mjs"
evidenceRefs: [mx99rsm8-6taac-1:red:fail, mx99rwer-k41so-1:green:fail, mx99snc6-0470a-1:red:fail, mx99sr2t-f1shx-1:green:pass]
frozenHash: 66e044b71d85d7f0e87100ba7a61fa5fe8ad374c306b1592d41d5143dc7332af
reqId: REQ-018
testPath: docs/cases/drivers/t-live-docs.mjs
---

D-1 (REQ-018): документ проекта либо зарегистрирован и живой, либо это проекция и журнал — реестр называет тип, владельца и срок жизни, а гейт не пускает незарегистрированную и эфемерную запись.
