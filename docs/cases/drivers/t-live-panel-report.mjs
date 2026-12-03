/* Update the T-LIVE report with the measured 0.1.74 panel result (no launch URL). */
import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const path = join(root, 'reports', 't-live', 'README.md')
let text = readFileSync(path, 'utf8')

text = text.replace(
  '## Панель B3\n\nПопытка открыть настоящую панель: **заблокировано**.',
  '## Панель B3 — первая попытка на живом 3080 (историческое)\n\nПопытка открыть настоящую панель на живом 3080: **заблокировано**.'
)
text = text.replace(
  '- **B3:** нельзя закрыть по браузерному доказательству: `/` отдаёт 401, текущий launch-токен недоступен; единственный токен в chrome-процессе относится к запуску до перезапуска сервера 22:14, свежий Chromium получает 401. Вдобавок живой сервер несёт панель 0.1.73, а в дереве уже 0.1.74 — после D1 панель нужно принимать заново.',
  '- **B3:** браузерная проверка выполнена на втором экземпляре 0.1.74 (`127.0.0.1:3081`, копии дерева и дома): 35 из 37 проверок прошли, включая все названные владельцем дефекты, axe 0, клавиатуру и 390 px; **не прошли только фильтры статуса и веса** (их нет в панели 0.1.74). Поэтому B3 закрывается только если владелец принимает виды All/Only debt/Deferred/Needs owner как фильтр статуса, а вес — только в карточке. Живой 3080 всё ещё несёт 0.1.73 — после D1 проверить там же.'
)
text = text.replace(
  `- Экран требований, фильтры, карточка, правка текста/веса, долг со сроком, план по группам,
  раздел расхождения, пустое и неизвестное, axe, клавиатура и 390 px **не измерены в браузере**:
  панель не открылась без текущего launch-токена. Нужен URL, напечатанный текущим \`dsh web\`,
  или браузерная сессия владельца.`,
  `- **Что осталось по B3:** фильтры статуса и веса в панели 0.1.74 отсутствуют (есть только
  All/Only debt/Deferred/Needs owner, поиск и порядок); живой 3080 всё ещё на 0.1.73, поэтому
  после D1 панель нужно принять там же. Скриншоты и 37 проверок — в разделе «Панель B3 на 0.1.74».`
)

text += `

## Панель B3 на 0.1.74 (3081)

Экземпляр: \`127.0.0.1:3081\`, копии дерева \`/tmp/dsh-panel-3081\` и дома \`/tmp/dsh-home-3081\`,
панель \`0.1.74\`. Исходный PID 155484 к началу проверки уже не работал (порт не слушал);
экземпляр поднят заново на тех же копиях с \`DSH_KIT_BOOT=0\`, launch URL взят из его лога и в
отчёт не вставляется. Живой 3080/146700 не тронут; все записи сделаны в копию.

Драйвер: \`docs/cases/drivers/t-live-panel.mjs\` (Playwright из \`.tools\`, headless Chrome).
Результат: \`panel-result.json\`, **35 PASS / 2 FAIL из 37**; ошибок страницы 0.

| Проверка | Результат | Доказательство |
|---|---|---|
| экран требований грузится (14 строк, \`Showing 14 of 14\`) | PASS | \`panel-requirements.png\` |
| статус из записи анализа: \`unverified\`/\`Proven\`, слова \`proposed\` нет | PASS | \`panel-requirements.png\`, \`panel-evidence.png\` |
| вес и происхождение (\`Normal\`/\`Must\`, \`Source: agent\`) | PASS | \`panel-requirements-edited.png\` |
| критерии с id и покрытием (\`AC-1\`, \`not covered\`) | PASS | \`panel-requirements.png\` |
| доказательство объектом после записи evidence в копию: Run/Build/Finished/Exit code/Case/Covered | PASS | \`panel-evidence.png\` |
| карточка: четыре ответа (What it is / Why / Status / What the owner needs) | PASS | \`panel-card.png\` |
| поиск (\`Showing 1 of 14\`) | PASS | прогон |
| пустое (\`No requirement matches this view\`) | PASS | \`panel-empty.png\` |
| порядок (Oldest first / Must first / By status; Must first ставит EX-1 первым) | PASS | прогон |
| правка текста и веса, сохранение и перезагрузка | PASS | \`panel-requirements-edited.png\` |
| долг со сроком (карточка W-2: Date 2026-11-25, passed) | PASS | \`panel-deferred-card.png\` |
| план: один заголовок, группы \`Needs a decision · 13\`, \`Deferred · 1\`, без дублей | PASS | \`panel-plan.png\` |
| расхождение строкой в левой колонке (\`Build: not measured\`), отдельной страницы Drift нет | PASS | \`panel-requirements.png\` |
| окна долга нет (\`ps-debt\` = 0) | PASS | \`panel-board.png\` |
| список задач не обрезан справа на 1440 | PASS | \`panel-board.png\` |
| axe: 0 нарушений на требованиях и в карточке; негативный контроль ловит \`button-name\` | PASS | \`panel-result.json\` |
| клавиатура: поиск → порядок, карточка открывается Enter и закрывается Escape | PASS | \`panel-result.json\` |
| 390 px: нет переполнения страницы, карточка вписана | PASS | \`panel-390.png\`, \`panel-card-390.png\` |
| **фильтр статуса** | **FAIL** | в \`.ps-reqbar\` есть только All/Only debt/Deferred/Needs owner, поиск и порядок |
| **фильтр веса** | **FAIL** | отдельного фильтра веса нет; вес меняется только в карточке |

Названные владельцем дефекты: требования и план грузятся; план не дублируется (один заголовок,
уникальные группы); окна долга нет; отдельной страницы расхождения нет (строка \`Build:\` в левой
колонке); список задач не обрезан справа на 1440 и 390; статус требования — \`unverified\`/«Proven»,
не \`proposed\`.

Осталось: **фильтры статуса и веса** из п.1 B3; живой 3080 всё ещё на 0.1.73 — после D1 повторить
этот же драйвер на нём.
`
writeFileSync(path, text)
console.log('updated', path)
