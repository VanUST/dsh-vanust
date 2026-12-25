---
id: TEST-093
kind: test
title: "H07: компактный заголовок и одна отметка расхождения сборок"
status: verified
revision: 9
createdAt: 2026-12-22T16:24:43.586Z
updatedAt: 2026-12-23T12:20:04.681Z
authorRole: tester
caseId: h07-kompaktnyy-zagolovok-i-odna-otmetka-raskhozhdeniya-sboro
command: "node docs/cases/h07-panel/header.mjs"
evidenceRefs: [mxyx1jnm-f2kz2-1:red:fail, mxyx4ggq-oxuqe-1:green:fail, mxyxoqr5-79q0d-1:green:pass, my02rfnf-a17fb-1:green:fail, my0305af-vh7hu-1:green:fail, my037oko-l18v2-1:green:pass, my03kqsm-s1cmu-1:green:fail, my03ogp9-fx2yr-1:green:pass]
frozenHash: b6180870270c09a7bcc00105faf2595d8d4f13eb04aa7d35d1f886a46ff39134
reqId: R-H37
testPath: docs/cases/h07-panel/header.mjs
---

R-H37 AC-1/AC-2/AC-3: вверху показаны рабочая область и чат; расхождение установленной и запущенной сборки отмечено одной компактной строкой снизу слева; старый текст «running build is behind the installation» и иконка состояния убраны.
