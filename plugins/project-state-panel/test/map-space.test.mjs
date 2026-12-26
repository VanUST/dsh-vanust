/*
PROOF: the Design map mode gives the Excalidraw page the whole panel body
Behavior: map mode renders ps-main-map with a flexed stage and no padding/scroll; other modes keep ps-main; MapMode mounts PageEditor in .ps-mapstage.
Fails when: the 620px ceiling or page scroll returns, the stage stops flexing, or map mode stops carrying ps-main-map.
Production path: plugins/project-state-panel/src/styles.mjs, page/page-view.mjs, map.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CSS } from '../src/styles.mjs'
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const react = {
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
  Component: class { constructor(props) { this.props = props } }, Fragment: Symbol.for('react.fragment'),
  useState: (initial) => [initial, () => {}], useEffect: () => {}, useCallback: (fn) => fn, useMemo: (fn) => fn(), useRef: () => ({ current: null }),
}
globalThis.require = (name) => (name === 'react' ? react : name === '@cc/dsh-designmap' ? { PageEditor: () => null, createRemoteHost: () => ({}) } : null)
const { MapMode } = await import('../src/map.mjs')
const { renderPage } = await import('../src/page/page-view.mjs')
const rule = (selector) => CSS.match(new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{[^}]*\\}'))?.[0] ?? ''
const find = (node, pred, out = []) => { if (node === null || typeof node !== 'object') return out; if (Array.isArray(node)) { for (const child of node) find(child, pred, out); return out } if (pred(node)) out.push(node); if (node.props !== undefined) find(node.props.children, pred, out); return out }
const noop = () => {}
const page = (mode) => renderPage({
  acceptRunFromCard: noop, analysisLinks: [], analysisRecords: [], changeStatus: noop, clearFilter: noop, closeDrawer: noop, closeSheet: noop, confirmDraft: noop, createInitiativeFromForm: noop, createRequirementFromForm: noop, data: { phase: 'ready' }, decideRequirementFromCard: noop, docs: { phase: 'unavailable' }, drawer: null, entityBusy: false, entityNotice: null, filter: null, filterTitle: '', filteredTasks: null, filteredTests: null, generatedAtLabel: '', heroTitle: { current: null }, hideChores: false, index: { lastSeq: 1, tasks: [], reqs: [], tests: [], decisions: [] }, intakeRequirement: noop, mode, modeButton: (id, label) => react.createElement('button', { id: 'ps-tab-' + id }, label), openEntity: noop, openIntake: noop, openMode: noop, openSession: noop, plan: { phase: 'idle' }, props: { layout: { selectPanel: noop } }, provenRequirements: [], railOpen: false, ready: true, refreshViews: noop, releaseEntityField: noop, remote: {}, removeRequirementFromCard: noop, reqBusy: false, reqCardKey: null, reqNotice: null, requirementRows: [], saveEntityFields: noop, saveRequirement: noop, selection: null, sessionId: 's', sessionsById: {}, setDocTarget: noop, setDrawerTab: noop, setFilter: noop, setHideChores: noop, setModeState: noop, setRailOpen: noop, setReloadToken: noop, setReqCardKey: noop, setReqNotice: noop, setTaskSort: noop, setTaskView: noop, sheet: null, sheetBusy: false, sheetNotice: null, startWork: noop, statusBusy: false, statusNotice: null, statusPinned: null, submitIntake: noop, taskSort: null, taskView: null, unfinishedTasks: 0, unpinRows: noop, verifiedTests: [], viewsBusy: false, viewsNote: null,
})
const sectionOf = (mode) => find(page(mode), (node) => node.type === 'section')[0]
test('negative control expect-pre-fix keeps the fixed map height', () => {
  if (control !== 'expect-pre-fix') return
  assert.match(CSS, /height: min\(64vh, 620px\)/)
  assert.notEqual(sectionOf('map').props.className, 'ps-main ps-main-map')
})
test('the map stage no longer has a fixed 620px ceiling', () => {
  assert.doesNotMatch(CSS, /min\(64vh/, 'the map is capped again')
  const stage = rule('.ps-mapstage')
  assert.match(stage, /height: 100%/, `stage rule: ${stage}`)
  assert.match(stage, /border: 0/)
})
test('the map body removes the reading padding and page scroll', () => {
  const main = rule('.ps-main-map')
  assert.match(main, /padding: 0/, `map main rule: ${main}`)
  assert.match(main, /overflow: hidden/)
  assert.match(main, /display: flex/)
  const stage = rule('.ps-main-map .ps-mapstage')
  assert.match(stage, /flex: 1/, `map stage rule: ${stage}`)
})
test('map mode is the mode that carries the class', () => {
  assert.equal(sectionOf('map').props.className, 'ps-main ps-main-map')
  assert.equal(sectionOf('docs').props.className, 'ps-main')
  const stage = MapMode({ remote: {}, sessionId: 's' })
  assert.equal(stage.props.className, 'ps-mapstage', 'the map stage disappeared')
  assert.equal(stage.props['data-designmap-page-editor'], 'true')
})
