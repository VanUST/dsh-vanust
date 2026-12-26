---
id: TEST-343
kind: test
title: "R-H63: веб-поиск и поиск статей идут через VPN, остальные хосты напрямую, wildcard запрещён"
status: verified
revision: 3
createdAt: 2026-12-23T13:18:55.173Z
updatedAt: 2026-12-23T13:19:07.132Z
authorRole: tester
caseId: r-h63-veb-poisk-i-poisk-statey-idut-cherez-vpn-ostalnye-khos
command: "node docs/cases/h25-r63/check.mjs"
evidenceRefs: [my05snbn-ocvk2-1:red:fail, my05sp1y-83n5s-1:green:pass]
frozenHash: f05371e2e74d56ee1590fb5471c9ab1e6311332bc4b8d9c723952d85156a4666
reqId: R-H63
testPath: docs/cases/h25-r63/check.mjs
---

R-H63 AC-1/AC-2/AC-3: инструменты веб-поиска и поиска научных статей, а также маршрут Codex используют VPN-прокси; остальные интернет-запросы не переводятся на VPN; прокси остаётся выборным, откат возвращает прежний список; wildcard * не установлен.
