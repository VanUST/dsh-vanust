---
id: TASK-095
kind: task
title: "Исправить ссылки трёх кейсов на те же требования"
status: done
revision: 6
createdAt: 2026-12-04T10:27:35.827Z
updatedAt: 2026-12-04T16:31:38.467Z
acceptance:
  - text: "Штатная правка меняет только ссылку и служебные поля; сохраняет прогоны, статусы и те же строки TEST. Повтор той же проверки в рабочем журнале возвращает ok:true."
    done: false
boardId: task-mx8uaxo4-e3kr90
chore: true
choreReason: "Восстановление ссылок уже измеренных кейсов; новых возможностей или доказательств не добавляет."
nonScope: ["Не менять другие кейсы, прогоны, запись анализа, исходники или развёртывание; TEST и производные файлы обновляются только штатным зеркалом."]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["state/test/TEST-021.md, TEST-063.md, TEST-058.md — reqId/mirror и revision после перепривязки (rev 5, 7, 7)", "docs/analysis/init-wave3.json — trace W-1…W-3 с прежними прогонами mx7w2p2o-wcir4-1, mx814t4t-6w1rk-1, mx80o9k8-m08gk-1"]
resultSummary: "Три кейса перепривязаны к тем же требованиям: W-1→REQ-008/TEST-021 rev 4→5, W-2→REQ-009/TEST-063 rev 6→7, W-3→REQ-010/TEST-058 rev 6→7; прежние прогоны, redFirst, lastVerified и хэши не менялись."
role: TESTER
scope: [docs/cases/stroka-zadachi-neset-klass-tyazhest-i-classby-v-proektsii.json, docs/cases/odin-progon-w-2-pokryvaet-smenu-otkaz-bez-tsitaty-invariant.json, docs/cases/odin-progon-w-3-pokryvaet-otpechatok-krasnyy-progon-i-poverk.json]
---

Устранить отказ проверки перед записью анализа, связав три существующих кейса с зеркалами тех же требований без изменения принятых доказательств.
