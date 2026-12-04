---
id: TASK-152
kind: task
title: "Кейс приёма: связь с задачей I-2 и перепрогон"
status: done
revision: 4
createdAt: 2026-12-04T18:43:40.630Z
updatedAt: 2026-12-04T18:44:25.271Z
acceptance:
  - text: "Кейс приёма привязан к задаче task-mx9bz65z-ez0fkd (TASK-151, трассировка I-2) и перемерен: зелёный прогон exit 0, покрытие I-1-C01…I-2-C03."
    done: false
  - text: "В отчёте: новая ревизия, new runId, статус кейса, что изменилось в записи."
    done: false
boardId: task-mx9c0uc7-g0hdk9
nonScope: ["Не менять код, драйвер и тесты", "Не закрывать задачи", "Не перезапускать сервер"]
owner:
  kind: agent
  label: TESTER
  sessionId: 2afdea39-da30-456b-9370-7588f948b694
preset: tester
reqIds: [REQ-020]
resultEvidence: ["Кейс приёма rev 8: linkedTaskId task-mx9bz65z-ez0fkd, lastVerified mx9c15nr-84nmz-1, exit 0, 2/2, покрытие I-1-C01…I-2-C03", "Красный mx9c136i-pcahn-1 на копии старого дерева — exit 1, 0/2", "init-intake rev 15: I-2 proven, evidence runId mx9c15nr-84nmz-1, completion 2 proven / 0 deferred"]
resultSummary: "Кейс приёма перепривязан к строке, которая смотрит на требование I-2, и перемерен: красный на копии старого дерева, зелёный mx9c15nr-84nmz-1 на текущем (2/2, шесть критериев). Доказательство I-2 записалось штатным путём, запись init-intake завершена."
role: TESTER
scope: [docs/cases/]
sessions:
  - sessionId: 2afdea39-da30-456b-9370-7588f948b694
    label: TESTER
    role: TESTER
    status: sleeping
---

Связать кейс приёма с задачей, которая смотрит на требование I-2, и перемерить его — иначе доказательство автоархива не записывается.

1. `case_get` кейса `i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher`; зафиксируй ревизию и `linkedTaskId`.
2. `case_update` с `linkedTaskId: "task-mx9bz65z-ez0fkd"` и human с пояснением: кейс защищает требование I-2, а его прогон должен принадлежать задаче, которая на это требование смотрит.
3. Кейс станет stale — сними красный на копии старого дерева и запиши зелёный на текущем (`case_run` mode red, затем green).
4. Верни: ревизию до/после, новый `linkedTaskId`, новый `lastVerified.runId`, статус, покрытие, что не проверено.
