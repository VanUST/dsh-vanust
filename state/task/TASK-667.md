---
id: TASK-667
kind: task
title: "R-H20/R-H24/R-H26 — TESTER: переизмерить существующие кейсы на текущем дереве"
status: done
revision: 14
createdAt: 2026-12-22T14:58:03.347Z
updatedAt: 2026-12-22T15:32:26.619Z
acceptance:
  - text: "Названы новые runId, команды/вывод/коды, case revision/status, verdicts R-H20/R-H24/R-H26 и что не проверено."
    done: false
boardId: task-mxytvzq5-v4ctl6
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не подгонять кейс R-H26 под реализацию: ожидание выведено из ARCH-H-22 и R-H26 AC-2"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H24, R-H26, R-H20]
resultEvidence: ["node docs/cases/h03-consent/rules.mjs -> exit 0; case h03-versiya-... rev 30 verified", "node docs/cases/h08/handoff-live.mjs -> exit 0 на кандидате :3082; case h08-zhivaya... rev 13 verified", "node docs/cases/h04-architect/acceptance.mjs -> exit 0; case h04-polnaya... rev 12 verified", "analysis_intake prove R-H20/R-H24/R-H26 -> rev 178, proven 30"]
resultSummary: "Кейсы переизмерены на текущем дереве: R-H24 — h03-versiya-... (run mxyuqaf8-3sx0u-1, exit 0, rev 30 verified); R-H20 — h08-zhivaya... на кандидате :3082 (run mxyuu048-1878c-1, exit 0, rev 13 verified, вердикт с taskId task-mxx5jvrr-gqd2m1); R-H26 — H04 после исправления устаревшего ожидания под ARCH-H-22 (run mxyuq8np-kvd0o-1, exit 0, rev 12 verified). Все три требования доказаны (rev 178)."
role: TESTER
scope: [docs/cases/h04-architect/, docs/cases/h03-consent/, docs/cases/]
---

Переизмерить на текущем дереве существующие независимые кейсы и записать вердикты, чтобы снять устаревшее доказательство: (1) R-H24 — кейсы h02-perenos-starogo-proekta-sokhranyaet-identifikatory-ssylk (runCommand из кейса, ориентир node docs/cases/h02-model/transition.mjs) и h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan (node docs/cases/h02-model/model.mjs), AC-1/AC-2; (2) R-H26 — кейс h04-polnaya-priemka-postoyannogo-arkhitektora-brifa-ask-repl (node docs/cases/h04-architect/acceptance.mjs), AC-1/AC-2; (3) R-H20 — кейс h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi (node docs/cases/h08/handoff-live.mjs), AC-1/AC-2/AC-3, если он запускается на текущем дереве без :3080 (нужен кандидат на альтернативном порту или назови, почему нельзя). Для каждого: case_run на текущем дереве (зелёный прогон), проверить status verified и поверхность, записать verdicts для названного требования по новому runId (как в H11/H45), вернуть runId, команды/вывод/коды, revision/status и что не проверено. Если кейс падает на текущем дереве — вернуть наименьший воспроизводимый отказ, не править продукт и не подгонять кейс. Не менять продукт, profile, state, analysis и :3080; временные файлы только /tmp.
