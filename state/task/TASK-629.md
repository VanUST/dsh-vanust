---
id: TASK-629
kind: task
title: "H02/H03 — подтвердить R-H07 и R-H06"
status: done
revision: 7
createdAt: 2026-12-22T11:28:20.586Z
updatedAt: 2026-12-22T11:33:38.627Z
acceptance:
  - text: "Названы runId, команды/вывод/коды, статусы, verdicts и что не проверено."
    done: false
boardId: task-mxymeb5w-5cs9qa
chore: true
choreReason: "Проверка покрытия и измерение кейсов R-H07 и R-H06 для доказательства требований."
nonScope: ["Не менять продукт, profile, production state/docs, :3080; временные файлы только в /tmp; не выводить секреты", "Не заявлять покрытие критерия, которого драйвер не проверяет; не создавать искусственную поломку"]
owner:
  kind: agent
  label: TESTER
preset: tester
resultEvidence: ["case_run green model.mjs -> mxymgodg-pya6l-1 exit 0; case H02 model rev 9 verified, covered [AC-1,AC-2]; AC-3 назван непроверенным", "case_run red wrong-product cwd /tmp/h03-red-h06 (0b06be32) -> mxymhvv1-hfjzm-1 exit 1, AssertionError productAcceptances не часть записи — реальное отсутствие H03", "case_run green versions.mjs -> mxymhyzi-4i7oz-1 exit 0; case H03 versions rev 39 verified, covered [AC-1,AC-2]; verdict R-H06 записан", "CASE_SUMMARY versions.mjs всё ещё пишет только AC-2 — после нового case_run покрытие сбросится; model.mjs CASE_SUMMARY не пишет"]
resultSummary: "R-H07 подтверждён на AC-1/AC-2 (model rev 9, green mxymgodg-pya6l-1, verdict с явным пробелом AC-3); AC-3 не добавлен, потому что драйвер не проверяет путь от замысла. R-H06 закрыт одним прогоном versions.mjs: добавлена проверка AC-1 (прогон и одобрение архитектора не создают приёмку владельца), AC-2 уже проверялся; red на 0b06be32 mxymhvv1-hfjzm-1 (реальный отказ productAcceptances), green mxymhyzi-4i7oz-1; case H03 versions rev 39 verified, coveredCriterionIds [AC-1,AC-2], verdict R-H06 записан."
role: TESTER
scope: [docs/cases/h02-model/, docs/cases/h03-consent/, docs/cases/h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan.json, docs/cases/h03-versii-i-itog-vladeltsa-staryy-prosmotr-i-smena-sborki-n.json, docs/cases/h03-prava-i-soglasie-vladeltsa-avtor-ne-soglasuet-agent-ne-p.json]
---

1) R-H07: кейс h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan (driver docs/cases/h02-model/model.mjs) заявляет только AC-2. Проверить по коду, покрывает ли драйвер AC-1 (5 и 50 требований без дублирования связанных записей), AC-2 (цикл показан, пустой план не подменён), AC-3 (путь от замысла к разделам и пунктам исполнения; 5/50 без дублирования). Если все три реально проверяются — case_update coveredCriterionIds ["AC-1","AC-2","AC-3"], case_run green, verdict R-H07 на новый run. Если AC-3 не проверяется — не добавлять и назвать пробел. 2) R-H06 (финальную приёмку проводит только владелец): AC-1 — прогоны и одобрение архитектора не означают приёмку владельцем (это проверяет rights.mjs, кейс R-H04); AC-2 — изменение сборки или объёма исключает перенос приёмки, старая запись сохраняется (это проверяет versions.mjs, кейс R-H06). Одному прогону нужны оба критерия. Проверить, можно ли без изменения продукта добавить недостающую проверку в один из драйверов (например в versions.mjs проверить, что architectVerdict/прогоны не создают productAcceptance; или в rights.mjs проверить смену сборки/объёма). Если добавляете проверку в драйвер: case_update testPath перепривязать testHash, измерить wrong-product red на доступной прошлой версии (worktree с .git, драйвер импортируется и падает по поведению, не по импорту; не CASE_NEGATIVE_CONTROL), затем green на текущем workspace; записать verdict R-H06. Если доступной прошлой версии или корректной проверки нет — не подделывать, вернуть пробел. Вернуть runId red/green, команды/вывод/коды, статус кейсов, что не проверено; не менять продукт/profile/state/:3080; временные файлы удалить.
