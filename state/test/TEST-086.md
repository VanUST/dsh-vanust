---
id: TEST-086
kind: test
title: "H17: снимок proof-guard без чтения чистых файлов и обнаружение крупных изменений"
status: verified
revision: 3
createdAt: 2026-12-22T13:32:13.973Z
updatedAt: 2026-12-22T13:32:40.174Z
authorRole: tester
caseId: h17-snimok-proof-guard-bez-chteniya-chistykh-faylov-i-obnaru
command: "node docs/cases/h17-proof-guard/manifest.mjs"
evidenceRefs: [mxyqtyt5-xw6f8-1:red:fail, mxyqu3hs-sf2un-1:green:pass]
frozenHash: 4aecdf07843f3790d1485420987ce338154944c2b3e47aeb0338d3cea5dd8f7d
reqId: R-H60
testPath: docs/cases/h17-proof-guard/manifest.mjs
---

R-H60 и R-H57: productManifest не читает содержимое чистых отслеживаемых файлов в Node (чистый крупный файл получает blob-хеш индекса git), снимок ограничен по времени и RSS; изменение крупного бинарного файла и уже грязного файла между pre/post обнаруживается manifestDiff; исключения runtime/owned и лимит 4000 записей сохранены.
