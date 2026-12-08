---
id: TASK-946
kind: task
title: "Кейс видимого подтверждения сохранения и перепрогон кейсов панели"
status: done
revision: 11
createdAt: 2026-12-08T11:07:12.543Z
updatedAt: 2026-12-08T11:35:49.798Z
boardId: task-mxelh9zv-up3yea
nonScope: ["Не менять продукт, запись анализа, state/ и :3080; не поднимать статус R-3; не переписывать старые прогоны."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqId: REQ-357
reqIds: [REQ-357]
resultEvidence: ["Кейс podtverzhdenie-sokhraneniya-vidno-posle-zakrytiya-kartochki (revision 7, verified): case_gate с implementerPreset backend → blockers [], redSource wrong-product, testHashOk true", "Green mxelwljj-udkc0-1 exit 0, 11/11: noticeVisible=1, announcerPhrase=1, saveCommands=1, pageErrors=0; client.js 70212fca…", "Red A: mxelw7w4-l6uis-1 exit 1 («подтверждение видно»); Red B: mxelvubi-xp7k1-1 exit 1 («объявитель несёт фразу»)", "Перепрогон панели на 70212fca…: mxelwu79-ywrw0-1 10/10; mxelwy1p-wne8y-1 13/13; mxelx3fh-unhi6-1 23/23"]
resultSummary: "Кейс подтверждения доведён: проверка ждёт видимое .ps-notice[role=status] до 10 с и отдельно требует, чтобы скрытый объявитель нёс ту же фразу. Два красных (без видимого подтверждения; без объявителя) и зелёный 11/11 на client.js 70212fca…. Три кейса панели перепрогнаны и проходят. R-3 остаётся unverified."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Довести кейс видимого подтверждения после правки F1: (1) проверка ждёт появления `.ps-notice[role=status]` с ограниченным временем, а не читает сразу после закрытия карточки; (2) добавить проверку, что всегда смонтированный скрытый объявитель (client.js:5085-5097) несёт ту же фразу — это и есть исправление F1; (3) снять красный на неверной версии без вызова RequirementNotice (падает на «подтверждение видно», подготовка проходит) и зелёный на текущих байтах; (4) обновить кейс через библиотеку (expectedRevision, новый testHash) и при необходимости его ожидание; (5) перепрогнать три действующих кейса панели на текущих байтах, чтобы они не остались stale. R-3 не поднимать.
