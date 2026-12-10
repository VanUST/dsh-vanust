---
id: TEST-265
kind: test
title: "PR-2: закрытие с требованием требует прогон и пишет доказательство"
status: verified
revision: 3
createdAt: 2026-12-09T14:33:54.418Z
updatedAt: 2026-12-09T14:34:19.966Z
authorRole: tester
caseId: pr-2-zakrytie-s-trebovaniem-trebuet-progon-i-pishet-dokazate
command: "node docs/cases/drivers/close-with-run-public.mjs"
evidenceRefs: [mxg8b7vu-8p0uf-1:red:fail, mxg8bhd7-btf80-1:green:pass]
frozenHash: e73606f7bd109f77a023f2f1ee0b34855f97b7b91530cc7fef094e782e16b79f
reqId: PR-2
testPath: docs/cases/drivers/close-with-run-public.mjs
---

Закрытие задачи, связанной с требованием, без ссылки на прогон отклоняется; доказательство приходит только из измеренного прогона.
