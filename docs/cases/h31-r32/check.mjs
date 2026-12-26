/*
PURPOSE   R-H32: measure the five owner situations and the final unfamiliar-work panel criterion.
          Budget and forecast are run through the existing H31/H41 drivers (fresh runs, not
          copied); no-progress, early useful result, defect-after-acceptance and the owner's
          decision view are probed on the real panel owner-status answers.
INPUTS    Current product test drivers, the real built panel client and synthetic unfamiliar work
          data with active tasks, an old heartbeat and a saved result.
OUTPUTS   exit 0 only when all five situations and the final criterion are observed; otherwise
          exit 1 with a JSON report naming what was proven and what is missing.
*/
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
const root = new URL('../../../', import.meta.url)
const results = {}
function runCase(name, rel) {
  try { execFileSync(process.execPath, [fileURLToPath(new URL(rel, root))], { stdio: 'pipe' }); results[name] = 'proven' }
  catch (e) { results[name] = 'missing: ' + String(e.stderr || e.message).split('\n')[0].slice(0, 180) }
}
runCase('situation-1-cost-overrun', 'docs/cases/h24-h10-gaps/r31.mjs')
runCase('situation-2-forecast-change', 'docs/cases/h18-h11/forecast.mjs')
function loadPanel() {
  const source = readFileSync(new URL('../../../plugins/project-state-panel/client.js', import.meta.url), 'utf8')
  const react = { createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }), Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'), useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }) }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', source)(window, { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null }, { getItem: () => null, setItem: () => {} })
  return exported
}
let answers = []
let text = ''
try {
  const panel = loadPanel()
  const now = Date.now()
  const tasks = [{ id: 'T-NEW', title: 'Unfamiliar work in flight', status: 'active', role: 'BACKEND', childSessionIds: ['S1'], children: [{ sessionId: 'S1', status: 'active' }], updatedAt: new Date(now - 4 * 3600 * 1000).toISOString(), result: { summary: 'useful partial result already saved', evidence: ['proof'] } }]
  const plan = { items: [], decisions: [], counts: { drafts: 0, items: 0 } }
  answers = panel.__test.ownerAnswers({ index: { reqs: [], tasks, debt: { count: 0 } }, plan }).answers
  text = answers.map((entry) => `${entry.question} ${entry.answer} ${(entry.details ?? []).join(' ')}`).join('\n')
} catch (e) { results['panel-owner-status'] = 'missing: ' + String(e.message).slice(0, 180) }
results['situation-3-no-progress'] = /no progress|stalled|not progressing|нет прогресса|нет продвижения/i.test(text) ? 'proven' : 'missing: panel owner status shows active task count but no no-progress signal'
results['situation-4-early-useful-result'] = /useful partial result|early completion|досрочн|полезный результат/i.test(text) ? 'proven' : 'missing: saved result is not surfaced as the early-completion result in owner status'
results['situation-5-defect-after-acceptance'] = /defect after acceptance|missed defect|дефект после|пропущенный дефект/i.test(text) ? 'proven' : 'missing: no defect-after-acceptance/missed-defect review in owner status'
const spent = answers.find((a) => a.id === 'spent')?.answer ?? ''
const finish = answers.find((a) => a.id === 'finish')?.answer ?? ''
const owner = answers.find((a) => a.id === 'owner')?.answer ?? ''
results['final-unfamiliar-work-decision'] = !/Not measured/.test(spent) && !/Not measured/.test(finish) && /(continue|stop|reduce|return|продолжить|остановить|сократить|вернуть)/i.test(owner) ? 'proven' : 'missing: for unfamiliar work the panel says spent/finish Not measured and names no decision options for the owner'
const missing = Object.entries(results).filter(([, v]) => v !== 'proven')
console.log(JSON.stringify({ ok: missing.length === 0, check: 'h31-r32', results, answers: answers.map((a) => [a.id, a.answer]), missing: missing.map(([k, v]) => [k, v]) }))
if (missing.length > 0) process.exit(1)
