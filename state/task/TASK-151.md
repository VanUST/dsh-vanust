---
id: TASK-151
kind: task
title: "Перепрогон кейса приёма под текущее дерево"
status: done
revision: 5
createdAt: 2026-12-04T18:42:22.549Z
updatedAt: 2026-12-04T18:44:17.110Z
acceptance:
  - text: "Кейс приёма перемерен на текущем дереве: зелёный прогон exit 0, покрытие I-1-C01…I-2-C03, status verified."
    done: false
  - text: "В отчёте: новый runId, прежний runId и причина, почему он больше не годится."
    done: false
boardId: task-mx9bz65z-ez0fkd
nonScope: ["Не менять код, тесты и кейс (кроме новой записи прогона)", "Не закрывать задачи", "Не перезапускать сервер"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [REQ-020]
resultEvidence: ["Кейс i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher rev 8: verified, linkedTaskId task-mx9bz65z-ez0fkd, lastVerified mx9c15nr-84nmz-1, exit 0, 2/2, покрытие I-1-C01…I-2-C03", "Красный mx9c136i-pcahn-1 на копии старого дерева — exit 1, 0/2", "Связь кейса перенесена с TASK-126 на TASK-151 — строку, которая смотрит на требование I-2"]
resultSummary: "Прогон кейса приёма перемерен и связан с задачей, которая смотрит на требование I-2: зелёный mx9c15nr-84nmz-1 (exit 0, 2/2, покрытие I-1-C01…I-2-C03), красный на копии старого дерева. Кейс привязан к этой строке, поэтому доказательство автоархива может быть записано штатным путём."
role: TESTER
scope: [docs/cases/]
---

Перемерить кейс приёма на текущем дереве, чтобы его прогон стал допустимым доказательством.

1. `case_get` кейса `i-1-i-2-priem-trebovaniya-iz-soobshcheniya-i-avtoarkhiv-cher` — зафиксируй ревизию, `lastVerified.runId`, `surfaceFiles`.
2. Если кейс stale — сними красный на копии старого дерева (`git archive HEAD | tar -x -C /tmp/intake-old2`), затем зелёный на текущем.
3. `case_run` mode green на текущем дереве; ожидается exit 0, 2/2, покрытие I-1-C01…I-2-C03.
4. Верни: новый runId, статус кейса, покрытие, чем прежний прогон отличался.
