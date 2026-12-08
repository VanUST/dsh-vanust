---
id: TASK-971
kind: task
title: "Записать и измерить кейс R-6: граница класса — момент создания"
status: done
revision: 8
createdAt: 2026-12-08T14:07:52.987Z
updatedAt: 2026-12-08T14:39:07.734Z
acceptance:
  - text: "Кейс записан: правило R-6 (граница — момент создания), три критерия CLS-AC-1..3, driver в docs/cases/drivers/, красный на неверном продукте и зелёный на текущей сборке."
    done: false
  - text: "Прогон записан через case_run; кейс verified; связан с задачей и требованием R-6."
    done: false
  - text: "Продукт не менялся."
    done: false
boardId: task-mxervert-ycpqe3
nonScope: ["Не менять продукт, state/ и записи анализа; не перезапускать :3080."]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-6]
resultEvidence: ["Кейс r6-granitsa-klassa-moment-sozdaniya: verified rev 3, зелёный mxes31gs-p1h6g-1 4/4; красный mxes2ftb-hpixo-1 2/4 на /tmp/old-rule", "Драйвер docs/cases/drivers/r6-class-boundary-at-creation.mjs; testHash 8d0d353…"]
resultSummary: "Кейс R-6 записан и измерен: 4/4 на текущей сборке, 2/4 на копии с прежним правилом. Кейс verified; перепривязан к задаче реализации отдельной строкой."
role: TESTER
scope: [docs/cases/, docs/cases/drivers/]
---

Записать и измерить приёмочный кейс R-6: задача со scope из одного файла при чужих файлах, грязных до создания, получает класс без повышения; правка вне scope поднимает класс; пустой scope даёт названный отказ. Красный — на копии с прежним правилом (все грязные файлы), зелёный — на текущей сборке. Драйвер в docs/cases/drivers/, прогон через case_run, кейс verified, связан с R-6.
