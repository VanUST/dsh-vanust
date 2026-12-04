---
id: TASK-094
kind: task
title: "Проверить привязку старых кейсов в копии журнала проекта"
status: done
revision: 6
createdAt: 2026-12-04T10:17:33.885Z
updatedAt: 2026-12-04T10:27:52.370Z
acceptance:
  - text: "Получен отказ проверки до правки и результат той же проверки после; измерено, что сохранилось для каждого кейса, и назван штатный путь применения с правильным классом."
    done: false
boardId: task-mx8ty190-0dj3h6
chore: true
choreReason: "Проверка причины отказа записи анализа; не реализует новое требование."
nonScope: ["Не менять рабочие кейсы, TEST, запись анализа, исходники и развёртывание; не использовать уступку владельца."]
owner:
  kind: agent
  label: TESTER
preset: tester
resultArtifacts: [/tmp/relink-check/probe-before-after.json, /tmp/relink-check/relink-probe.mjs]
resultEvidence: ["node /tmp/relink-check-only.mjs /tmp/relink-before → evidence_required, exit 1; node /tmp/relink-check-only.mjs /tmp/relink-check → ok:true, exit 0.", "node /tmp/relink-check/relink-probe.mjs → PASS, exit 0; /tmp/relink-check/probe-before-after.json: те же TEST-021/063/058, evidenceChanged:[] у всех, отказ без красного прогона и при устаревшей ревизии или чужом авторе.", "Сохранённые артефакты красного на неверном продукте: mx7w2p2o-wcir4-1, mx814t4t-6w1rk-1, mx80o9k8-m08gk-1, exit 1 у каждого."]
resultSummary: "В копии журнала штатная правка ссылок трёх кейсов на зеркала тех же требований устранила отказ проверки; результаты прогонов не изменились."
role: TESTER
scope: ["Временная копия журнала проекта и трёх кейсов вне воркспейса; исходники и рабочий журнал только читать."]
---

Установить, можно ли связать три уже измеренных кейса с их зеркалами REQ штатным редактированием только ссылки, не меняя доказательства и не ослабляя условие приёмки.
