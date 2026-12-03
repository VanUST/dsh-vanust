/* Append the B1 batch-close evidence to the T-LIVE report (no credentials involved). */
import { appendFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const section = `

## B1 batch-close evidence (ARCH-EVIDENCE-1, one run)

Кейс \`odin-progon-pokryvaet-vse-chetyre-kriteriya-b1-i-podtverzhda\` (tests/b1/acceptance-batch.test.mjs):
один \`node --test\` исполняет ac1..ac4 и пишет покрытие AC-1..AC-4.

- wrong-product red: \`mx6isdjo-1t8nb-1\`, cwd \`/tmp/b1-wrong-product\`, exit 1 (все четыре ac-файла exit 1).
- green: \`mx6isgb4-8ybbl-1\`, cwd рабочего дерева, exit 0; метрики criteriaCovered=4, files=4.
- \`recordEvidence\` dryRun на живой задаче B1 с одним ref {caseId, runId, coveredCriterionIds:["AC-1","AC-2","AC-3","AC-4"]} → \`written:2, proven:["init-truth/BR-1","init-truth/BR-2"]\`.
- \`taskCloseRefusal\` с этим run → \`ok:true\`; без run — \`analysis_incomplete\` (BR-1 planned).
- ids: BR-1 AC-1..AC-4, BR-2 AC-1..AC-4, NFR-4 AC-1..AC-3 (criteriaOf по позициям acceptance).
- NFR-4: кейс B4 с criterionId AC-4 сервис отклоняет \`case_criterion_required\` (текущие AC-1..AC-3); покрытие NFR-4 AC-3 (одновременные писатели) в B4-наборе не проверяется, поэтому широкая заявка на NFR-4 была бы выдуманной. Отдельный batch для NFR-4 требует зелёного прогона без wrong-product red (журнал переживал обрыв ещё до B4), то есть это решение владельца, а не измерение.
`
appendFileSync(join(root, 'reports', 't-live', 'README.md'), section)
console.log('appended')
