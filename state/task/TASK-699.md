---
id: TASK-699
kind: task
title: "H10 — TESTER: перемерить устаревшие кейсы для записи доказательств"
status: review
revision: 18
createdAt: 2026-12-23T11:51:14.655Z
updatedAt: 2026-12-23T12:26:26.938Z
acceptance:
  - text: "Названы caseId, новый runId, вывод/коды, revision/status, вердикт и покрытые критерии для каждого; что не проверено."
    done: false
boardId: task-my02nli5-yc5u4v
nonScope: ["Не менять :3080, продукт, profile, state, analysis; не перезапускать :3080", "Не записывать ложный зелёный; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H28, R-H30, R-H33, R-H34, R-H35, R-H36, R-H37, R-H38]
role: TESTER
scope: [docs/cases/]
---

После изменений продукта (R-H28/R-H29, H10-исправления, панель R-H31) кейсы устарели (evidence_drift); нужны свежие зелёные прогоны и вердикты, чтобы записать доказательства. Переизмерить через case_run на текущем дереве: (1) r-h28-brif-nazyvaet-vladeltsa-i-granitsy-pravila-nezavisimay — R-H28, taskId task-mxzz1ki9-rum86b; (2) h07-zhivoy-stsenariy-paneli-promezhutochnye-sostoyaniya-owne — R-H30 AC-1..AC-5, taskId task-mxq9u54e-8ycncz; (3) h07-istoriya-trebovaniy-i-plana-sokhranyaet-prezhnie-znachen — R-H33, taskId task-mxx4r8iy-v153mt; (4) h07-chitaemyy-spisok-trebovaniy-odno-redaktirovanie-i-bystry — R-H34, taskId task-mxx4m4fu-ekizhv; (5) h07-edinaya-sortirovka-pravye-podrobnosti-i-obshchaya-palitr — R-H35 и R-H36, taskId task-mxx4ph6x-9kdzf9; (6) h07-kompaktnyy-zagolovok-i-odna-otmetka-raskhozhdeniya-sboro — R-H37, taskId task-mxx4ph6x-9kdzf9; (7) h07-edinaya-sortirovka-pravye-podrobnosti-i-obshchaya-palitr — R-H38, taskId task-mxx4ph6x-9kdzf9. Если кейс STALE — обновить его по правилам библиотеки (сохранить redFirst, не подгонять драйвер); если падает — вернуть наименьший воспроизводимый отказ. На каждый зелёный прогон записать вердикт требования через case_verify с requirementId и taskId (для R-H35/R-H36/R-H38 — на один прогон case h07-edinaya...); проверить case_get/status и case_gate по taskId. Вернуть для каждого: caseId, новый runId, вывод/коды, revision/status, вердикт, покрытые критерии; что не проверено. Не менять продукт, profile, state, analysis и :3080.
