---
id: TASK-702
kind: task
title: "Qwen — TESTER: независимые кейсы R-H48, R-H49, R-H51"
status: review
revision: 14
createdAt: 2026-12-23T12:25:59.747Z
updatedAt: 2026-12-23T13:17:47.990Z
acceptance:
  - text: "Названы red runId, вывод/коды, revision/status, linkedTaskId task-my03w20r-7r22uh, coveredCriterionIds и что не проверено."
    done: false
boardId: task-my03walm-vho66l
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не записывать ложный вердикт; временные файлы только в /tmp"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H48, R-H49, R-H51]
role: TESTER
scope: [docs/cases/h25-qwen/, docs/cases/]
---

Написать независимые кейсы для task-my03w20r-7r22uh по требованиям R-H48, R-H49, R-H51 (docs/analysis/harness-evolution.json) и измерить красный на текущем дереве до правки BACKEND. R-H48: все три модели локального Qwen Plus (qwen4-max, qwen3.8-max, qwen3.8-flash) перечислены в выборе DSH и выбираются в сессии без ручной правки профиля; недоступная модель показывается как недоступная, а не скрыта. R-H49: в интерфейсе есть выбор усилия рассуждения Qwen; по умолчанию high; выбранное усилие доходит до запроса. R-H51: порог компакции 0.5 для qwen4-max, qwen3.8-max, qwen3.8-flash одинаков во всех 11 профильных наборах инструментов, другие пороги не изменены. Проверить наблюдаемое поведение (конфиг/UI/кандидат, не только grep); при необходимости использовать профиль на временном DSH_HOME/порту, не :3080; :3080 не перезапускать. Кейсы связать с task-my03w20r-7r22uh; coveredCriterionIds — релевантные AC; после правки перемерить зелёные и записать вердикты R-H48/R-H49/R-H51 с taskId task-my03w20r-7r22uh. Если сейчас уже проходит — красный всё равно должен быть на прошлой версии/до правки; не записывать ложный вердикт. Не менять продукт, profile, state, analysis и :3080; временные файлы в /tmp. Вернуть red runId, вывод/коды, revision/status, linkedTaskId и что не проверено.
