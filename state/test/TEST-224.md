---
id: TEST-224
kind: test
title: "Сходимость держит адрес tailnet в строке connection профиля и не дублирует её"
status: verified
revision: 6
createdAt: 2026-12-06T17:34:56.913Z
updatedAt: 2026-12-06T19:22:26.812Z
authorRole: tester
caseId: skhodimost-derzhit-adres-tailnet-v-stroke-connection-profily
command: "node docs/cases/drivers/pa-tailnet-row.mjs"
evidenceRefs: [mxc4gca2-tt9jp-1:red:fail, mxc4gow4-p6bbf-1:red:fail, mxc4gsj5-o9xfz-1:green:pass, mxc4hfez-m0dn3-1:green:pass, mxc8ag3m-pyl5b-1:green:pass]
frozenHash: 7c48af6a65497be546d442d62ee67015c87f2b2cc787951ab096b025c27b4fca
reqId: REQ-352
testPath: docs/cases/drivers/pa-tailnet-row.mjs
---

R-1 (REQ-352, ARCH-PHONE-1, INV-PHONE-1): сходимость кита записывает в строку connection установленного профиля web адрес tailnet этой машины, взятый из `tailscale status --json` (Self.DNSName без завершающей точки); повторная сходимость не дублирует строку и не портит остальные настройки, а без tailscale сходимость завершается кодом 0 и оставляет профиль прежним.
