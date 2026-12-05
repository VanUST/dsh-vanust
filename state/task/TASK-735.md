---
id: TASK-735
kind: task
title: "TASK-085: остаток на state-feed и закрытие строки"
status: done
revision: 6
createdAt: 2026-12-04T18:11:53.675Z
updatedAt: 2026-12-04T18:12:52.244Z
acceptance:
  - text: "Диагноз по plugins/state-feed/index.mjs: показан diff против HEAD и названо, что это — остаток мутационного опыта или настоящая работа."
    done: false
  - text: "Если это остаток опыта — файл возвращён к HEAD (git checkout -- файл) и дерево по этому пути чистое; если настоящая работа — названо, чья она и почему остаётся."
    done: false
  - text: "TASK-085 закрыт с прогоном mx9avchr-zjgyx-1 и тремя критериями; подпись shellResolution by:\"backend\" — только если файл остаётся осознанно."
    done: false
boardId: task-mx9avzd7-vl0b40
nonScope: ["Не трогать docs/ и записи анализа", "Не перезапускать сервер и не устанавливать архивы"]
owner:
  kind: agent
  label: BACKEND
preset: backend
reqIds: [EX-4]
resultEvidence: ["git status --short -- plugins/state-feed/index.mjs и git diff HEAD — пусты; sha256 файла и git show HEAD:... совпадают (75e0c190…)", "Подпись shellResolution by:\"backend\" принята гейтом product_shell_violation; отказ перенёсся на гейт критериев: CASE_UNLINKED"]
resultSummary: "Диагноз: plugins/state-feed/index.mjs байт-в-байт равен HEAD, откатывать нечего; product_shell_violation снят подписью BACKEND. Отказ перенёсся на гейт критериев (CASE_UNLINKED) — это дефект правила для задач-авторов кейсов, отдан в работу."
role: BACKEND
---

Разобраться с нарушением на TASK-085 и закрыть строку честно.

1. `git diff HEAD -- plugins/state-feed/index.mjs` и `git status --short` по этому пути: покажи diff, назови, что это — остаток мутационного опыта (тогда откат) или настоящая работа (тогда чья и почему).
2. Если остаток — верни файл к HEAD (`git checkout -- plugins/state-feed/index.mjs`) и убедись, что путь чист.
3. Закрой TASK-085 (`task-mx8r2k7r-uicu28`) через `task_close` с `resultRuns [{caseId: "odin-progon-ex-4-pokryvaet-mutatsiyu-metriki-i-recept-navyk", runId: "mx9avchr-zjgyx-1", coveredCriterionIds: ["AC-1","AC-2","AC-3"]}]` и summary. Если после отката гейт всё равно требует подпись — подпиши `shellResolution {reason, by:"backend"}` с честной причиной (что именно осталось и почему).
4. Верни: diff (сокращённо), решение, состояние пути после, статус строки, точные коды ответов.

Заголовок кейса и его id сверь сам: `case_get` по id, начинающемуся с `odin-progon-ex-4-`.
