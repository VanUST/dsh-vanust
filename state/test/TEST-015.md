---
id: TEST-015
kind: test
title: "The diagrams plugin and every agent drawing grant are gone"
status: verified
revision: 9
createdAt: 2026-12-14T14:52:10.085Z
updatedAt: 2026-12-16T09:38:41.486Z
authorRole: tester
caseId: the-diagrams-plugin-and-every-agent-drawing-grant-are-gone
command: "node --test tests/acceptance-draw-removed.test.mjs"
evidenceRefs: [mxne6dxo-vj0d3-1:red:fail, mxne6l5o-nf1fe-1:green:pass, mxpwjvh4-rboqh-1:green:pass, mxpxe2sf-8xsup-1:red:fail, mxpxgnk6-ngtry-1:green:pass, mxpxoz5i-9euqq-1:red:fail, mxpxu9df-s7qug-1:green:pass]
frozenHash: 1d76fdc2f597b22c46b834b8f51cc545971e6e9e4cbccd15ced8e62f3303ab60
reqId: R-DRAW
testPath: tests/acceptance-draw-removed.test.mjs
---

The kit carries no diagram generator: the diagrams plugin and its tarball are removed, no agent allow row grants diagram/map_edit/map_render, and the tool-surface lint accepts the tree (R-DRAW AC-1/AC-2).
