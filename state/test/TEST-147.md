---
id: TEST-147
kind: test
title: "Оба воспроизведения C1 не воспроизводятся на исправленном дереве"
status: verified
revision: 4
createdAt: 2026-12-02T16:53:27.927Z
updatedAt: 2026-12-02T19:17:42.065Z
authorRole: tester
caseId: oba-vosproizvedeniya-c1-ne-vosproizvodyatsya-na-ispravlennom
command: "node --test tests/b4/ac4-both-c1-repros.test.mjs"
evidenceRefs: [mx6d837w-gioel-1:red:fail, mx6ech06-cq4wm-1:green:pass, mx6icvrl-p04de-1:green:pass]
frozenHash: c81032999b4bd29cb93e52cd994394a67e7004f7de932dd1b7195e5cd5eacce4
reqId: REQ-325
testPath: tests/b4/ac4-both-c1-repros.test.mjs
---

Оба воспроизведения C1 на одноразовой копии перестают воспроизводиться: victimInExport:true при journalRows больше exportRows до фикса, и rowsFileRows равно journalRows после перезапуска.
