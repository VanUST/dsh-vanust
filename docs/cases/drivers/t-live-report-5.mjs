// Update the B3 section of reports/t-live/README.md with the five verified cases (AC-1..AC-5).
// Run: node docs/cases/drivers/t-live-report-5.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..', '..', '..')
const path = join(root, 'reports', 't-live', 'README.md')
const text = readFileSync(path, 'utf8')

const b3old = `Драйвер: \`docs/cases/drivers/t-live-panel-0178.mjs\`; результат \`reports/t-live/panel-0178-result.json\`
— **40 PASS / 0 FAIL**, ошибок страницы 0; кейс \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`
**verified**: green \`mx6m42lr-npgkc-1\` (40/40, покрытие AC-1..AC-5), wrong-product red
\`mx6m1znr-nlpm6-1\` на named wrong implementation \`e2429e5\` (0.1.78 без Status/Weight);
0.1.74-кейс superseded. \`case_gate\` B3: единственный блокер — старый superseded 0.1.74-кейс.`

const b3new = `Драйвер: \`docs/cases/drivers/t-live-panel-0178.mjs\`; результат \`reports/t-live/panel-0178-result.json\`
— **40 PASS / 0 FAIL**, ошибок страницы 0. Пять кейсов **verified**, каждый покрывает свой критерий
B3; у каждого зелёный прогон 40/40 и wrong-product red на named wrong implementation \`e2429e5\`
(0.1.78 без Status/Weight), где драйвер падает 7/40 на \`filter bar has status and weight\`
(\`["SEARCH","ONLY DEBT","ORDER"]\`):

| Критерий | Кейс | green | red |
|---|---|---|---|
| AC-1 | \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\` | \`mx6m42lr-npgkc-1\` | \`mx6m1znr-nlpm6-1\` |
| AC-2 | \`pravka-trebovaniya-cherez-kartochku-vidna-posle-perezagruzki\` | \`mx6mwxdx-oq8uv-1\` | \`mx6ms2cc-zejx8-1\` |
| AC-3 | \`element-dolga-neset-status-ves-srok-i-nextexpiry\` | \`mx6myrkd-s6riq-1\` | \`mx6mt5mt-240fu-1\` |
| AC-4 | \`plan-po-pyati-gruppam-bez-vydumannykh-etapov\` | \`mx6n0l6t-kca6e-1\` | \`mx6mu6dr-8o8yz-1\` |
| AC-5 | \`raskhozhdenie-strokoy-i-slovom-v-shapke-neizvestnoe-ne-nol\` | \`mx6n2wqm-47jly-1\` | \`mx6mv63x-h2rq3-1\` |

0.1.74-кейс superseded. \`case_gate\` B3: пять verified-кейсов покрывают AC-1..AC-5; единственный
блокер — старый superseded 0.1.74-кейс (\`CASE_NOT_ACCEPTANCE\`), его снимает оркестратор.
Wrong-product red взят на копии-дереве \`/tmp/dsh-panel-red\` с правкой того же клиента панели:
фильтры Status/Weight убраны из клиента 0.1.79, который грузит сервер копии (дерево 0.1.78
пересобрано в tarball); это тот же дефект, что назван владельцем.`

if (!text.includes(b3old)) throw new Error('B3 section anchor missing')
writeFileSync(path, text.replace(b3old, b3new), 'utf8')
console.log('updated', path)
