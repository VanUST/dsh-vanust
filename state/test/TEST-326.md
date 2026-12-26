---
id: TEST-326
kind: test
title: "H07: единая сортировка, правые подробности и общая палитра разделов"
status: verified
revision: 7
createdAt: 2026-12-22T16:24:31.480Z
updatedAt: 2026-12-23T12:16:54.942Z
authorRole: tester
caseId: h07-edinaya-sortirovka-pravye-podrobnosti-i-obshchaya-palitr
command: "node docs/cases/h07-panel/lists.mjs"
evidenceRefs: [mxyx0dqu-b6jpb-1:red:fail, mxyx2zjl-gq4vm-1:green:pass, mxyxn9gd-4fw5k-1:green:pass, my02pv4o-g6zk0-1:green:fail, my02yh69-13vd5-1:green:pass, my03j8hb-kp919-1:green:pass]
frozenHash: a30fb99d55a61357673a7b2955ee4e5db2b46d9fc7815eade1445c9aab481573
reqId: R-H35
testPath: docs/cases/h07-panel/lists.mjs
---

R-H35 AC-1/AC-2, R-H36 AC-1/AC-2, R-H38 AC-1/AC-2: во всех пяти списках есть oldest/newest и отдельный фильтр статуса, применяемый вместе с сортировкой; подробности всех пяти разделов открываются справа; палитра разделов общая и цвета названных разделов различимы.
