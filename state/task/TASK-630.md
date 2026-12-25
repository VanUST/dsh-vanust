---
id: TASK-630
kind: task
title: "H02 — закрыть R-H07 AC-3 в кейсе разделов плана"
status: done
revision: 7
createdAt: 2026-12-22T11:33:12.882Z
updatedAt: 2026-12-22T11:37:25.075Z
acceptance:
  - text: "Названы runId red/green, коммит, вывод/exit code, revision/status кейса и что не проверено."
    done: false
boardId: task-mxymkkde-oi8b3m
chore: true
choreReason: "Дополнение драйвера H02 проверкой пути от замысла к разделам и пунктам для R-H07 AC-3."
nonScope: ["Не менять продукт, profile, production state/docs, :3080; временные файлы только в /tmp; не выводить секреты", "Не заявлять покрытие AC-3 без реальной проверки; не создавать искусственную поломку"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green model.mjs -> mxymmfpt-fup3q-1 exit 0, path 'initiative -> requirements -> sections -> items'", "case_run red wrong-product cwd /tmp/h02-red-rh07 (0b06be32) -> mxymmd82-bbw8v-1 exit 1, AssertionError item PLAN-001 keeps its section", "case_get h02-razdely...: rev 13, status verified, coveredCriterionIds [AC-1,AC-2,AC-3], redFirst mxymmd82-bbw8v-1, lastVerified mxymmfpt-fup3q-1", "verdict R-H07 записан с AC-1/2/3 и untested живой интерфейс"]
resultSummary: "R-H07 AC-3 закрыт в кейсе разделов плана: model.mjs проверяет путь initiative -> requirements -> sections -> items на 5 и 50 требованиях без дублей; CASE_SUMMARY пишет coveredCriterionIds [AC-1,AC-2,AC-3]; red на 0b06be32 mxymmd82-bbw8v-1 (реальный отказ, но падает на проверке section раньше новой), green mxymmfpt-fup3q-1 exit 0; кейс verified rev 13, verdict R-H07 записан."
role: TESTER
scope: [docs/cases/h02-model/, docs/cases/h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan.json]
---

Закрыть пробел R-H07 AC-3 в кейсе h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan (driver docs/cases/h02-model/model.mjs). AC-3: владелец видит путь от замысла к смысловым разделам и пунктам исполнения; 5 и 50 требований читаются без дублирования связанных записей. Дополнить драйвер проверкой, что проекция плана несёт связь от инициативы/замысла (initiative/recordId) к смысловым разделам и пунктам исполнения на 5 и 50 требованиях без дублей; если проекция этого не несёт, проверить фактическое поле/связь и не подделывать. Добавить в CASE_SUMMARY coveredCriterionIds ["AC-1","AC-2","AC-3"] и metrics ok 1. case_update с testPath перепривязать testHash (упадёт старый красный); измерить wrong-product red на доступной прошлой версии с .git (worktree/clone; драйвер импортируется и падает по поведению, не по импорту; не CASE_NEGATIVE_CONTROL), затем green на текущем workspace; записать verdict R-H07 на новый run с описанием AC-1/AC-2/AC-3. Проверить case_get и что статус verified, coveredCriterionIds все три. Вернуть runId red/green, коммит red, вывод/exit code, revision/status, что не проверено; временные файлы удалить; продукт/profile/state/:3080 не менять.
