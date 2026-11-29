/*
PROOF: a case that fell returns its requirement to work in the plan tab, and the card keeps the full initiative title
Behavior: buildHierarchy() counts a requirement as proven when one of its cases is in status
  verified - a green last run alone is not proof. When NO case is verified any more and at least one
  fell (stale, failing, flaky, superseded), the requirement returns to work: the fallen case is
  named with
  the case id, its status and the day it changed, the requirement lands in "Requirements without
  proof", and the initiative stays in "Initiatives with work left" because the plan row carries the
  requirement in "Осталось". When the case is verified again the requirement moves back to "with
  proof" and the reason disappears. The initiative card draws the WHOLE title from
  state/views/index.json (the plan view cuts it to stay inside its 4096-byte budget); a projection
  that predates the field still reads as its cut title.
Fails when: a green last run still counts as proof after the case fell, the reason is missing, the
  returned requirement is not in "without proof" or its initiative is not in "with work left", the
  card draws the cut plan title, or the return survives the case going back to verified.
Production path: plugins/project-state-panel/client.js (buildHierarchy, requirementRow,
  initiativeRow), fed by state/views/index.json and state/views/cases.json.
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.env.PANEL_ROOT ?? process.cwd()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const PANEL = 'plugins/project-state-panel/client.js'

function loadPanel() {
  const source = readFileSync(join(ROOT, PANEL), 'utf8')
  const react = {
    createElement: () => null,
    Component: class { constructor(props) { this.props = props } },
    Fragment: Symbol.for('react.fragment'),
    useState: () => [null, () => {}],
    useEffect: () => {},
    useCallback: (fn) => fn,
    useMemo: (fn) => fn(),
    useRef: () => ({ current: null }),
  }
  let exported = null
  const window = { __ModuleLoader__: { load: ({ factory }) => { exported = factory((name) => (name === 'react' ? react : null)) } } }
  new Function('window', 'document', 'sessionStorage', source)(
    window,
    { addEventListener: () => {}, removeEventListener: () => {}, getElementById: () => null, activeElement: null },
    { getItem: () => null, setItem: () => {} },
  )
  return exported
}

// The plan view as regenerateViews() writes it: the title is already cut with an ellipsis, and the
// requirement (R1) is in "Осталось" because the case fell.
const PLAN_VIEW = [
  '# План: инициативы журнала',
  '',
  'Инициатив: 1; с открытыми задачами: 0; с несделанными требованиями: 1. Открытых задач журнала: 0; из них связаны с инициативой: 0.',
  '',
  '| Инициатива | Этап | Подтверждено | Осталось | Открытые задачи |',
  '|---|---|---|---|---|',
  '| init-a — A title the plan view had to cut becaus… | active | 0 из 1 | R1 | — |',
].join('\n')

const FULL_TITLE = 'A title the plan view had to cut because it is long, and the index carries the whole one'
const INDEX = {
  schemaVersion: 1,
  lastSeq: 1,
  generatedAt: '2026-11-29T10:00:00.000Z',
  counts: { req: 1, task: 0, test: 0, decision: 0 },
  // The additive field under test: the whole title, not the cut one plan.md carries.
  initiatives: [{ id: 'init-a', title: FULL_TITLE, status: 'active' }],
  reqs: [{ id: 'REQ-1', title: 'Requirement one', status: 'done', initiative: 'init-a', requirementId: 'R1', tasks: [], tests: [], decisions: [] }],
  tasks: [],
  tests: [],
  decisions: [],
}

const caseRows = (status) => [{
  id: 'case-r1',
  title: 'Case one',
  status,
  reqId: 'REQ-1',
  linkedTaskId: null,
  automated: true,
  updatedAt: '2026-11-29T10:00:00.000Z',
  lastRun: { runId: 'run-1', mode: 'green', exitCode: 0, at: '2026-11-28T09:00:00.000Z', passed: true },
  runCount: 1,
}]

test('a fallen case returns the requirement to work, and the card draws the full title', () => {
  const source = readFileSync(join(ROOT, PANEL), 'utf8')
  const found = []
  const check = (name, actual, expected) => {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) found.push(name + ': expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual))
  }
  const api = loadPanel()?.__test ?? null
  if (api === null || typeof api.buildHierarchy !== 'function' || typeof api.parsePlanView !== 'function') {
    found.push('the panel exports no buildHierarchy/parsePlanView under __test')
  } else if (control === 'expect-pre-fix') {
    // The pre-fix shape: a green last run counted as proof and the index title was not read.
    const pre = api.buildHierarchy(api.parsePlanView(PLAN_VIEW), INDEX, caseRows('stale'))
    if (pre.reqById.get('REQ-1').proven === false) found.push('pre-fix control: a fallen case already returns the requirement to work')
    if (pre.initiatives[0]?.title === FULL_TITLE) found.push('pre-fix control: the card already reads the full index title')
  } else {
    const view = api.parsePlanView(PLAN_VIEW)
    const stale = api.buildHierarchy(view, INDEX, caseRows('stale'))
    const staleReq = stale.reqById.get('REQ-1')
    check('a fallen case is not proof', staleReq.proven, false)
    check('the fallen case is named with the day it changed', staleReq.failedProof, { id: 'case-r1', status: 'stale', at: '2026-11-29T10:00:00.000Z' })
    check('the requirement sits in "Requirements without proof"', stale.withoutProof.map((row) => row.id), ['REQ-1'])
    check('the initiative stays in "Initiatives with work left"', stale.initiatives.map((row) => row.id), ['init-a'])
    check('the card title is the whole index title', stale.initiatives[0].title, FULL_TITLE)
    check('the plan view had cut the same title', view.all[0].title === FULL_TITLE, false)

    const verified = api.buildHierarchy(view, INDEX, caseRows('verified'))
    check('a verified case is proof again', verified.reqById.get('REQ-1').proven, true)
    check('no fallen case is named', verified.reqById.get('REQ-1').failedProof, null)
    check('the requirement moves to "Requirements with proof"', verified.withProof.map((row) => row.id), ['REQ-1'])

    const mixed = [...caseRows('stale'), { ...caseRows('stale')[0], id: 'case-r1b', title: 'Case one (replacement)', status: 'verified' }]
    const repaired = api.buildHierarchy(view, INDEX, mixed)
    check('a verified case beside a fallen one keeps the requirement proven', repaired.reqById.get('REQ-1').proven, true)
    check('no proof-returned reason while a verified case stands', repaired.reqById.get('REQ-1').failedProof, null)

    const legacy = api.buildHierarchy(view, { ...INDEX, initiatives: undefined }, caseRows('stale'))
    check('an index without the field falls back to the cut title', legacy.initiatives[0].title, view.all[0].title)

    // THE CARD DRAWS THE BUILT ROW, so the full title reaches it: the initiative card's h4 reads
    // row.title and the requirement row prints the returned case beside the requirement.
    if (!/const initiativeRow = \(row\) => \{[\s\S]*?className: 'ps-ititle' \}, row\.title\)/.test(source)) {
      found.push('the initiative card does not draw the built row title')
    }
    if (!/row\.failedProof === null \? null : h\('p'/.test(source)) {
      found.push('the requirement row does not print the returned-proof reason')
    }
  }
  const summary = JSON.stringify({ metrics: { violations: found.length } })
  process.stdout.write('CASE_SUMMARY ' + summary + '\n')
  if (typeof process.env.CASE_SUMMARY === 'string' && process.env.CASE_SUMMARY !== '') writeFileSync(process.env.CASE_SUMMARY, summary)
  assert.deepEqual(found, [], found.join('; '))
})