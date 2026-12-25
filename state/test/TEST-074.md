---
id: TEST-074
kind: test
title: "H07: живой сценарий панели — промежуточные состояния, Owner status, план/события, документы и доступность"
status: verified
revision: 25
createdAt: 2026-12-21T12:45:12.626Z
updatedAt: 2026-12-23T12:20:53.447Z
authorRole: tester
caseId: h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne
command: "node docs/cases/h07-panel/live.mjs"
evidenceRefs: [mxx9prkq-n2cnr-1:green:pass, mxxj7e0o-5qohx-1:green:fail, mxxk0j5g-704a1-1:green:pass, mxxk8cpl-zhlym-1:green:pass, mxxkahec-prme8-1:red:fail, mxxkau72-f7aab-1:green:pass, mxxkcban-fivvh-1:green:fail, mxxke2op-6v1oy-1:green:pass, mxxkiese-axrf8-1:red:fail, mxxkjff6-7kxs1-1:green:pass, mxyvw05r-lpwss-1:green:fail, mxyvzx5m-xzro5-1:green:pass, mxyweuo9-egbu2-1:red:fail, mxywf7ji-8f4wv-1:green:pass, my02p5g0-r0bic-1:green:fail, my030acn-okzsa-1:green:fail, my036pg3-i1ocv-1:green:pass, my03iqqc-5n04v-1:green:fail, my03n9wl-taf1d-1:green:fail, my03p5zz-fu1rx-1:green:pass]
frozenHash: 75cdd2b36612669dbcd3c3a258a180acaff35911a15582af2a71f87870e22c02
reqId: R-H27
testPath: docs/cases/h07-panel/live.mjs
---

H07: на работающем интерфейсе непрерывный сценарий проверяет содержимое промежуточных состояний панели и критерии R-H19, R-H23, R-H27, R-H30: навигация сохраняет выбранную строку, фильтр и место в списке, удаление не теряет историю, клавиатура и узкий экран поддержаны; доля просмотра считается по версиям файлов без дублей, не блокирует работу и не означает качество кода, показана вместе с версией ревью; непрерывный сценарий ловит неверное промежуточное состояние и включает копирование документов и Overview; Owner status даёт девять ответов из существующих проекций, явно показывает отсутствие данных и не добавляет обязательных ежедневных действий.
