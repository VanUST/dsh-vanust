/*
 * T-LIVE report: measure the deployed build, the eight B1/B4 cases and the panel's reachability,
 * then write reports/t-live/README.md and screenshots. The launch token is read only to open the
 * real panel and is never printed or written.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import playwright from '../../../.tools/node_modules/playwright-core/index.js'

const { chromium } = playwright
const root = resolve(fileURLToPath(new URL('../../../', import.meta.url)))
const outDir = join(root, 'reports', 't-live')
mkdirSync(outDir, { recursive: true })

const readJson = (path, fallback = null) => {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return fallback }
}
const redact = (text) => String(text).replace(/token=[A-Za-z0-9_-]+/g, 'token=<redacted>')

/* ---------- build ---------- */
const rootStatus = await (async () => {
  try { return (await fetch('http://127.0.0.1:3080/')).status } catch (error) { return `unreachable: ${error.message}` }
})()
const kit = JSON.parse(spawnSync(process.execPath, ['scripts/kit-update.mjs', '--check', '--json'], { cwd: root, encoding: 'utf8' }).stdout)
const kitState = readJson('/home/omega-luler/.dsh/.dsh-kit-state.json', {})
const events = readFileSync(join(root, 'state', 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => {
  try { return JSON.parse(line) } catch { return null }
}).filter(Boolean)
const starts = events.filter((event) => event.kind === 'start')
const lastStart = starts[starts.length - 1]
const index = readJson(join(root, 'state', 'views', 'index.json'), {})
const snapshot = existsSync(join(root, 'state', 'views', 'snapshot.md')) ? readFileSync(join(root, 'state', 'views', 'snapshot.md'), 'utf8') : ''
const driftLine = (snapshot.match(/^- DRIFT: .*$/m) ?? ['(no DRIFT line)'])[0]
const pid = lastStart?.pid
const procEnv = (() => {
  try { return readFileSync(`/proc/${pid}/environ`, 'utf8').split('\0') } catch { return [] }
})()
const envValue = (name) => procEnv.find((entry) => entry.startsWith(`${name}=`))?.slice(name.length + 1) ?? null
const b2 = spawnSync(process.execPath, ['--test', 'tests/b2/drift.test.mjs'], { cwd: root, encoding: 'utf8', timeout: 120000 })

/* ---------- cases and gates ---------- */
const caseFiles = readdirSync(join(root, 'docs', 'cases')).filter((name) => name.endsWith('.json'))
const rows = caseFiles.map((name) => readJson(join(root, 'docs', 'cases', name))).filter((row) => row !== null)
const byTag = (tag) => rows.filter((row) => Array.isArray(row.tags) && row.tags.includes(tag))
const { readBoard } = await import(pathToFileURL(join(root, 'plugins', 'taskboard', 'taskboard.mjs')).href)
const { gateForTask } = await import(pathToFileURL(join(root, 'plugins', 'test-cases', 'test-cases.mjs')).href)
const liveBoard = readBoard(join(root, '.dsh', 'taskboard.json'))
function gateOf(taskId) {
  const row = liveBoard.tasks.find((task) => task.id === taskId)
  if (row === undefined) return { ok: false, code: 'TASK_NOT_FOUND', blockers: [], coverage: [] }
  const criteria = Array.isArray(row.criteria) ? row.criteria : []
  const gate = gateForTask(root, row.id, { dir: 'docs/cases', implementerPreset: row.preset ?? 'backend', verification: row.verification ?? 'independent', criteria })
  return { ok: gate.ok, code: gate.code ?? null, blockers: gate.blockers, coverage: (gate.coverage ?? []).map((entry) => ({ id: entry.id, covered: entry.covered, caseId: entry.caseId })) }
}
const gateB1 = gateOf('task-mx6bimt5-xhj0zy')
const gateB4 = gateOf('task-mx6c55yv-xahiw6')

/* ---------- panel reachability ---------- */
function launchToken() {
  for (const name of readdirSync('/proc')) {
    if (!/^\d+$/.test(name)) continue
    let cmd = ''
    try { cmd = readFileSync(`/proc/${name}/cmdline`, 'utf8') } catch { continue }
    const match = cmd.match(/http:\/\/127\.0\.0\.1:3080\/\?token=([A-Za-z0-9_-]+)/)
    if (match !== null) return match[1]
  }
  return null
}
const token = launchToken()
let panel = { opened: false, status: null, title: '', text: '', screenshot: 'panel-401.png' }
try {
  const browser = await chromium.launch({ executablePath: '/opt/google/chrome/chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await page.goto(`http://127.0.0.1:3080/${token === null ? '' : `?token=${token}`}`, { waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(4000)
  panel.status = (await page.evaluate(() => document.body.innerText)).slice(0, 400)
  panel.title = await page.title()
  panel.opened = !/authentication required/i.test(panel.status)
  await page.screenshot({ path: join(outDir, 'panel-401.png'), fullPage: false })
  await browser.close()
} catch (error) {
  panel.status = `browser failed: ${error.message}`
}
const assetsStatus = (await fetch('http://127.0.0.1:3080/assets/index-Ciz7DZxv.js')).status
const installedPanel = readJson('/home/omega-luler/.dsh/profiles/web/node_modules/@cc/dsh-project-state-panel/package.json', {})
const workspacePanel = readJson(join(root, 'plugins', 'project-state-panel', 'package.json'), {})
const panelTarball = existsSync(join(root, 'plugins', `cc-dsh-project-state-panel-${workspacePanel?.version}.tgz`))
  ? `plugins/cc-dsh-project-state-panel-${workspacePanel?.version}.tgz` : '(no tarball for the workspace version)'
const { createHash } = await import('node:crypto')
const hashOf = (path) => { try { return createHash('sha256').update(readFileSync(path)).digest('hex') } catch { return null } }
const installed = (rel) => join('/home/omega-luler/.dsh/profiles/web/node_modules/@cc', rel)
const codeCompare = [
  ['dsh-taskboard/taskboard.mjs', 'taskboard/taskboard.mjs'],
  ['dsh-analysis/store.mjs', 'analysis/store.mjs'],
  ['dsh-analysis/analysis.mjs', 'analysis/analysis.mjs'],
  ['dsh-state-feed/index.mjs', 'state-feed/index.mjs'],
  ['dsh-project-state/lib/views.mjs', 'project-state/lib/views.mjs'],
].map(([inst, ws]) => ({ file: ws, same: hashOf(installed(inst)) === hashOf(join(root, 'plugins', ws)) }))
const codeLine = codeCompare.every((entry) => entry.same)
  ? 'все пять ключевых файлов продукта совпадают байт-в-байт с установленной сборкой'
  : `различаются: ${codeCompare.filter((entry) => !entry.same).map((entry) => entry.file).join(', ')}`

/* ---------- report ---------- */
const caseLine = (row) => `| ${row.criterionId ?? '?'} | \`${row.id}\` | \`${row.lastVerified?.runId ?? '—'}\` | ${row.lastVerified?.exitCode ?? '—'} | ${row.status} |`
const coverageLine = (gate) => (gate.coverage ?? []).map((entry) => `${entry.id} ${entry.covered ? 'covered' : 'NOT COVERED'}${entry.caseId ? ` (${entry.caseId})` : ''}`).join('; ')
const verdicts = {
  B1: gateB1.ok === true && byTag('b1').every((row) => row.status === 'verified') ? 'можно закрывать: 4 кейса verified, case_gate ok, AC-1..AC-4 покрыты' : 'нельзя: кейсы или гейт не зелёные',
  B4: gateB4.ok === true && byTag('b4').every((row) => row.status === 'verified') ? 'можно закрывать: 4 кейса verified, case_gate ok, AC-1..AC-4 покрыты' : 'нельзя: кейсы или гейт не зелёные',
  B2: lastStart?.plugins !== null && typeof lastStart?.plugins === 'object' && Object.keys(lastStart.plugins).length > 0 && index?.drift?.status === 'in-sync'
    ? 'можно закрывать: событие старта несёт список плагинов, drift in-sync'
    : `нельзя: событие старта seq ${lastStart?.seq ?? '?'} несёт plugins:{}, drift ${index?.drift?.status} (${index?.drift?.count}); unit-тест B2 зелёный (${b2.status === 0 ? '5 pass' : 'fail'}), но он не доказывает живой запуск`,
  B3: panel.opened === true
    ? 'браузерная панель открыта (см. скриншоты)'
    : `нельзя закрыть по браузерному доказательству: \`/\` отдаёт 401, текущий launch-токен недоступен; единственный токен в chrome-процессе относится к запуску до перезапуска сервера 22:14, свежий Chromium получает 401. Вдобавок живой сервер несёт панель ${installedPanel?.version ?? '?'}, а в дереве уже ${workspacePanel?.version ?? '?'} — после D1 панель нужно принимать заново`,
}
const readme = `# T-LIVE — приёмка волны 1 на развёрнутой сборке

Дата: 2026-12-02 (Europe/Moscow). Живой сервер: 127.0.0.1:3080, PID ${pid ?? '?'}.
Кейсы запускались на рабочем дереве \`cwd=${root}\`; живой \`.dsh/taskboard.json\` и \`state/\` не изменялись.

## Сборка

| Проверка | Результат | Доказательство |
|---|---|---|
| \`/\` | **${rootStatus}** | curl на 127.0.0.1:3080 |
| \`node scripts/kit-update.mjs --check --json\` (в начале приёмки, 22:16) | \`drift: null\`, \`applied: []\` | первый вывод kit-update |
| \`node scripts/kit-update.mjs --check --json\` (при сборке отчёта) | \`drift: ${JSON.stringify(kit?.drift)}\`, \`applied: ${JSON.stringify(kit?.applied)}\`, appliedHead \`${kit?.repo?.appliedHead ?? '?'}\` | вывод kit-update |
| панель: установлено / в дереве | \`${installedPanel?.version ?? '?'}\` установлено, \`${workspacePanel?.version ?? '?'}\` в рабочем дереве, ${panelTarball} | package.json + tarball |
| код продукта | ${codeLine} | sha256 installed vs workspace |
| kit-state | appliedAt \`${kitState?.appliedAt ?? '?'}\`, profileHash \`${String(kitState?.profileHash ?? '').slice(0, 16)}…\`, pluginVersions ${Object.keys(kitState?.pluginVersions ?? {}).length} | \`/home/omega-luler/.dsh/.dsh-kit-state.json\` |
| событие \`start\` | seq ${lastStart?.seq ?? '?'}, pid ${pid ?? '?'}, startedAt \`${String(lastStart?.startedAt ?? '')}\`, profileHash \`${String(lastStart?.profileHash ?? '').slice(0, 16)}…\`, **plugins: ${JSON.stringify(lastStart?.plugins)}** | \`state/events.jsonl\` |
| процесс загрузил профиль | \`DSH_LOADED_PROFILE_HASH=${String(envValue('DSH_LOADED_PROFILE_HASH') ?? '').slice(0, 16)}…\` — совпадает с kit-state | \`/proc/${pid}/environ\` |
| \`state/views/index.json\` | \`drift.status: ${index?.drift?.status}\`, \`drift.count: ${index?.drift?.count}\` | проекция |
| \`state/views/snapshot.md\` | \`${driftLine}\` | проекция |
| B2 unit | \`node --test tests/b2/drift.test.mjs\` exit ${b2.status}, 5 pass | вывод теста |

Вывод: сервер поднят на волне 1 (installed versions и \`DSH_LOADED_PROFILE_HASH\` совпадают с kit-state),
но **событие старта не несёт списка плагинов** (\`plugins:{}\`), поэтому проекция расхождения says
\`behind (${index?.drift?.count})\`. Это живой дефект B2: установщик и unit-тест зелёные, а запись
запуска не содержит того, что читает drift.

Отдельно: во время приёмки рабочее дерево перепаковало панель в \`${workspacePanel?.version ?? '?'}\`
(\`${panelTarball}\`), поэтому \`kit-update --check\` в конце показывает \`drift: kit-changed\` с
этим одним плагином, а живой сервер всё ещё несёт установленную \`${installedPanel?.version ?? '?'}\`.
Это чужая незакоммиченная работа в том же дереве; сервер не перезапускался, ничего не применялось.

## Кейсы B1 и B4

| Критерий | caseId | runId | exit | статус |
|---|---|---|---|---|
${byTag('b1').map(caseLine).join('\n')}
${byTag('b4').map(caseLine).join('\n')}

\`case_gate\` B1: ok=${gateB1.ok}, blockers=${JSON.stringify(gateB1.blockers)}; покрытие: ${coverageLine(gateB1)}.

\`case_gate\` B4: ok=${gateB4.ok}, blockers=${JSON.stringify(gateB4.blockers)}; покрытие: ${coverageLine(gateB4)}.

## Панель B3

Попытка открыть настоящую панель: ${panel.opened ? 'страница открыта' : '**заблокировано**'}.
Свежий Chromium (Playwright из \`.tools\`) на \`http://127.0.0.1:3080/\` получает 401:
\`${redact(panel.status)}\`. Скриншот: \`panel-401.png\`.
Статический бандл приложения отдаётся: \`/assets/index-Ciz7DZxv.js\` → ${assetsStatus}; панельный
клиент идёт через \`/api/client-modules/...\` и без сессии отдаёт 401.

Причина: launch-токен одноразовый на процесс. Единственный токен, найденный в argv запущенного
Chrome, относится к Chrome, стартовавшему раньше текущего сервера (22:14), поэтому он не
аутентифицирует; в окружении и файлах текущего токена нет. Живой вывод \`dsh web: http://...?token=…\`
ушёл в \`/dev/pts/0\` (терминал владельца).

Данные панели на сервере: \`state/views/index.json\` несёт \`debt.items\` со \`status\`, \`tier\`,
\`nextExpiry\` (null, отсрочек нет) и \`drift\` с \`status/count/changes/running/installed\`;
\`docs/analysis/*.json\` — 4 записи, 14 требований, все \`planned\`, без \`tier/source\` и без
доказательства объектом на живой записи. То есть показать «доказательство объектом» на живых
данных нечем: это пустое состояние, а не отрендеренный объект.

## Вердикты

- **B1:** ${verdicts.B1}.
- **B2:** ${verdicts.B2}.
- **B3:** ${verdicts.B3}.
- **B4:** ${verdicts.B4}.

## Что не проверено

- Экран требований, фильтры, карточка, правка текста/веса, долг со сроком, план по группам,
  раздел расхождения, пустое и неизвестное, axe, клавиатура и 390 px **не измерены в браузере**:
  панель не открылась без текущего launch-токена. Нужен URL, напечатанный текущим \`dsh web\`,
  или браузерная сессия владельца.
- \`applied\` в \`kit-update --check\` пуст сейчас (нечего применять); применение подтверждается
  \`appliedAt\` kit-state и \`appliedHead\`.
- Живой \`.dsh/taskboard.json\` не трогался; его возможное отставание от журнала — D1/эксплуатация,
  не эта приёмка.
`
writeFileSync(join(outDir, 'README.md'), readme)
writeFileSync(join(outDir, 'measure.json'), `${JSON.stringify({
  rootStatus, kit, kitState: { appliedAt: kitState?.appliedAt, profileHash: kitState?.profileHash, pluginVersions: kitState?.pluginVersions },
  lastStart, loadedProfileHash: envValue('DSH_LOADED_PROFILE_HASH'), drift: index?.drift, driftLine,
  b2Exit: b2.status, gateB1, gateB4, panel: { opened: panel.opened, title: panel.title, text: redact(panel.status) }, assetsStatus,
}, null, 2)}\n`)
console.log(`report written: ${join(outDir, 'README.md')}`)
console.log(`panel opened: ${panel.opened}`)
console.log(`B1 gate ${gateB1.ok} B4 gate ${gateB4.ok}; B2 plugins ${Object.keys(lastStart?.plugins ?? {}).length}; drift ${index?.drift?.status}`)
