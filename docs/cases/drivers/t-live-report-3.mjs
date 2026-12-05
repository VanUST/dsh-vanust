/* Update reports/t-live/README.md with the measured 0.1.78 panel (no launch URL). */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const path = join(root, 'reports', 't-live', 'README.md')
let text = readFileSync(path, 'utf8')

const b3old = '- **B3:** владелец принял вид 0.1.78 («нормально, сойдет»); живой 3080 после перезапуска несёт `@cc/dsh-project-state-panel` 0.1.78 (событие start seq 377). Единственное браузерное измерение — 0.1.74 на копии: 35 из 37, все названные владельцем дефекты исправлены; фильтры статуса и веса в 0.1.74 отсутствовали, по отчёту реализации 0.1.75–0.1.77 они восстановлены. Кейс `panel-0-1-74-izmerena-v-brauzere-vid-0-1-78-prinyat-vladelts` — документированный, с причиной: живой 3080 закрыт launch-токеном, 0.1.78 в браузере не измерен. B3 закрывается по решению владельца и документированному кейсу; 0.1.78 повторно измерить, когда откроется токен.'
const b3new = '- **B3:** можно закрывать: 0.1.74 — красный 35/37 (нет фильтров статуса и веса), 0.1.78 — зелёный 40/40 на одноразовом экземпляре 3082 (копия живого дерева и дома): фильтры Search/Status/Weight/Only debt/Order, карточка и правка, отсрочки W-2/W-3, план 9 needs a decision / 1 deferred / 4 proven, расхождение строкой, список задач без обрезки, axe 0, клавиатура, 390 px. Живой 3080 несёт ту же 0.1.78 (событие start seq 377); владелец принял вид. Кейс приёмки `panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny` — зелёный прогон `mx6loj96-0i9yj-1`; 0.1.74-кейс superseded.'
if (!text.includes(b3old)) throw new Error('B3 verdict anchor missing')
text = text.replace(b3old, b3new)

const restOld = `- **Что осталось по B3:** 0.1.78 в браузере не измерен (живой 3080 закрыт launch-токеном);
  0.1.74 измерена на копии (35/37), её два FAIL — фильтры статуса и веса — по отчёту реализации
  закрыты в 0.1.75–0.1.77. Документированный кейс \`panel-0-1-74-izmerena-v-brauzere-vid-0-1-78-prinyat-vladelts\`;
  скриншоты и 37 проверок — в разделе «Панель B3 на 0.1.74».`
const restNew = `- **Что осталось по B3:** живого браузерного прогона 0.1.78 на самом 3080 нет (он закрыт
  launch-токеном); 0.1.78 измерен на копии той же сборки (3082). 0.1.74 — красный 35/37, его два
  FAIL — фильтры статуса и веса — закрыты в 0.1.78. Документированный 0.1.74-кейс superseded кейсом
  \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`; скриншоты \`panel-0178-*.png\`.`
if (!text.includes(restOld)) throw new Error('B3 rest anchor missing')
text = text.replace(restOld, restNew)

const tailOld = `Осталось: 0.1.78 в браузере не измерен (живой 3080 закрыт launch-токеном); 0.1.74 — единственное
измерение, её два FAIL относятся к 0.1.74, в 0.1.78 фильтры восстановлены по отчёту реализации.
Скриншоты: \`panel-requirements.png\`, \`panel-card.png\`, \`panel-evidence.png\`, \`panel-plan.png\`,
\`panel-board.png\`, \`panel-390.png\`, \`panel-empty.png\`, \`panel-deferred-card.png\`.`
const tailNew = `Осталось: 0.1.78 измерен на копии (3082, 40/40), живой 3080 несёт ту же 0.1.78, но закрыт
launch-токеном; 0.1.74 — красный 35/37. Скриншоты 0.1.78: \`panel-0178-requirements.png\`,
\`panel-0178-card.png\`, \`panel-0178-evidence.png\`, \`panel-0178-plan.png\`,
\`panel-0178-board.png\`, \`panel-0178-390.png\`, \`panel-0178-empty.png\`,
\`panel-0178-deferred-card.png\`.`
if (!text.includes(tailOld)) throw new Error('panel tail anchor missing')
text = text.replace(tailOld, tailNew)

text += `

## Панель B3 на 0.1.78 (3082)

Экземпляр: \`127.0.0.1:3082\`, копии \`/tmp/dsh-panel-p\` и \`/tmp/dsh-home-p\` (без \`sessions\` и
\`.credentials.yaml\`), панель \`0.1.78\`; живой 3080 не тронут, launch URL — в лог, не публикуется.
Драйвер: \`docs/cases/drivers/t-live-panel-0178.mjs\`; результат \`reports/t-live/panel-0178-result.json\`
— **40 PASS / 0 FAIL**, ошибок страницы 0; кейс \`panel-0-1-78-filtry-plan-po-gruppam-i-raskhozhdenie-izmereny\`,
green \`mx6loj96-0i9yj-1\`; 0.1.74-кейс superseded.

| Проверка | Результат | Доказательство |
|---|---|---|
| экран требований: 14 строк, статус \`unverified\`/\`proven\` (не \`proposed\`), вес, происхождение | PASS | \`panel-0178-requirements.png\` |
| фильтры Search/Status/Weight/Only debt/Order/Reset; поиск 1 из 14, Status=Proven 4 из 14, Weight=Must 1 из 14 | PASS | \`panel-0178-result.json\` |
| карточка EX-1: четыре ответа, критерии с id, происхождение, пустое доказательство | PASS | \`panel-0178-card.png\` |
| доказательство объектом BR-1: Run/Build/Finished/Exit code/Case/Covered, runId mx6isgb4-8ybbl-1 | PASS | \`panel-0178-evidence.png\` |
| правка текста и веса с сохранением и перезагрузкой | PASS | \`panel-0178-requirements-edited.png\` |
| отсрочки через карточку: W-2 (2026-11-25, passed), W-3 (10 Dec 2026, активно) | PASS | \`panel-0178-deferred-card.png\` |
| план: один заголовок, 9 needs a decision / 1 deferred / 4 proven, группы Deferred · 1 и Needs a decision · 2, без дублей | PASS | \`panel-0178-plan.png\` |
| расхождение строкой (\`Build: in sync\`, \`Build drift\`), отдельной страницы Drift нет | PASS | \`panel-0178-requirements.png\` |
| окна долга нет; список задач не обрезан на 1440 | PASS | \`panel-0178-board.png\` |
| axe 0 на требованиях и в карточке; негативный контроль ловит \`button-name\` | PASS | \`panel-0178-result.json\` |
| клавиатура: поиск → статус; карточка открывается Enter и закрывается Escape | PASS | \`panel-0178-result.json\` |
| 390 px: нет переполнения, карточка вписана | PASS | \`panel-0178-390.png\`, \`panel-0178-card-390.png\` |
| 0.1.74 (прошлая версия) | **35/37**: не было фильтров статуса и веса | \`panel-result.json\` (прежний драйвер) |

Названные владельцем дефекты закрыты: требования и план грузятся; план не дублируется; окна долга
нет; отдельной страницы расхождения нет; список задач не обрезан; статус — из записи анализа.
Живой 3080 несёт ту же 0.1.78 (событие start seq 377), но закрыт launch-токеном; поэтому браузерный
прогон 0.1.78 сделан на копии той же сборки и данных. Владелец принял вид 0.1.78.
`
writeFileSync(path, text)
console.log('updated', path)
