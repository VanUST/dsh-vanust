/* Correct the NFR-4 note in the T-LIVE report and append the NFR-4 batch evidence. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const path = join(root, 'reports', 't-live', 'README.md')
let text = readFileSync(path, 'utf8')
const oldLine = text.split('\n').find((line) => line.startsWith('- NFR-4: кейс B4 с criterionId AC-4'))
if (oldLine !== undefined) {
  text = text.replace(oldLine, '- NFR-4: кейс B4 с criterionId AC-4 сервис отклоняет `case_criterion_required` (текущие AC-1..AC-3); поэтому для NFR-4 создан отдельный batch (см. ниже), а широкую заявку от B4-кейса использовать нельзя.')
}
text += `

## NFR-4 batch-close evidence (ARCH-EVIDENCE-1, one run on C1's loss scenario)

Кейс \`odin-progon-pokryvaet-nfr-4-poterya-c1-perezapusk-i-dva-pisa\` (tests/b4/nfr4-batch.test.mjs):
один \`node --test\` исполняет оба C1-воспроизведения (потеря строки в экспорте и короткая проекция
после kill/перезапуска), проверку перезапуска (открытые остаются, закрытая не воскресает) и
\`held-crash-concurrency.mjs\` (два писателя + kill -9, потеряно 0).

- wrong-product red: \`mx6ix0lm-opwe7-1\`, cwd \`/tmp/b4-wrong-product\`, exit 1; цитата
  \`AssertionError: the C1 panel loss still reproduces\`; в выводе \`atKill.rowsFileRows: 1\` против
  \`journalRows: 5\`, после перезапуска те же 1 — это точный сценарий C1, а не общий обрыв.
- green: \`mx6ix512-s3e36-1\`, cwd рабочего дерева, exit 0; metrics criteriaCovered=3, checks=4;
  status verified.
- \`recordEvidence\` dryRun на живой задаче B4 с одним ref {caseId, runId, coveredCriterionIds:["AC-1","AC-2","AC-3"]}
  → \`written:1, proven:["init-truth/NFR-4"]\`.
- \`taskCloseRefusal\` с этим run → \`ok:true\`; без run — \`analysis_incomplete\` для NFR-4.
- Закрытие B4: \`task_close id="task-mx6c55yv-xahiw6" resultRuns=[{caseId:"odin-progon-pokryvaet-nfr-4-poterya-c1-perezapusk-i-dva-pisa", runId:"mx6ix512-s3e36-1", coveredCriterionIds:["AC-1","AC-2","AC-3"]}]\`.
`
writeFileSync(path, text)
console.log('updated', path)
