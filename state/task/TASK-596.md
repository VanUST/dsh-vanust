---
id: TASK-596
kind: task
title: "H13 — записать вердикты требований в карточки проверок"
status: done
revision: 7
createdAt: 2026-12-21T15:26:24.825Z
updatedAt: 2026-12-21T15:28:38.528Z
acceptance:
  - text: "В пяти JSON-файлах кейсов H13 есть verdicts с analysisRecord harness-evolution, нужным requirementId, taskId, runId, role tester и source case_verify; названы ревизии и вывод case_verify."
    done: false
boardId: task-mxxfgm6y-aih7vk
chore: true
choreReason: "Запись вердиктов тестировщика в карточки измеренных кейсов H13 для подтверждения требований R-H52–R-H55."
nonScope: ["Не менять продуктовый код, драйверы, профиль, state, план и анализ; не перезапускать :3080", "Не переизмерять прогоны, если они уже есть; только записать verdicts"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["ischeznuvshiy-ispolnitel-poluchaet-blocked-po-triggeru-s-pri rev 8 verdict R-H52 task-mxxahhs9-vciz2z runId mxxeuy03-tui77-1", "zhivoy-task-wait-sokhranyaet-rezultat-do-zaversheniya-i-vozv rev 5 verdict R-H53 task-mxxaujpp-1c2rtp runId mxxf2tp0-wxduk-1", "rezultat-rebenka-sokhranyaetsya-do-zaversheniya-i-perezhivae rev 8 verdict R-H53 task-mxxarswq-wxtrw8 runId mxxeuzmg-ytsyv-1", "yavnyy-marshrut-ne-podmenyaetsya-molcha-prichiny-probe-razli rev 8 verdict R-H54 task-mxxb1rh0-1s3rwm runId mxxev19g-die5t-1", "pravka-tolko-scope-sokhranyaet-human-sloy-otkaz-obyasnyaet-i rev 8 verdict R-H55 task-mxxb3ix3-6gp6hs runId mxxev6l6-krymf-1"]
resultSummary: "В пять JSON кейсов H13 через case_verify записаны verdicts по требованиям R-H52–R-H55 с analysisRecord harness-evolution, нужными taskId и runId, role tester и source case_verify, passed true; кейсы остались verified, measured redFirst wrong-product сохранён; ревизии 8, 5, 8, 8, 8."
role: TESTER
scope: [docs/cases/ischeznuvshiy-ispolnitel-poluchaet-blocked-po-triggeru-s-pri.json, docs/cases/zhivoy-task-wait-sokhranyaet-rezultat-do-zaversheniya-i-vozv.json, docs/cases/rezultat-rebenka-sokhranyaetsya-do-zaversheniya-i-perezhivae.json, docs/cases/yavnyy-marshrut-ne-podmenyaetsya-molcha-prichiny-probe-razli.json, docs/cases/pravka-tolko-scope-sokhranyaet-human-sloy-otkaz-obyasnyaet-i.json]
---

Записать вердикты требований в JSON пяти кейсов H13 через case_verify с аргументом verdicts. Для каждого кейса: case_get(id) — взять revision; затем case_verify({id, expectedRevision, passed:true, evidence:{command:"node docs/cases/h13-reliability/...", output:"...", exitCode:0, cwd:"/home/iustimov/dsh-kit"}, verdicts:[{analysisRecord:"harness-evolution", requirementId:"...", taskId:"...", runId:"...", checked:"..."}]}). Соответствия: ischeznuvshiy-ispolnitel-poluchaet-blocked-po-triggeru-s-pri -> R-H52, task-mxxahhs9-vciz2z, mxxeuy03-tui77-1; zhivoy-task-wait-sokhranyaet-rezultat-do-zaversheniya-i-vozv -> R-H53, task-mxxaujpp-1c2rtp, mxxf2tp0-wxduk-1; rezultat-rebenka-sokhranyaetsya-do-zaversheniya-i-perezhivae -> R-H53, task-mxxarswq-wxtrw8, mxxeuzmg-ytsyv-1; yavnyy-marshrut-ne-podmenyaetsya-molcha-prichiny-probe-razli -> R-H54, task-mxxb1rh0-1s3rwm, mxxev19g-die5t-1; pravka-tolko-scope-sokhranyaet-human-sloy-otkaz-obyasnyaet-i -> R-H55, task-mxxb3ix3-6gp6hs, mxxev6l6-krymf-1. После каждого вызова проверь, что в JSON кейса есть verdicts с role tester, source case_verify и нужным runId; верни ревизии и подтверждение. Не переизмеряй, не меняй продукт, не перезапускай :3080.
