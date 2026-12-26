---
id: TEST-353
kind: test
title: "R-H47: корневой архитектор ведёт человека, дочерний оркестратор внутренний, новый режим для новых чатов и откат"
status: verified
revision: 8
createdAt: 2026-12-24T10:22:43.869Z
updatedAt: 2026-12-24T10:36:35.929Z
authorRole: tester
caseId: r-h47-kornevoy-arkhitektor-vedet-cheloveka-docherniy-orkestr
command: "H12_CASE_REQ=R-H47 node docs/cases/h30-h12/check.mjs"
evidenceRefs: [my1eyc3f-1urkt-1:red:fail, my1ez3on-jgs57-1:green:pass, my1ffhlv-kr272-1:red:fail, my1ffjms-bzrs8-1:green:pass]
frozenHash: f98f2e7ac5b65411b33f9c8ed07049f706b568c78c1a53f87a43ea2affc88ffe
reqId: R-H47
testPath: docs/cases/h30-h12/check.mjs
---

R-H47 AC-1/AC-3/AC-6: корневой архитектор — единственный голос к человеку и не подменяется; дочерний оркестратор не задаёт вопрос человеку и не запускает архитектора/оркестратора; политики root/child/specialist разделены; новый режим по умолчанию architect в новых чатах, старые чаты сохраняют пресет, откат default:orchestrator.
