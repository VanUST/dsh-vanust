---
id: TEST-273
kind: test
title: "Отказ поверхности называет компоненты таблицы и принимает id без слэша"
status: verified
revision: 8
createdAt: 2026-12-09T16:54:30.899Z
updatedAt: 2026-12-10T09:40:52.366Z
authorRole: backend
caseId: otkaz-poverkhnosti-nazyvaet-tolko-komponenty-tablitsy-2
command: "node --test plugins/test-cases/test/surface-names.test.mjs"
evidenceRefs: [mxgdby17-frrh0-1:green:pass, mxgdddzo-7zlwm-1:red:fail, mxgddjgk-muy4e-1:green:pass, mxhd9qw0-jq0u9-1:red:fail, mxhd9ww8-me6at-1:green:pass]
frozenHash: 467ce48c66eaf1856d5ddbc853ea528f4093d0876c317a031a950fae0e84b0a5
reqId: REQ-331
testPath: plugins/test-cases/test/surface-names.test.mjs
---

CT-SURFACE (W-3): поверхность кейса — компонент таблицы docs/ARCHITECTURE.md, инструмент профиля или команда GUIDE. Таблица находится по слову «Компоненты» во втором заголовке, id компонента — первое имя в ячейке, в том числе без слэша; отказ перечисляет только эти компоненты (имя и id).
