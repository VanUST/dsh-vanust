---
id: TASK-666
kind: task
title: "R-H20/R-H24/R-H26 — TESTER: переизмерить существующие кейсы на текущем дереве"
status: cancelled
revision: 2
createdAt: 2026-12-22T14:57:55.321Z
updatedAt: 2026-12-22T14:59:48.599Z
acceptance:
  - text: "Названы новые runId, команды/вывод/коды, case revision/status, verdicts R-H20/R-H24/R-H26 и что не проверено."
    done: false
boardId: task-mxytvsys-dmtedq
nonScope: ["Не менять продукт, profile, state, analysis и :3080; не выводить секреты", "Не создавать искусственную поломку и не переписывать кейсы под реализацию"]
owner:
  kind: agent
  label: TESTER
preset: tester
reqIds: [R-H24, R-H26, R-H20]
role: TESTER
scope: [docs/cases/]
---

Переизмерить на текущем дереве существующие независимые кейсы и записать вердикты, чтобы снять устаревшее доказательство: (1) R-H24 — кейсы h02-perenos-starogo-proekta-sokhranyaet-identifikatory-ssylk (runCommand node docs/cases/h02-model/transition.mjs; проверь точную команду в кейсе) и h02-razdely-poryadok-i-zavisimosti-bez-dubley-tsikl-pokazan (node docs/cases/h02-model/model.mjs), AC-1/AC-2; (2) R-H26 — кейс h04-polnaya-priemka-postoyannogo-arkhitektora-brifa-ask-repl (node docs/cases/h04-architect/acceptance.mjs), AC-1/AC-2; (3) R-H20 — кейс h08-zhivaya-proverka-kopirovaniya-dokumentov-overview-i-regi (node docs/cases/h08/handoff-live.mjs), AC-1/AC-2/AC-3, если он запускается на текущем дереве без :3080 (нужен кандидат на альтернативном порту или назови, почему нельзя). Для каждого: case_run на текущем дереве (зелёный прогон), проверить status verified и поверхность, записать verdicts для названного требования по новому runId (как в H11/H45), вернуть runId, команды/вывод/коды, revision/status и что не проверено. Если кейс падает на текущем дереве — вернуть наименьший воспроизводимый отказ, не править продукт и не подгонять кейс. Не менять продукт, profile, state, analysis и :3080; временные файлы только /tmp.
