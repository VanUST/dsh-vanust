---
id: TASK-615
kind: task
title: "H05 — переизмерить четыре кейса после изменения поверхности"
status: done
revision: 7
createdAt: 2026-12-22T10:07:33.336Z
updatedAt: 2026-12-22T10:30:26.403Z
acceptance:
  - text: "Названы runId, exit codes, статусы кейсов, case_gate и что не проверено."
    done: false
boardId: task-mxyjifbb-51ksoq
chore: true
choreReason: "Повторное измерение кейсов H05 после изменения поверхности плагинов; подтверждение уже реализованных требований."
nonScope: ["Не менять продукт, профиль, :3080, production state/analysis/plan; не выводить секреты", "Не редактировать кейсы и драйверы вручную; только case_run"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green: mxyjj6yb-3037n-1, mxyjja7n-u18o2-1, mxyjjcwi-iv40x-1, mxyjjfbs-td7x9-1, все exit 0", "case_gate task-mxt5k62c-di7hbl -> ok true, blockers [], 4 кейса verified, testHashOk true, redSource wrong-product", "case_get: все четыре кейса status verified, lastVerified обновлён"]
resultSummary: "Четыре кейса H05 переизмерены после изменения поверхности: все успешны (mxyjj6yb-3037n-1, mxyjja7n-u18o2-1, mxyjjcwi-iv40x-1, mxyjjfbs-td7x9-1), статус verified; case_gate по task-mxt5k62c-di7hbl ok true, blockers []."
role: TESTER
scope: [docs/cases/h05-verification/, docs/cases/h05-polnaya-priemka-podgotovki-povtora-po-causeid-i-stsenari.json, docs/cases/podgotovka-po-preparationid-i-odin-causeid-obshchiy-sboy-ne.json, docs/cases/povtor-po-causeid-tolko-otkrytye-versii-novaya-versiya-polny.json, docs/cases/stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi.json]
---

Восстановить подтверждённое состояние четырёх кейсов H05 после изменения поверхности: для каждого id — h05-polnaya-priemka-podgotovki-povtora-po-causeid-i-stsenari (rev 9), podgotovka-po-preparationid-i-odin-causeid-obshchiy-sboy-ne (rev 8), povtor-po-causeid-tolko-otkrytye-versii-novaya-versiya-polny (rev 8), stsenariy-h05-promezhutochnye-shagi-i-proverki-risk-i-nezavi (rev 8) — прочитать case_get, взять актуальную revision, затем выполнить case_run({id, expectedRevision, mode:"green", timeoutMs:300000}) на :3080/workspace без изменения продукта и кейсов вручную. Если прогон упал — вернуть точный failedAt/message, exit code, stderr и не продолжать дальше. Если все успешны — проверить case_get (status verified, lastVerified) и case_gate по task-mxt5k62c-di7hbl и task-mxu61ls1-q0h48u; вернуть runId каждого прогона, exit codes, статусы кейсов, case_gate и что не проверено. Не менять продукт, профиль, state, docs, :3080; не редактировать кейсы вручную; не создавать искусственную поломку.
