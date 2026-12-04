---
id: TASK-134
kind: task
title: "Кейс EX-4: снять связь с TASK-085 и перемерить"
status: done
revision: 5
createdAt: 2026-12-04T18:10:51.583Z
updatedAt: 2026-12-04T18:23:07.452Z
acceptance:
  - text: "Кейс EX-4 больше не привязан к TASK-085; прогон на текущем дереве зелёный, кейс verified."
    done: false
  - text: "В отчёте: ревизия кейса до/после, id прогона, покрытые критерии, что изменилось в записи кейса."
    done: false
boardId: task-mx9aung9-2nqkl5
nonScope: ["Не менять продуктовый код, профиль и записи анализа", "Не закрывать и не отменять задачи"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [EX-4]
resultEvidence: ["Кейс odin-progon-ex-4-…rev 7: linkedTaskId был task-mx8r2k7r-uicu28, стал null; status verified; lastVerified mx9avchr-zjgyx-1", "Красный mx9ava69-jvpvr-1 на старом дереве — exit 1, fail 6; зелёный mx9avchr-zjgyx-1 — exit 0, 15/15, AC-1…AC-3"]
resultSummary: "Связь кейса EX-4 с TASK-085 снята (кейс защищает требование, а не строку, его написавшую) и кейс перемерян на текущем дереве: красный на старом, зелёный 15/15 на текущем, три критерия."
role: TESTER
scope: [docs/cases/]
---

Снять с кейса EX-4 связь с TASK-085, чтобы он перестал быть самодоказательством, и перемерить его на текущем дереве.

1. `case_get` кейса `odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-retsept-navyk` — зафиксируй `expectedRevision` и текущий `linkedTaskId`.
2. `case_update` с `linkedTaskId: ""` (снять связь) и пояснением в записи, почему: кейс защищает требование EX-4, а не строку, которая его написала; самодоказательство гейт отвергает по делу.
3. `case_run` зелёный на текущем дереве (`mode: "green"`, expectedRevision после правки); если кейс помечен stale — сначала прогнать red на копии старого дерева, затем green.
4. Верни: ревизию до/после, новый `lastVerified.runId`, `coveredCriterionIds`, что именно изменилось в записи кейса и что не проверено.
