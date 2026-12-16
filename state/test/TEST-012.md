---
id: TEST-012
kind: test
title: "Any explicit complete route is accepted for any preset; omitted uses the role route"
status: verified
revision: 13
createdAt: 2026-12-14T14:50:52.107Z
updatedAt: 2026-12-16T09:38:57.750Z
authorRole: tester
caseId: any-explicit-complete-route-is-accepted-for-any-preset-omitt
command: "node scripts/role-route-proof.mjs"
evidenceRefs: [mxne6b6g-u2udw-1:red:fail, mxne6ifx-gh7sl-1:green:pass, mxpwklgy-t8zp8-1:green:pass, mxpwmvra-vepga-1:red:fail, mxpwnrj0-0mbtq-1:green:pass, mxpxekoa-003ge-1:red:fail, mxpxhlwx-3gq9h-1:green:pass, mxpxsisq-v4q10-1:red:fail, mxpxum4z-e91lk-1:green:pass]
frozenHash: 11c66403bc2c0f8900ffca398cf486c9165ce1fa0775f2b2c9585239a1fdf5e1
reqId: R-MODEL
testPath: scripts/role-route-proof.mjs
---

The orchestrator chooses any provider/model for any delegated preset, an omitted choice falls back to the role's route, the architect route is gpt-6.3-astra, and a half route is refused (R-MODEL AC-1/AC-2/AC-3).
