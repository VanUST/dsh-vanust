---
id: TEST-198
kind: test
title: "Один прогон EX-1 покрывает набор роли, ключ и бюджет"
status: verified
revision: 6
createdAt: 2026-12-03T20:37:51.469Z
updatedAt: 2026-12-09T11:18:13.068Z
authorRole: tester
caseId: odin-progon-ex-1-pokryvaet-nabor-roli-klyuch-i-byudzhet
command: "node docs/cases/drivers/v1-run.mjs EX-1"
evidenceRefs: [mx80oa73-pfm6x-1:red:fail, mx80ofdg-606yt-1:green:pass, mx8qu0c4-c8dyx-1:green:pass, mx8qwy90-8h215-1:green:pass, mxg107w3-y627n-1:green:fail, mxg1b9gd-os1yj-1:green:pass]
frozenHash: 1e013cf14cfb4ba5a8726d7cda56fe1310ff38c404cbef5aa6c474d630fa6325
reqId: EX-1
testPath: docs/cases/drivers/v1-run.mjs
---

EX-1: каждая роль получает набор инструментов по своей работе, инструмент без ключа доступа не монтируется, а бюджет промпта не растёт.
