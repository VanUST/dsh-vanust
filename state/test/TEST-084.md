---
id: TEST-084
kind: test
title: "H15: пересчёт ограничений tool-families при новых инструментах MCP"
status: verified
revision: 3
createdAt: 2026-12-22T12:40:54.304Z
updatedAt: 2026-12-22T12:41:10.787Z
authorRole: tester
caseId: h15-pereschet-ogranicheniy-tool-families-pri-novykh-instrume
command: "node docs/cases/h15-tool-families/fingerprint.mjs"
evidenceRefs: [mxyozx9d-kdagm-1:red:fail, mxyp01mn-9pil6-1:green:pass]
frozenHash: cf1fb67c4bb332d58edfff6a4d118f5113e2a048a67547ddee56322e6b52bbcf
reqId: R-H59
testPath: docs/cases/h15-tool-families/fingerprint.mjs
---

R-H59: ограничение tool-families пересчитывается при появлении новых инструментов; инструменты вне allow не попадают в набор и запрос к модели; сессия без project.godot и без allow на mcp__godot__* не получает Godot-инструменты и не может вызвать живой редактор; PTC-режим без строки политики не ограничивается.
