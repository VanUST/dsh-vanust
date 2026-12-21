---
id: TASK-505
kind: task
title: "H04–H05 — ревью архитектором результата и стоимости"
status: done
revision: 7
createdAt: 2026-12-19T08:37:45.440Z
updatedAt: 2026-12-19T08:54:06.528Z
acceptance:
  - text: "Вынесен вердикт по H04 и H05 (принято/есть находки) с file:line, оценкой стоимости следующего изменения и списком исправлений до H06/H07 или на H10."
    done: false
boardId: task-mxu5zcol-eq5to6
chore: true
choreReason: "Ревью архитектором H04–H05 по плану; оценка, а не реализация требования."
nonScope: ["Не менять файлы, запись анализа, требования R-H01–R-H27 и решения ARCH-H-1–11", "Не перезапускать :3080; не начинать H06–H10"]
owner:
  kind: agent
  label: ARCHITECT
preset: architect
role: ARCHITECT
scope: ["docs/ARCHITECTURE.md — только чтение", "plugins/ — только чтение"]
---

Проведи ревью H04 и H05 после закрытия задач (task-mxt4gsg2-3nin3y, task-mxt5k62c-di7hbl): (1) соответствие принятым решениям ARCH-H-8…11 и требованиям R-H03/R-H08/R-H09/R-H10/R-H11/R-H26 (H04) и R-H12/R-H13/R-H14/R-H27 (H05); (2) проверь кейсы docs/cases/h04-architect/{acceptance,permanent,ask-reply,route-panels}.mjs и docs/cases/h05-verification/{acceptance,preparation,retry,scenario}.mjs, их красные/зелёные прогоны и case_gate; (3) оцени смысл и стоимость следующего похожего изменения (не осталось ли дублей правил, скрытых пропусков, долга, который придётся платить в H06/H07/H10); (4) назови находки с file:line, что исправить до H06/H07 и что можно оставить на H10. Учти: документация docs/ARCHITECTURE.md/GUIDE.md для H04/H05 ещё не обновлялась; живой интерфейс :3080 не проверялся; ты постоянный архитектор Astra. Код, требования, запись анализа, state/ и :3080 не меняй.
