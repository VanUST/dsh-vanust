---
id: TEST-131
kind: test
title: "Команда состояния regenerate обновляет проекции и называет ревизию журнала"
status: verified
revision: 3
createdAt: 2026-11-29T12:08:12.853Z
updatedAt: 2026-11-29T12:08:20.648Z
authorRole: backend
caseId: komanda-sostoyaniya-regenerate-obnovlyaet-proektsii-i-nazyva
command: "node --test plugins/project-state/test/state-command.test.mjs"
evidenceRefs: [mx1sp5v3-odimy-1:red:fail, mx1sp8ib-us0zs-1:green:pass]
frozenHash: 819b95abe9ef98322981c26bf32373b49fc3dbf30ef4018327d0439a10664664
reqId: REQ-313
testPath: plugins/project-state/test/state-command.test.mjs
---

REQ-313: панель обновляет виды командой /state {"op":"regenerate"}: команда перегенерирует проекции через сервис состояния, отвечает ревизией журнала, временем генерации и списком файлов, а без новых событий ничего не пишет и говорит fresh; отсутствие журнала названо.
