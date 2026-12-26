---
id: TEST-322
kind: test
title: "H11/R-H31: оценка, предел, факт, остановка затронутой работы и ответы владельцу"
status: verified
revision: 7
createdAt: 2026-12-22T13:57:33.395Z
updatedAt: 2026-12-23T10:51:22.188Z
authorRole: tester
caseId: h11-r-h31-otsenka-predel-fakt-ostanovka-zatronutoy-raboty-i
command: "node docs/cases/h18-h11/limit.mjs"
evidenceRefs: [mxyrqizc-a6tze-1:red:fail, mxyrqnun-l6u4r-1:green:pass, mxyrzls3-zsvuz-1:red:fail, mxyrzq5y-za927-1:green:pass, my00iose-2baxp-1:green:pass]
frozenHash: 789da1230a65997424ab631bc09399f35edd9d4ddec0c505a9dbb8363d69b290
reqId: R-H31
testPath: docs/cases/h18-h11/limit.mjs
---

R-H31: проекция плана отдаёт оценку, историю, предел и факт, а неизвестное — «не измерено» без нуля; факт берётся из существующих отметок без сложения параллельного; при достижении предела task_stop/planId останавливает только затронутые и зависимые задачи, независимая остаётся, владелец получает четыре варианта, причина и история сохранены; панель owner-status показывает оценку/предел/факт из проекции, явное отсутствие данных и срок следующего уточнения; покрыты AC-1..AC-5.
