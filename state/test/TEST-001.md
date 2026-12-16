---
id: TEST-001
kind: test
title: "Agent submission mints a proposal and a draft, not an owner basis"
status: verified
revision: 7
createdAt: 2026-12-10T14:53:51.825Z
updatedAt: 2026-12-16T09:01:13.881Z
authorRole: tester
caseId: agent-submission-mints-a-proposal-and-a-draft-not-an-owner-b
command: "node tests/w1/authority-basis.mjs"
evidenceRefs: [mxhoixfc-3xthy-1:red:fail, mxhp7y8d-yttt7-1:green:pass, mxhqtd9a-k6nyr-1:green:pass, mxir62wz-jec39-1:green:pass, mxis1cw9-b01gh-1:green:pass, mxpwi3d8-90u5q-1:green:pass]
frozenHash: a2345a88d6a031b905dc47557fd2c8868ce48f6d85b5f7121c6d2c68fa9ab8af
reqId: REQ-001
testPath: tests/w1/authority-basis.mjs
---

R-AUTH / REQ-001: a requirement's basis is the owner's own words, verified by recomputing a hash over the stored quote; only a human-origin submission mints it, and an agent submission becomes a proposal awaiting the owner's approval (acceptance AC-1..AC-3).
