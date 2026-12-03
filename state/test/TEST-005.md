---
id: TEST-005
kind: test
title: "Строка после 512 КиБ попадает в экспорт доски и видна гейту кейсов"
status: verified
revision: 4
createdAt: 2026-12-02T16:53:10.659Z
updatedAt: 2026-12-02T19:17:27.948Z
authorRole: tester
caseId: stroka-posle-512-kib-popadaet-v-eksport-doski-i-vidna-geytu
command: "node --test tests/b4/ac1-export-after-size.test.mjs"
evidenceRefs: [mx6d7m7n-fubor-1:red:fail, mx6ec82x-hl5qx-1:green:pass, mx6icnd4-56j84-1:green:pass]
frozenHash: 23ca420a4b03e96519f03509cb267ac299591d80b43d5197659e6beb6c0c6773
reqId: REQ-004
testPath: tests/b4/ac1-export-after-size.test.mjs
---

Экспорт `.dsh/taskboard.json` содержит каждую подтверждённую строку независимо от размера: после записи он пересобирается, а не пропускается по порогу 512 КиБ, и гейт кейсов видит полную доску.
