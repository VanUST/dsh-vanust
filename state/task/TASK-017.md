---
id: TASK-017
kind: task
title: "B4-MEASURE Независимый зелёный прогон кейсов B4"
status: done
revision: 6
createdAt: 2026-12-02T17:24:44.732Z
updatedAt: 2026-12-02T19:16:34.847Z
boardId: task-mx6ebp4d-u2facd
chore: true
choreReason: "Независимый зелёный прогон кейсов B4: исполнитель не может измерить собственный кейс, а без него B4 не закрывается по правилу происхождения доказательства."
nonScope: ["Продуктовый код и тесты не менять", "Красный не повторять: он записан на копии до B4", "Живой сервер и .dsh/taskboard.json не трогать"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_list tag b4: total 4, все verified, lastRun.exitCode 0, runs 2 (wrong-product red + green), drift null", "case_gate по task-mx6c55yv-xahiw6: ok:true, checked 9, blockers [], implementerPreset backend, redSource wrong-product", "Зелёные прогоны: AC-1 mx6ec82x-hl5qx-1 (403 мс), AC-2 mx6eca6x-ff2jf-1 (3 421 мс), AC-3 mx6ecexc-sb6b4-1 (405 мс против 10 360 мс на красном), AC-4 mx6ech06-cq4wm-1 (3 643 мс) — все exit 0", "Покрытие: AC-1..AC-4 covered:true, каждому назван свой caseId; незакрытых нет; testHash совпал — тесты не переписывались"]
resultSummary: "Все четыре кейса B4 измерены зелёным через библиотеку: verified, exit 0, у каждого два прогона (wrong-product red + green), drift null. case_gate по B4 — ok:true, blockers [], implementerPreset backend; все критерии AC-1..AC-4 покрыты. Разница 10 360 мс на красном против 405 мс на зелёном показывает, что замок мёртвого владельца теперь забирается по признаку живости процесса. Тесты и продукт не менялись."
role: TESTER
scope: [docs/cases/]
steps: ["case_run для AC-1..AC-4 на текущем дереве", "case_list tag b4", "case_gate по B4 и покрытие критериев"]
stepsDone: 0
---

Измерить зелёные прогоны четырёх кейсов приёмки B4 на текущем дереве и подтвердить покрытие критериев.

Кейсы (связаны с B4 task-mx6c55yv-xahiw6, у каждого есть красный прогон):
- AC-1 `stroka-posle-512-kib-popadaet-v-eksport-doski-i-vidna-geytu`
- AC-2 `proektsiya-paneli-posle-obryva-i-perezapuska-sovpadaet-s-zhu`
- AC-3 `pisatel-posle-obryva-vladeltsa-zamka-pishet-srazu-a-ne-chere`
- AC-4 `oba-vosproizvedeniya-c1-ne-vosproizvodyatsya-na-ispravlennom`

Что сделать:
1. Прогнать каждый кейс через библиотеку (`case_run`, зелёный режим), команда кейса `node --test tests/b4/<файл>`. Если кейс помечен устаревшим после изменения поверхностных файлов — прогон должен снять устаревание.
2. Если тест падает — вернуть падение с цитатой, не править тест.
3. После четырёх прогонов вызвать `case_gate` по B4 и показать покрытие AC-1..AC-4.
4. Показать `case_list tag b4`: статус и последний прогон.

Ответ: таблица «критерий → caseId → runId → exit → статус», вывод case_gate, что осталось незакрытым. Верни сводку и доказательства в задачу.
