---
id: TEST-223
kind: test
title: "Закрытие задачи с двумя требованиями: прогон соседа не блокирует своё требование"
status: verified
revision: 18
createdAt: 2026-12-06T14:27:05.503Z
updatedAt: 2026-12-06T16:18:04.872Z
authorRole: tester
caseId: zakrytie-zadachi-s-dvumya-trebovaniyami-progon-soseda-ne-blo
command: "node docs/cases/drivers/t-accept-sibling-criteria.mjs"
evidenceRefs: [mxbxqrex-ctivc-1:green:pass, mxbxqv4t-e8w5q-1:red:fail, mxbxqyi4-zy6ww-1:green:pass, mxc1foqv-z0af5-1:green:fail, mxc1nap7-sz8b7-1:red:fail, mxc1o0xd-zlztj-1:red:fail, mxc1o91w-mbgeo-1:green:pass, mxc1on61-54dnh-1:red:fail, mxc1opz1-wkv1v-1:green:pass, mxc1pabn-b42qi-1:red:fail, mxc1pd25-2yp03-1:green:pass]
frozenHash: a2addcc4f0b97b30c32ffb94bae0faefc15408c5a09b3c7b76ed581fbbf9ec89
reqId: REQ-347
testPath: docs/cases/drivers/t-accept-sibling-criteria.mjs
---

Задача, связанная с несколькими требованиями, закрывается по одному измеренному прогону на требование: прогон соседнего требования (его критерии не принадлежат текущему) пропускается, а не даёт fatal. До исправления запись анализа отклоняла закрытие задачи с R-1 и R-2 кодом case_criterion_required.
