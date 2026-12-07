---
id: TEST-151
kind: test
title: "the launcher copy is installed by kit-update and install.sh from the kit wrapper"
status: verified
revision: 4
createdAt: 2026-12-02T20:00:31.475Z
updatedAt: 2026-12-02T20:00:46.469Z
authorRole: backend
caseId: the-launcher-copy-is-installed-by-kit-update-and-install-sh
command: "node --test tests/b2/launcher.test.mjs"
evidenceRefs: [mx6jwa4j-km9od-1:red:fail, mx6jwceb-8424x-1:green:pass]
frozenHash: 726b74017ec2bab62c012338fd99cc463e0a64a2129b22d64de0b0201db2c210
reqId: REQ-324
testPath: tests/b2/launcher.test.mjs
---

The launcher copy the machine boots is written by the same function as the profile convergence, so it cannot lag the kit and drop the measured plugin composition.
