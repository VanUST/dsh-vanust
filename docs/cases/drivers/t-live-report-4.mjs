/* Update the report with the verified 0.1.78 case, its named wrong-product red and coverage. */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const path = join(root, 'reports', 't-live', 'README.md')
let text = readFileSync(path, 'utf8')

const b3old = '- **B3:** можно закрывать: 0.1.74 — красный 35/37 (нет фильтров статуса и веса), 0.1.78 — зелёный 40/40 на одноразовом экземпляре 3082 (копия живого дерева и дома): фильтры Search/Status/Weight/Only debt/Order, карточка и правка, отсрочки W-2/W-3, план 9 needs a decision / 1 deferred / 4 proven, расхождение строкой, список задач без обрезки, axe 0, клавиатура, 390 px. Живой 3080 несёт ту же 0.1.78 (событие start seq 377); владелец принял вид. Кейс приёмки `panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny` — зелёный прогон `mx6loj96-0i9yj-1`; 0.1.74-кейс superseded.'
const b3new = '- **B3:** можно закрывать: 0.1.74 — красный 35/37 (нет фильтров статуса и веса), 0.1.78 — зелёный 40/40; кейс `panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny` verified: green `mx6m42lr-npgkc-1` (40/40, покрытие AC-1..AC-5), wrong-product red `mx6m1znr-nlpm6-1` на named wrong implementation `e2429e5` (0.1.78 без Status/Weight): красный падает на `filter bar has status and weight` (`["SEARCH","ONLY DEBT","ORDER"]`). `case_gate` B3 блокирует только старый superseded 0.1.74-кейс (`CASE_NOT_ACCEPTANCE`) — оркестратор снимает его с задачи; продуктового дефекта нет.'
if (!text.includes(b3old)) throw new Error('B3 verdict anchor missing')
text = text.replace(b3old, b3new)

const introOld = `— **40 PASS / 0 FAIL**, ошибок страницы 0; кейс \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`,
green \`mx6loj96-0i9yj-1\`; 0.1.74-кейс superseded.`
const introNew = `— **40 PASS / 0 FAIL**, ошибок страницы 0; кейс \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`
**verified**: green \`mx6m42lr-npgkc-1\` (40/40, покрытие AC-1..AC-5), wrong-product red
\`mx6m1znr-nlpm6-1\` на named wrong implementation \`e2429e5\` (0.1.78 без Status/Weight);
0.1.74-кейс superseded. \`case_gate\` B3: единственный блокер — старый superseded 0.1.74-кейс.`
if (!text.includes(introOld)) throw new Error('0.1.78 intro anchor missing')
text = text.replace(introOld, introNew)

const restOld = `- **Что осталось по B3:** живого браузерного прогона 0.1.78 на самом 3080 нет (он закрыт
  launch-токеном); 0.1.78 измерен на копии той же сборки (3082). 0.1.74 — красный 35/37, его два
  FAIL — фильтры статуса и веса — закрыты в 0.1.78. Документированный 0.1.74-кейс superseded кейсом
  \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`; скриншоты \`panel-0178-*.png\`.`
const restNew = `- **Что осталось по B3:** живого браузерного прогона 0.1.78 на самом 3080 нет (он закрыт
  launch-токеном); 0.1.78 измерен на копии (3082), кейс verified (green \`mx6m42lr\`, red \`mx6m1znr\`);
  \`case_gate\` B3 блокирует только старый superseded 0.1.74-кейс — оркестратор снимает его;
  скриншоты \`panel-0178-*.png\`.`
if (!text.includes(restOld)) throw new Error('B3 rest anchor missing')
text = text.replace(restOld, restNew)

const tailOld = `Осталось: 0.1.78 измерен на копии (3082, 40/40), живой 3080 несёт ту же 0.1.78, но закрыт
launch-токеном; 0.1.74 — красный 35/37. Скриншоты 0.1.78: \`panel-0178-requirements.png\`,` 
const tailNew = `Осталось: 0.1.78 измерен на копии (3082, 40/40), живой 3080 несёт ту же 0.1.78, но закрыт
launch-токеном; кейс verified (green \`mx6m42lr\`, wrong-product red \`mx6m1znr\`); \`case_gate\` B3
блокирует только старый superseded 0.1.74-кейс. Скриншоты 0.1.78: \`panel-0178-requirements.png\`,`
if (!text.includes(tailOld)) throw new Error('panel tail anchor missing')
text = text.replace(tailOld, tailNew)

const rowAnchor = `| 0.1.74 (прошлая версия) | **35/37**: не было фильтров статуса и веса | \`panel-result.json\` (прежний драйвер) |`
const rowNew = `| 0.1.74 (прошлая версия) | **35/37**: не было фильтров статуса и веса | \`panel-result.json\` (прежний драйвер) |
| named wrong implementation 0.1.78 без Status/Weight (red \`mx6m1znr\`) | **7/40**: \`filter bar has status and weight\` — \`["SEARCH","ONLY DEBT","ORDER"]\`; статус-фильтр не найден | stdout red-прогона \`mx6m1znr-nlpm6-1\` |`
if (!text.includes(rowAnchor)) throw new Error('0.1.74 table row anchor missing')
text = text.replace(rowAnchor, rowNew)

writeFileSync(path, text)
console.log('updated', path)
