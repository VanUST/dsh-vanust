---
id: TEST-233
kind: test
title: "Чужая задача видна с названием чата, закрывается корнем и не восстанавливается"
status: verified
revision: 4
createdAt: 2026-12-06T20:20:20.746Z
updatedAt: 2026-12-06T20:21:22.394Z
authorRole: tester
caseId: chuzhaya-zadacha-vidna-s-nazvaniem-chata-zakryvaetsya-kornem
command: "node docs/cases/drivers/xc-cross-chat.mjs"
evidenceRefs: [mxcadh1x-8kfwm-1:red:fail, mxcae1hx-jty65-1:red:fail, mxcae85c-ky90r-1:green:pass]
frozenHash: 9ef0cb803bed1d942d666c3532f45a0572d4cd6113dc8e36c4def24688ce8f79
reqId: REQ-361
testPath: docs/cases/drivers/xc-cross-chat.mjs
---

REQ-361 (R-1 board-and-panel-extras): задача другого чата видна в доске с названием чата и полным id в подсказке, корень закрывает её с scope workspace, ребёнок получает named отказ other_chat или workspace_scope_child, а закрытая чужая задача не восстанавливается как открытая.
