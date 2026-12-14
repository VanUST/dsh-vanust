/* The page shell: modes, sidebar, header badge and the slot registration. */
import { COUNTERS_PATH, COVERAGE_PATH, DOCS_PATH, INDEX_PATH, PANEL_ID, PLAN_PATH, React, SESSION_KEY, STATE_CHANGED_EVENT, TYPE_COLOR, designmap, h, useCallback, useEffect, useMemo, useRef, useState } from './core.mjs'
import { acceptRequirementRun, activeSubagents, analysisRequirementRows, badgeCountsOfCounters, badgeCountsOfIndex, buildAnalysisLinks, changeTaskStatus, createInitiative, createRequirement, decideRequirement, editAnalysisRequirement, editStateEntity, errorText, intakeConfirmRequest, kindOfId, loadAnalysis, loadEntity, loadWorkspace, readCachedIndex, readJson, readText, removeRequirement, requirementIdsOf, requirementsAfterEdit, retireRequirement, runAnalysisIntake, runStateCommand, startRequirementWork, titleOf, validateCounters, validateCoverage, validateIndex, validatePlan, withLoadedEntities, workspaceFromIndex, writeCachedIndex } from './store.mjs'
import { CSS } from './styles.mjs'
import { Alert, Empty, TypeChip } from './components.mjs'
import { RequirementsMode } from './requirements.mjs'
import { BoardMode } from './board.mjs'
import { TestsMode } from './tests.mjs'
import { MapMode } from './map.mjs'
import { PlanMode, buildLineOf, driftNeedsAttention } from './plan.mjs'
import { DocsMode } from './docs.mjs'
import { Drawer } from './dialogs.mjs'

/* ---------- shell ---------- */

// The prototype's hero: one title and one line for each view. The words are the panel's own
// (English), not the prototype's Russian; the structure and the primary action are its.
const HERO = {
  req: ['Requirements', 'What the owner asked for, how it is proven and where it stands.'],
  board: ['Board', 'Every task in flight, the requirements it serves and the runs behind it.'],
  map: ['Design map', 'The pages the design is drawn on; the analysis record may name them in prose.'],
  trace: ['Tests', 'The case library and the measured runs that prove a requirement.'],
  plan: ['Plan', 'The machine plan the state core writes: initiatives, counts and the next step.'],
  docs: ['Documents', 'The document registry and the live pages it names.'],
}

/** One metric of the prototype's strip: a label, its real count and a progress bar. */
function metricCell(label, done, total) {
  const max = Number.isFinite(total) && total > 0 ? total : 0
  const value = Number.isFinite(done) ? done : 0
  return h('div', { className: 'ps-metric' },
    h('dt', { className: 'ps-metric-label' }, label),
    h('dd', { className: 'ps-metric-value' }, value + ' of ' + max),
    h('progress', { max: max === 0 ? 1 : max, value, 'aria-label': label + ': ' + value + ' of ' + max }),
  )
}

/* ---------- page ---------- */

export function sessionsOfWorkspace(workspace) {
  return Array.isArray(workspace?.sessionIds) ? workspace.sessionIds.filter((id) => typeof id === 'string' && id !== '') : []
}

export function pickSession(workspaces, sessionsById) {
  let stored = null
  try {
    stored = sessionStorage.getItem(SESSION_KEY)
  } catch {
    stored = null
  }
  const storedLive = typeof stored === 'string' && stored !== '' && sessionsById?.[stored] !== undefined && (sessionsById[stored]?.retainedBy?.mainView ?? 0) > 0
  if (storedLive) return stored
  const candidates = (Array.isArray(workspaces) ? workspaces : []).filter((workspace) => sessionsOfWorkspace(workspace).length > 0)
    .slice()
    .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')))
  for (const workspace of candidates) {
    const ids = sessionsOfWorkspace(workspace)
    const live = ids.find((id) => (sessionsById?.[id]?.retainedBy?.mainView ?? 0) > 0)
    if (live !== undefined) return live
  }
  if (typeof stored === 'string' && stored !== '' && sessionsById?.[stored] !== undefined) return stored
  return candidates[0] === undefined ? null : sessionsOfWorkspace(candidates[0])[0] ?? null
}

class PanelBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    console.error('[project-state-panel] render failed:', error, info?.componentStack ?? '')
  }
  render() {
    if (this.state.error === null) return this.props.children
    return h('div', { className: 'ps-root', role: 'main', 'aria-label': 'Project state' },
      h('div', { role: 'alert', style: { padding: 16 } },
      h('h1', { className: 'ps-title' }, 'Project state panel failed'),
      h('p', null, 'The projections were not drawn. The error is below and in the browser console.'),
      h('pre', { className: 'ps-pre' }, String(this.state.error?.message ?? this.state.error)),
      ),
    )
  }
}

export function BackIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('path', { d: 'M14.5 5.5 8 12l6.5 6.5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
  )
}

export function SidebarToggleIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M9.5 4.5v15', stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M6 9.5h1.5M6 12h1.5M6 14.5h1.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
  )
}

export function RightColumnIcon({ size = 16 }) {
  return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
    h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M14.5 4.5v15', stroke: 'currentColor', strokeWidth: 1.6 }),
    h('path', { d: 'M6.5 9.5h5M6.5 12.5h5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
  )
}

/**
 * The owner's optimistic status, applied to the panel's one data object.
 *
 * WHY IT IS A PURE HELPER. The status badge is a controlled select: until `data` carries the
 * new status, the browser paints the old one back even though the board and the TASK already
 * changed. The patch therefore runs BEFORE the command, and after a refusal it is undone
 * with the same helper. It touches the index row and the loaded entity, nothing else.
 */
export function applyTaskStatus(data, taskId, status, written = null) {
  if (data === null || typeof data !== 'object') return data
  if (data.phase !== 'ready' && data.phase !== 'refreshing') return data
  if (data.index === null || typeof data.index !== 'object' || !Array.isArray(data.index.tasks)) return data
  // THE BOARD ALREADY ANSWERED WITH THE ROW IT WROTE. Its revision and updatedAt are the
  // same facts a re-read of the projection would return, so the row is patched from the
  // reply instead of reloading 484 rows for one status (REQ-306). A caller that has no
  // reply (the optimistic paint, a restore after a refusal) passes nothing.
  const patch = { status }
  if (written !== null && typeof written === 'object') {
    if (Number.isSafeInteger(written.revision)) patch.revision = written.revision
    if (typeof written.updatedAt === 'string' && written.updatedAt !== '') patch.updatedAt = written.updatedAt
  }
  const tasks = data.index.tasks.map((row) => (row.id === taskId ? { ...row, ...patch } : row))
  const entities = new Map(data.entities)
  const current = entities.get(taskId)
  if (current !== undefined && current.frontmatter !== undefined) {
    entities.set(taskId, { ...current, frontmatter: { ...current.frontmatter, ...patch } })
  }
  return { ...data, index: { ...data.index, tasks }, entities }
}

/**
 * The list behind the first number of the header. It draws the projection's own rows
 * (initiative, requirement, text, createdAt); the age is computed HERE for display only,
 * so unchanged analysis records keep the projection byte-identical.
 */
/**
 * THE DEBT LIST, IN THE WORDS OF CT-DEBT. Debt is the Analysis Record's answer, carried by
 * index.debt: unverified (including the legacy planned), violated, and a deferred
 * requirement whose date has passed; proven, withdrawn, superseded, backlog and a deferral
 * still in the future are not debt. Each row carries the status, the weight and the date,
 * because "still planned" was the wrong explanation of a number that also counts failures.
 */
export function ProjectStatePage(props) {
  const remote = props.remote
  const sessionsById = props.useSessions === undefined ? {} : props.useSessions((snapshot) => snapshot.byId)
  const workspaces = props.useWorkspaces === undefined ? [] : props.useWorkspaces((snapshot) => snapshot.items)
  const sessionId = useMemo(() => pickSession(workspaces, sessionsById), [workspaces, sessionsById])
  const [mode, setModeState] = useState('req')
  const [filter, setFilter] = useState(null)
  // The derived matrix: idle/loading before the first read, ready (or refreshing with the
  // previous rows kept) when complete, unavailable when missing or incomplete.
  const [coverage, setCoverage] = useState({ phase: 'idle' })
  // The machine plan of the Plan screen: one read with the panel, kept while a refresh runs.
  const [plan, setPlan] = useState({ phase: 'idle' })
  // The live-document registry: idle/loading, ready with rows and content, unavailable when
  // state/views/docs.json is missing or incomplete.
  const [docs, setDocs] = useState({ phase: 'idle' })
  const [reloadToken, setReloadToken] = useState(0)
  const [data, setData] = useState({ phase: 'loading' })
  // The previous status a refused write must restore; a ref because the callback cannot
  // read the state it is about to replace.
  const dataRef = useRef(data)
  dataRef.current = data
  const [drawer, setDrawer] = useState(null)
  const [drawerTab, setDrawerTab] = useState('overview')
  // The evidence column belongs to the panel, not to the shell layout: layout has no
  // handle on it, so the panel keeps the show/hide state and the button reflects it.
  const [railOpen, setRailOpen] = useState(false)
  // D4: the view and sort choice lives in the panel memory, not in localStorage.
  const [taskView, setTaskView] = useState('list')
  const [taskSort, setTaskSort] = useState('relevance')
  // VIEW ONLY, like the view and the sort: the owner asked to be able to hide chore tasks;
  // the default keeps the board exactly as before.
  const [hideChores, setHideChores] = useState(false)
  // THE REQUIREMENT CARD (DEC-PANEL-1/2). The card is page-level because the Requirements
  // and Plan screens open the same row; its save goes through the analysis service.
  const [reqCardKey, setReqCardKey] = useState(null)
  const [reqBusy, setReqBusy] = useState(false)
  const [reqNotice, setReqNotice] = useState(null)
  // The element that opened a drawer or a card; closing returns the focus there.
  const returnFocus = useRef(null)
  // THE SHELL'S OWN CONTROLS. The theme follows the prototype's top bar and is stored per
  // browser; the intake sheet is the shell's one owner action and calls the same /analysis
  // intake the requirements screen calls. Both are real controls, not demo switches.
  const [theme, setTheme] = useState('light')
  const [sheet, setSheet] = useState(null)
  const [sheetBusy, setSheetBusy] = useState(false)
  const [sheetNotice, setSheetNotice] = useState(null)
  const [intakeInitiative, setIntakeInitiative] = useState('')
  const [intakeText, setIntakeText] = useState('')
  const [intakeQuote, setIntakeQuote] = useState('')
  const sheetFirst = useRef(null)
  const heroTitle = useRef(null)
  const sawMode = useRef(false)
  // THE HERO TITLE TAKES THE FOCUS ON A VIEW CHANGE, as the prototype does: the old title is
  // gone, and a keyboard reader lands on the new one instead of at the top of the document.
  useEffect(() => {
    if (!sawMode.current) { sawMode.current = true; return }
    if (heroTitle.current !== null && typeof heroTitle.current.focus === 'function') heroTitle.current.focus()
  }, [mode])
  useEffect(() => {
    let stored = null
    try { stored = window.localStorage.getItem('ps-theme') } catch { stored = null }
    setTheme(stored === 'dark' ? 'dark' : 'light')
  }, [])
  useEffect(() => {
    try {
      if (theme === 'dark') document.body.setAttribute('data-ds-dark-theme', '')
      else document.body.removeAttribute('data-ds-dark-theme')
      window.localStorage.setItem('ps-theme', theme)
    } catch { /* a test or a host without storage keeps the default */ }
  }, [theme])
  // ONE ASK PER MOUNT. A workspace with no state/views gets them from the core, which owns
  // the files; a refusal must not turn into a loop, so the ask happens once.
  const generatedOnce = useRef(false)
  useEffect(() => {
    if (sessionId === null || sessionId === undefined || sessionId === '') {
      setData({ phase: 'no-session' })
      return undefined
    }
    const controller = new AbortController()
    // STALE-WHILE-REVALIDATE: paint the last index of this session at once, then replace
    // it with the fresh one. A cold open makes one read; every later open is instant.
    const cached = readCachedIndex(sessionId)
    // The cached paint REPLACES the workspace object too, so it gets the same entity merge
    // as the fresh read below: a drawer that is open while the index refreshes must keep
    // its entity, otherwise its Edit form blanks out on every reload.
    // THE CACHE IS A FIRST-PAINT DEVICE, NOT A REFRESH. Repainting it on every reload put
    // the pre-write status back after the owner changed one (the optimistic patch was
    // overwritten by the cached old index, and the fresh read landed ~1.5 s later - the
    // owner's "nothing changes"). A panel that is already showing data keeps it until the
    // fresh read replaces it.
    if (cached !== null) {
      setData((previous) => (previous.phase === 'ready' || previous.phase === 'refreshing'
        ? previous
        : withLoadedEntities(previous, { ...workspaceFromIndex(cached).workspace, sessionId })))
    }
    setData((previous) => (previous.phase === 'ready' ? { ...previous, phase: 'refreshing' } : { phase: 'loading' }))
    loadWorkspace(remote, sessionId, controller.signal).then(
      (next) => {
        if (controller.signal.aborted) return
        // KEEP THE ENTITY FILES ALREADY READ. A reload replaces the workspace object, and
        // the drawer for an open entity would be left with no frontmatter and no body - the
        // Edit form would blank out right after a save, which is exactly when the owner is
        // looking at it. An entity is an immutable snapshot per read, so keeping the loaded
        // one is safe; re-opening the card re-reads it.
        setData((previous) => withLoadedEntities(previous, next))
        if (next.phase === 'ready') writeCachedIndex(sessionId, next.index)
        // A WORKSPACE WITH NO PROJECTIONS IS NOT A DEAD END. The state core writes
        // state/views; the panel only asks it to (the same /state regenerate the header
        // button sends), then re-reads. Measured 2026-12-07: a project that had analysis
        // records but had never run a state command showed "no projections" forever.
        if (next.phase === 'empty' && generatedOnce.current !== sessionId) {
          generatedOnce.current = sessionId
          runStateCommand(remote, sessionId, { op: 'regenerate' }).then((result) => {
            if (controller.signal.aborted) return
            if (result.ok === true) {
              setReloadToken((value) => value + 1)
              return
            }
            setViewsNote({
              tone: 'bad',
              text: 'The state core did not write the projections: ' + String(result.code ?? 'refused') + (result.message === undefined ? '' : ' — ' + String(result.message)),
              title: 'The panel asked /state regenerate once; the core refused. Nothing was created.',
            })
          }, (error) => {
            if (!controller.signal.aborted) setViewsNote({ tone: 'bad', text: 'The state core could not be asked: ' + errorText(error) })
          })
        }
      },
      (error) => {
        if (!controller.signal.aborted) setData({ phase: 'error', code: 'load_failed', message: errorText(error) })
      },
    )
    return () => controller.abort()
  }, [remote, sessionId, reloadToken])

  // v2 P2: the Design map mode no longer asks designmap for a rendered scene; the page
  // editor loads designmap/pages itself through the same command transport.

  // THE ANALYSIS RECORDS ARE THE REQUIREMENT MODEL (DEC-PANEL-1). The requirements and
  // plan screens need them, as does the map's REQ links.
  //
  // THEY START WITH THE INDEX, NOT AFTER IT. The requirements screen used to wait for the
  // whole projection read and only then start the record reads, so the first row waited for
  // the sum of two phases. Both are independent reads: starting them together makes the
  // first row wait for the slower one. The projection still arrives, and every counter and
  // detail it owns is drawn when it does; the records never replace it.
  //
  // THE LOAD STATE IS NOT A DEPENDENCY. Setting the loading flag inside this effect and
  // listing it here made React run the cleanup (abort the request) and the effect again on
  // the very commit that started the read; the second run returned early on the flag and
  // the aborted promise landed as an empty list. That is the measured "requirements and
  // plan do not load" (owner, live 0.1.69): the records were never read. The effect now
  // depends only on the external facts; an in-flight read is cancelled by a mode/session
  // change, which starts a new one because `analysisLoaded` is still false.
  useEffect(() => {
    const wantsAnalysis = mode === 'map' || mode === 'req' || mode === 'plan'
    if (!wantsAnalysis || typeof sessionId !== 'string' || sessionId === '') return undefined
    if (data.analysisLoaded === true) return undefined
    // A terminal projection state (missing or unreadable index) draws no requirement screen,
    // so there is nothing for the records to fill.
    if (data.phase === 'empty' || data.phase === 'error' || data.phase === 'no-session') return undefined
    let cancelled = false
    const controller = new AbortController()
    loadAnalysis(remote, sessionId, controller.signal).then((result) => {
      if (cancelled) return
      setData((previous) => ({
        ...previous,
        analysis: Array.isArray(result.records) ? result.records : [],
        analysisError: result.error ?? null,
        analysisLoaded: true,
        analysisSession: sessionId,
      }))
    }, (error) => {
      if (!cancelled) setData((previous) => ({ ...previous, analysisLoaded: true, analysis: [], analysisError: errorText(error) }))
    })
    return () => { cancelled = true; controller.abort() }
  }, [mode, sessionId, remote, data.analysisLoaded])

  // THE COVERAGE PROJECTION IS ONE READ WITH THE PANEL, again after Refresh views. Both the
  // Tests & trace matrix and the requirement card draw it, and the card can open from any
  // mode; reading it per card open would repeat the work and could flash a different state.
  // A missing or incomplete projection becomes an explicit unavailable state; it is never
  // drawn as an empty matrix.
  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') {
      setCoverage({ phase: 'unavailable', code: 'no_session', message: 'there is no session workspace' })
      return undefined
    }
    let cancelled = false
    const controller = new AbortController()
    // Keep the ROWS we already have while a re-read runs: a refresh must not flash the
    // matrix away, and the driver waits for a new row, not for a loading line.
    setCoverage((previous) => (previous.phase === 'ready' || previous.phase === 'refreshing'
      ? { ...previous, phase: 'refreshing' }
      : { phase: 'loading' }))
    readJson(remote, sessionId, COVERAGE_PATH, controller.signal).then((result) => {
      if (cancelled) return
      if (result.ok !== true) {
        setCoverage({ phase: 'unavailable', code: result.code ?? 'coverage_unreadable', message: result.message ?? COVERAGE_PATH + ' could not be read' })
        return
      }
      const invalid = validateCoverage(result.value)
      if (invalid !== null) {
        setCoverage({ phase: 'unavailable', code: 'coverage_incomplete', message: invalid })
        return
      }
      setCoverage({ phase: 'ready', value: result.value })
    }, (error) => {
      if (!cancelled) setCoverage({ phase: 'unavailable', code: 'coverage_unreadable', message: errorText(error) })
    })
    return () => { cancelled = true; controller.abort() }
  }, [sessionId, remote, reloadToken])

  // THE MACHINE PLAN IS ONE READ, LIKE THE MATRIX: the Plan screen draws it and nothing else
  // groups requirements. A missing, incomplete or older-schema file becomes an explicit
  // unavailable state, so the screen says "not measured" instead of drawing a smaller plan.
  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') {
      setPlan({ phase: 'unavailable', code: 'no_session', message: 'there is no session workspace' })
      return undefined
    }
    let cancelled = false
    const controller = new AbortController()
    setPlan((previous) => (previous.phase === 'ready' || previous.phase === 'refreshing'
      ? { ...previous, phase: 'refreshing' }
      : { phase: 'loading' }))
    readJson(remote, sessionId, PLAN_PATH, controller.signal).then((result) => {
      if (cancelled) return
      if (result.ok !== true) {
        setPlan({ phase: 'unavailable', code: result.code ?? 'plan_unreadable', message: result.message ?? PLAN_PATH + ' could not be read' })
        return
      }
      const invalid = validatePlan(result.value)
      if (invalid !== null) {
        setPlan({ phase: 'unavailable', code: 'plan_incomplete', message: invalid })
        return
      }
      setPlan({ phase: 'ready', value: result.value })
    }, (error) => {
      if (!cancelled) setPlan({ phase: 'unavailable', code: 'plan_unreadable', message: errorText(error) })
    })
    return () => { cancelled = true; controller.abort() }
  }, [sessionId, remote, reloadToken])

  // THE DOCUMENT REGISTRY IS READ WHEN THE MODE OPENS, then each document once for its
  // size and read-only content. A missing/incomplete registry is a named unavailable state.
  useEffect(() => {
    if (mode !== 'docs') return undefined
    if (typeof sessionId !== 'string' || sessionId === '') {
      setDocs({ phase: 'unavailable', code: 'no_session', message: 'there is no session workspace' })
      return undefined
    }
    let cancelled = false
    const controller = new AbortController()
    setDocs((previous) => (previous.phase === 'ready' || previous.phase === 'refreshing'
      ? { ...previous, phase: 'refreshing' }
      : { phase: 'loading' }))
    readJson(remote, sessionId, DOCS_PATH, controller.signal).then(async (result) => {
      if (cancelled) return
      if (result.ok !== true) {
        setDocs({ phase: 'unavailable', code: result.code ?? 'docs_unreadable', message: result.message ?? DOCS_PATH + ' could not be read' })
        return
      }
      const value = result.value
      if (value === null || typeof value !== 'object' || value.complete !== true) {
        setDocs({ phase: 'unavailable', code: 'docs_incomplete', message: 'the document registry is marked incomplete or lacks complete: true' })
        return
      }
      if (!Array.isArray(value.rows)) {
        setDocs({ phase: 'unavailable', code: 'docs_incomplete', message: 'the registry has no rows array' })
        return
      }
      const rows = await Promise.all(value.rows.map(async (row) => {
        const path = String(row?.path ?? '')
        if (path === '') return { ...row, path, content: null, size: null, readError: { code: 'docs_row_invalid', message: 'registry row without a path' } }
        const read = await readText(remote, sessionId, path, controller.signal)
        if (read.ok !== true) return { ...row, path, content: null, size: null, readError: { code: read.code ?? 'read_failed', message: read.message ?? 'document not read' } }
        const size = typeof TextEncoder === 'function' ? new TextEncoder().encode(read.text).length : read.text.length
        return { ...row, path, content: read.text, size, readError: null }
      }))
      if (!cancelled) setDocs({ phase: 'ready', rows, problems: Array.isArray(value.problems) ? value.problems : [], generatedAt: value.generatedAt })
    }, (error) => {
      if (!cancelled) setDocs({ phase: 'unavailable', code: 'docs_unreadable', message: errorText(error) })
    })
    return () => { cancelled = true; controller.abort() }
  }, [mode, sessionId, remote, reloadToken])

  const analysisLinks = useMemo(() => (data.phase === 'ready' ? buildAnalysisLinks(data.analysis ?? [], data.entities) : null), [data])

  // THE ROWS THE REQUIREMENTS AND PLAN SCREENS DRAW, from the analysis records the panel
  // read plus the projection's debt list. No second counter: membership comes from the
  // projection, the fields come from the record.
  const requirementRows = useMemo(() => (data.phase === 'ready' ? analysisRequirementRows(data) : []), [data])
  const requirementRowByKey = useMemo(() => new Map(requirementRows.map((row) => [row.key, row])), [requirementRows])
  const openRequirementCard = useCallback((key) => {
    setReqNotice(null)
    setReqCardKey(key)
  }, [])
  /* MANUAL CONTROL (MC-1..MC-4). One handler per form: it sends the service's own op,
     quotes the refusal, and re-reads the record after a successful write - the owner
     asked to see the result there, not after a page reload. */
  const createRequirementFromForm = useCallback(async (draft) => {
    const initiative = String(draft?.initiative ?? '')
    const record = (dataRef.current?.analysis ?? []).find((entry) => String(entry?.id ?? '') === initiative)
    if (record === undefined) return { ok: false, code: 'record_missing', message: 'the analysis record ' + initiative + ' is not loaded' }
    const result = await createRequirement(remote, sessionId, record, draft)
    if (result.ok === true) { setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const createInitiativeFromForm = useCallback(async (draft) => {
    const result = await createInitiative(remote, sessionId, draft)
    if (result.ok === true) { setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const retireRequirementFromCard = useCallback(async (row, reason) => {
    const result = await retireRequirement(remote, sessionId, row?.record, row?.id, reason)
    if (result.ok === true) { setReqCardKey(null); setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const acceptRunFromCard = useCallback(async (row, run) => {
    const result = await acceptRequirementRun(remote, sessionId, { initiative: row?.record?.id, expectedRev: row?.record?.rev, requirementId: row?.id, taskId: run?.taskId, caseId: run?.caseId, runId: run?.runId })
    if (result.ok === true) { setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const decideRequirementFromCard = useCallback(async (row, decision) => {
    const result = await decideRequirement(remote, sessionId, { initiative: row?.record?.id, expectedRev: row?.record?.rev, requirementId: row?.id, status: decision?.status, reason: decision?.reason, ownerQuote: decision?.ownerQuote, expiresAt: decision?.expiresAt })
    if (result.ok === true) { setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const removeRequirementFromCard = useCallback(async (row, reason) => {
    const result = await removeRequirement(remote, sessionId, { initiative: row?.record?.id, expectedRev: row?.record?.rev, requirementId: row?.id, reason })
    if (result.ok === true) { setReqCardKey(null); setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null })); setReloadToken((value) => value + 1) }
    return result
  }, [remote, sessionId])

  const saveRequirement = useCallback(async (row, changes) => {
    if (reqBusy) return { ok: false, code: 'busy', message: 'the previous save is still running' }
    setReqBusy(true)
    setReqNotice(null)
    const requirements = requirementsAfterEdit(row.record, row.id, changes)
    const result = await editAnalysisRequirement(remote, sessionId, { initiative: row.initiative, expectedRev: row.record.rev, requirements })
    setReqBusy(false)
    if (result.ok === true) {
      setReqCardKey(null)
      // The record is the source: re-read it. The views were regenerated by the service's
      // mirror, so the index reload brings the new debt count with the same save.
      setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null }))
      setReloadToken((value) => value + 1)
      setReqNotice({ code: null, message: 'Requirement ' + row.id + ' saved in ' + row.initiative + '.' })
      try { window.dispatchEvent(new CustomEvent(STATE_CHANGED_EVENT)) } catch { /* no window in a test */ }
    } else {
      setReqNotice({ code: result.code ?? null, message: result.message ?? 'the change was refused' })
    }
    return result
  }, [remote, sessionId, reqBusy])

  const intakeRequirement = useCallback(async (op) => {
    if (reqBusy) return { ok: false, code: 'busy', message: 'the previous write is still running' }
    setReqBusy(true)
    setReqNotice(null)
    const result = await runAnalysisIntake(remote, sessionId, op)
    setReqBusy(false)
    if (result.ok === true) {
      setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null }))
      setReloadToken((value) => value + 1)
      setReqNotice({ code: null, message: 'Requirement draft created in ' + String(op.initiative) + '.' })
    } else {
      setReqNotice({ code: result.code ?? null, message: result.message ?? 'requirement intake refused' })
    }
    return result
  }, [remote, sessionId, reqBusy])

  // THE SHELL'S OWNER ACTION: the intake sheet posts the same /analysis intake the requirement
  // screen posts, so the quote, the draft and the refusal are the service's, not a copy.
  const openIntake = useCallback(() => {
    const records = Array.isArray(dataRef.current?.analysis) ? dataRef.current.analysis : []
    const first = records.find((record) => typeof record?.id === 'string' && record.id !== '')
    setSheetNotice(null)
    setIntakeInitiative(first === undefined ? '' : first.id)
    setIntakeText('')
    setIntakeQuote('')
    setSheet('intake')
  }, [])
  const closeSheet = useCallback(() => {
    if (sheetBusy) return
    setSheet(null)
    setSheetNotice(null)
  }, [sheetBusy])
  const submitIntake = useCallback(async (event) => {
    if (event !== undefined && typeof event.preventDefault === 'function') event.preventDefault()
    if (sheetBusy) return
    if (intakeInitiative === '' || intakeQuote.trim() === '' || intakeText.trim() === '') {
      setSheetNotice({ code: 'intake_fields_required', message: 'Choose the initiative and write the owner quote and the message.' })
      return
    }
    setSheetBusy(true)
    setSheetNotice(null)
    const result = await intakeRequirement(intakeDraftRequest({ initiative: intakeInitiative, text: intakeText, quote: intakeQuote }))
    setSheetBusy(false)
    if (result !== undefined && result.ok === true) {
      setSheet(null)
      setIntakeText('')
      setIntakeQuote('')
    } else {
      setSheetNotice({ code: result?.code ?? null, message: result?.message ?? 'requirement intake refused' })
    }
  }, [sheetBusy, intakeInitiative, intakeQuote, intakeText, intakeRequirement])
  // ESC CLOSES THE SHEET and the first field takes the focus when it opens, as the prototype's
  // dialog does; the buttons remain the keyboard path when a browser suppresses Escape.
  useEffect(() => {
    if (sheet === null) return undefined
    const onKeyDown = (event) => { if (event.key === 'Escape') closeSheet() }
    document.addEventListener('keydown', onKeyDown)
    if (sheetFirst.current !== null && typeof sheetFirst.current.focus === 'function') sheetFirst.current.focus()
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [sheet, closeSheet])

  const confirmDraft = useCallback(async (row) => {
    if (reqBusy) return { ok: false, code: 'busy', message: 'the previous write is still running' }
    setReqBusy(true)
    setReqNotice(null)
    const result = await runAnalysisIntake(remote, sessionId, intakeConfirmRequest({ initiative: row.initiative, id: row.id }))
    setReqBusy(false)
    if (result.ok === true) {
      setData((previous) => ({ ...previous, analysis: [], analysisLoaded: false, analysisSession: null }))
      setReloadToken((value) => value + 1)
      setReqNotice({ code: null, message: 'Draft ' + row.id + ' confirmed.' })
    } else {
      setReqNotice({ code: result.code ?? null, message: result.message ?? 'confirmation refused' })
    }
    return result
  }, [remote, sessionId, reqBusy])

  const startWork = useCallback(async (row, form) => {
    if (reqBusy) return { ok: false, code: 'busy', message: 'the previous write is still running' }
    setReqBusy(true)
    setReqNotice(null)
    const result = await startRequirementWork(remote, sessionId, row, form)
    setReqBusy(false)
    if (result.ok === true) {
      setReloadToken((value) => value + 1)
      setReqNotice({ code: null, message: 'Task ' + String(result.payload?.task?.id ?? '') + ' created and linked to ' + String(row.reqId ?? row.id) + '.' })
    } else {
      setReqNotice({ code: result.code ?? null, message: result.message ?? 'the task could not be created' })
    }
    return result
  }, [remote, sessionId, reqBusy])

  const setMode = useCallback((next) => {
    setModeState(next)
  }, [])

  const openMode = useCallback((nextMode, reqId) => {
    if (typeof reqId === 'string' && reqId !== '') setFilter(reqId)
    setModeState(nextMode)
  }, [])

  const openEntity = useCallback((id) => {
    const kind = kindOfId(id)
    returnFocus.current = document.activeElement
    setDrawer({ kind, id })
    setDrawerTab('overview')
    setRailOpen(true)
    if (kind === 'req') setFilter(id)
    // The card is drawn from index.json; the BODY is one file, fetched only now.
    if (typeof sessionId !== 'string' || sessionId === '') return
    loadEntity(remote, sessionId, id, kind).then((entity) => {
      if (entity === undefined) return
      setData((previous) => {
        if (previous.phase !== 'ready' && previous.phase !== 'refreshing') return previous
        const entities = new Map(previous.entities)
        const current = entities.get(id)
        entities.set(id, entity.error === undefined ? entity : { ...current, error: entity.error })
        return { ...previous, entities }
      })
    }).catch(() => {})
  }, [remote, sessionId])


  const closeDrawer = useCallback(() => {
    setDrawer(null)
    const target = returnFocus.current
    if (target !== null && typeof target.focus === 'function') window.setTimeout(() => target.focus(), 0)
  }, [])

  const clearFilter = useCallback(() => setFilter(null), [])

  // OPENING A SUBAGENT'S CONVERSATION IS NAVIGATION, not a write: the shell service does
  // it, and the panel only names the exact session id the TASK recorded. A composition
  // without the service keeps the card and says Open is unavailable.
  const openSession = useCallback((id) => {
    const navigate = props.uiWorkspace?.openSession
    if (typeof navigate !== 'function' || typeof id !== 'string' || id === '') return
    try {
      navigate.call(props.uiWorkspace, id)
    } catch (error) {
      console.error('[project-state-panel] could not open session', id, error)
    }
  }, [props.uiWorkspace])

  // THE OWNER'S STATUS WRITE. One write in the whole panel: the task status goes through the
  // board (which owns the row), the mirror moves the TASK and the projections, and the
  // panel re-reads index.json. A refusal is quoted with its code, never swallowed.
  const [statusNotice, setStatusNotice] = useState(null)
  // THE VIEWS REFRESH. The answer names the state in one line: fresh, or how many journal
  // events the views were behind, and when they were generated.
  const [viewsBusy, setViewsBusy] = useState(false)
  const [viewsNote, setViewsNote] = useState(null)
  const [statusBusy, setStatusBusy] = useState(null)
  // THE ROWS THE OWNER CHANGED, pinned where they were drawn: the board must not re-sort a
  // row out from under the cursor while the request runs. A new sort, view, filter or a
  // fresh panel drops the pins and lets the board settle into its own order.
  const [statusPinned, setStatusPinned] = useState(null)
  const pinRow = useCallback((taskId) => {
    setStatusPinned((previous) => {
      const next = new Set(previous === null ? [] : previous)
      next.add(taskId)
      return next
    })
  }, [])
  const unpinRows = useCallback(() => setStatusPinned(null), [])
  useEffect(() => {
    // A REFUSAL STAYS. An error that erased itself after nine seconds left the owner with
    // one unannounced flash ("no revision" reached nobody); it now stays until the next
    // status action, while a success notice still clears.
    if (statusNotice === null || statusNotice.tone === 'bad') return undefined
    const timer = setTimeout(() => setStatusNotice(null), 9000)
    return () => clearTimeout(timer)
  }, [statusNotice])
  const refreshViews = useCallback(() => {
    if (typeof sessionId !== 'string' || sessionId === '') return
    setViewsBusy(true)
    runStateCommand(remote, sessionId, { op: 'regenerate' }).then(
      (result) => {
        setViewsBusy(false)
        if (result.ok !== true) {
          setViewsNote({ text: 'views not refreshed: ' + (result.code ?? 'refused'), title: result.message ?? '' })
          setStatusNotice({ tone: 'bad', code: result.code ?? null, message: 'the views were not regenerated: ' + (result.message ?? result.code ?? 'refused') })
          return
        }
        const payload = result.payload ?? {}
        const generated = typeof payload.generatedAt === 'string' ? payload.generatedAt : ''
        const when = generated === '' ? '' : ' · generated ' + generated
        const lag = typeof payload.lag === 'number' ? payload.lag : 0
        const files = Array.isArray(payload.files) ? payload.files.length : 0
        const plural = (n, one, few, many) => {
          const mod10 = n % 10
          const mod100 = n % 100
          if (mod10 === 1 && mod100 !== 11) return one
          if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
          return many
        }
        const text = payload.fresh === true
          ? 'views are fresh: no new journal events' + when
          : 'views refreshed: ' + files + ' file' + (files === 1 ? '' : 's')
            + (lag > 0 ? ', ' + lag + ' journal event' + (lag === 1 ? '' : 's') + ' behind' : ', up to date') + when
        setViewsNote({ text, title: Array.isArray(payload.files) ? payload.files.join(', ') : '' })
        setStatusNotice({ tone: 'ok', code: null, message: text })
        // THE OWNER ASKED FOR THIS: the pins that held changed rows in place are dropped
        // and the fresh projections decide the order, so a closed task finally moves.
        unpinRows()
        // ONE RE-READ: index.json, the requirement mirror the other screens link to.
        // tab is the open one (their effect is keyed on the same token and the tab).
        setReloadToken((value) => value + 1)
      },
      (error) => {
        setViewsBusy(false)
        setViewsNote({ text: 'views not refreshed: the command did not answer', title: errorText(error) })
        setStatusNotice({ tone: 'bad', code: 'views_refresh_failed', message: errorText(error) })
      },
    )
  }, [remote, sessionId, unpinRows])

  const changeStatus = useCallback((taskId, status, reason = '') => {
    if (typeof sessionId !== 'string' || sessionId === '') return
    const before = (dataRef.current?.index?.tasks ?? []).find((row) => row.id === taskId)?.status
    // OPTIMISTIC FIRST. The badge is a controlled select: it paints the old value until the
    // data object carries the new one, and the command's round trip (board write, TASK
    // mirror, projections) is long enough for "nothing changed" to be what the owner sees.
    // The write is confirmed below; a refusal restores the previous status.
    pinRow(taskId)
    setData((previous) => applyTaskStatus(previous, taskId, status))
    setStatusBusy(taskId)
    setStatusNotice(null)
    changeTaskStatus(remote, sessionId, { taskId, status, reason }).then(
      (result) => {
        setStatusBusy(null)
        if (result.ok !== true) {
          if (typeof before === 'string' && before !== '') {
            setData((previous) => applyTaskStatus(previous, taskId, before))
          }
          setStatusNotice({ tone: 'bad', code: result.code, message: result.message ?? 'the status change was refused' })
          // A stale revision stays a refusal: the next attempt reads the TASK and the board
          // row again before it writes, so the panel heals on the next click instead of
          // re-reading the projections behind the owner's back.
          return
        }
        // The board answered with the row it wrote and the command mirrored it before
        // answering; keep the optimistic value (the controlled select must not flicker) and
        // settle the row from that reply. NO RE-READ AT ALL while the panel is open: the
        // reply carries the row, and a reload would re-sort the list under the owner's
        // cursor for a status it already shows. Movement and fresh projections belong to
        // the Refresh views button or to the next open of the panel.
        const written = result.payload !== null && typeof result.payload === 'object' ? result.payload.task ?? null : null
        setData((previous) => applyTaskStatus(previous, taskId, status, written))
        // NO AUTOMATIC CONFIRMATION. The row itself is the answer: the select shows the new
        // value and the row stays where it was. A green notice on every change was the
        // noise the owner objected to; refusals still speak, because silence there would
        // hide a status that did not happen.
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(new CustomEvent(STATE_CHANGED_EVENT))
        }
      },
      (error) => {
        setStatusBusy(null)
        if (typeof before === 'string' && before !== '') {
          setData((previous) => applyTaskStatus(previous, taskId, before))
        }
        setStatusNotice({ tone: 'bad', code: 'status_change_failed', message: errorText(error) })
      },
    )
  }, [remote, sessionId])

  // THE OWNER'S HAND EDIT. Save and release go through the same `/state` command, and the
  // file is read back afterwards, so the form shows what the core wrote rather than what the
  // panel sent. A refusal keeps its code (`revision_conflict`, `status_invalid`,
  // `field_not_editable`); a stale revision re-reads the index so the next try is fresh.
  const [entityNotice, setEntityNotice] = useState(null)
  const [entityBusy, setEntityBusy] = useState(false)
  useEffect(() => {
    if (entityNotice === null) return undefined
    const timer = setTimeout(() => setEntityNotice(null), 9000)
    return () => clearTimeout(timer)
  }, [entityNotice])
  const saveEntityFields = useCallback((id, kind, expectedRevision, patch, release) => {
    if (typeof sessionId !== 'string' || sessionId === '') return
    setEntityBusy(true)
    setEntityNotice(null)
    editStateEntity(remote, sessionId, { id, kind, expectedRevision, patch, release }).then(
      (result) => {
        setEntityBusy(false)
        // A REFUSED EDIT RE-READS THE ENTITY, not the whole index: the form is what was
        // stale (a mirror moved the revision), and a full reload would blank the open drawer.
        const refresh = () => {
          loadEntity(remote, sessionId, id, kind).then((fresh) => {
            if (fresh === undefined || fresh.error !== undefined) return
            setData((previous) => {
              if (previous.phase !== 'ready' && previous.phase !== 'refreshing') return previous
              const entities = new Map(previous.entities)
              entities.set(id, fresh)
              return { ...previous, entities }
            })
          }).catch(() => {})
        }
        if (result.ok !== true) {
          setEntityNotice({ tone: 'bad', message: `${result.code ?? 'refused'}: ${result.message ?? 'the edit was refused'}` })
          if (result.code === 'revision_conflict' || result.code === 'not_found') refresh()
          return
        }
        const saved = result.payload ?? {}
        const mine = Array.isArray(saved.manualFields) ? saved.manualFields : []
        const released = Array.isArray(release) && release.length > 0
        setEntityNotice({
          tone: 'ok',
          message: released
            ? `${id}: ${release.join(', ')} returned to the source; revision ${saved.revision}`
            : `${id} saved at revision ${saved.revision}${mine.length === 0 ? '' : `; yours now: ${mine.join(', ')}`}`,
        })
        // A status edited by hand moves the same counters: the header re-reads at once.
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
          window.dispatchEvent(new CustomEvent(STATE_CHANGED_EVENT))
        }
        // SETTLE THE PANEL IN PLACE: the entity from disk plus the index row it affects
        // (title, status, revision, updatedAt). No index reload - a reload replaces the
        // workspace object and the open drawer with it, which blanked the form the owner
        // had just saved. The next natural paint re-reads everything anyway.
        loadEntity(remote, sessionId, id, kind).then((fresh) => {
          if (fresh === undefined || fresh.error !== undefined) return
          setData((previous) => {
            if (previous.phase !== 'ready' && previous.phase !== 'refreshing') return previous
            const entities = new Map(previous.entities)
            entities.set(id, fresh)
            const fm = fresh.frontmatter ?? {}
            const patchRow = (rows) => rows.map((row) => (row.id === id
              ? { ...row, ...(fm.title === undefined ? {} : { title: fm.title }), ...(fm.status === undefined ? {} : { status: fm.status }), ...(fm.revision === undefined ? {} : { revision: fm.revision }), ...(fm.updatedAt === undefined ? {} : { updatedAt: fm.updatedAt }), ...(Array.isArray(fm.reqIds) ? { reqIds: fm.reqIds } : {}) }
              : row))
            return {
              ...previous,
              index: {
                ...previous.index,
                reqs: patchRow(previous.index.reqs),
                tasks: patchRow(previous.index.tasks),
                tests: patchRow(previous.index.tests),
              },
              entities,
            }
          })
        }).catch(() => {})
      },
      (error) => {
        setEntityBusy(false)
        setEntityNotice({ tone: 'bad', message: errorText(error) })
      },
    )
  }, [remote, sessionId])
  const releaseEntityField = useCallback((id, kind, expectedRevision, field) => {
    saveEntityFields(id, kind, expectedRevision, {}, [field])
  }, [saveEntityFields])

  const onModeKeyDown = (event) => {
    // The mode list is a VERTICAL tablist in the Night desk shell; keep the horizontal
    // arrows working for muscle memory, but Up/Down is the pattern the orientation promises.
    const order = ['req', 'board', 'map', 'trace', 'plan', 'docs']
    const index = order.indexOf(mode)
    const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : event.key === 'ArrowUp' || event.key === 'ArrowLeft' ? -1 : 0
    if (delta !== 0) {
      event.preventDefault()
      const next = order[(index + delta + order.length) % order.length]
      setMode(next)
      const element = document.getElementById(`ps-tab-${next}`)
      if (element !== null) element.focus()
    }
  }

  if (data.phase === 'no-session') {
    return h('div', { className: 'ps-root', role: 'main', 'aria-label': 'Project state' },
      h('style', null, CSS),
      h('div', { className: 'ps-top' },
        h('button', { type: 'button', className: 'ps-btn icon ps-back', onClick: () => props.layout.selectPanel(null), title: 'Back to chat', 'aria-label': 'Back to chat' }, h(BackIcon, { size: 16 })),
        h('h1', { className: 'ps-title' }, 'Project state')),
      h('div', { className: 'ps-main' },
        h(Empty, { title: 'Open a live conversation' }, h('p', null, 'The panel reads the projections of the workspace the conversation belongs to. There is no live conversation to anchor that workspace.')),
      ),
    )
  }

  const ready = data.phase === 'ready' || data.phase === 'refreshing'
  const index = ready ? data.index : null
  const counts = index === null ? null : {
    // The Analysis Record's number, carried by the projection; absent when the workspace
    // does not mount that plugin, and then the header shows no DEBT counter at all.
    debt: index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count) ? index.debt.count : null,
    drift: index.drift ?? null,
    rebrief: index.tasks.filter((task) => task?.status === 'needs-rebrief').length,
    req: index.reqs.length,
    task: index.tasks.length,
    test: index.tests.length,
    decision: index.decisions.length,
  }
  // THE PROTOTYPE'S METRIC STRIP, FROM THE REAL PROJECTION: proven requirements, unfinished
  // tasks and verified cases. Zero is a number the index carries, not a placeholder.
  const provenRequirements = index === null ? 0 : index.reqs.filter((row) => row.status === 'proven').length
  const unfinishedTasks = index === null ? 0 : index.tasks.filter((row) => row.status !== 'done' && row.status !== 'cancelled').length
  const verifiedTests = index === null ? 0 : index.tests.filter((row) => row.status === 'verified').length
  const generatedAtLabel = index === null || typeof index.generatedAt !== 'string' || index.generatedAt === '' ? 'unknown time' : index.generatedAt
  // The intake sheet chooses among the analysis records the page already loaded; it never invents one.
  const analysisRecords = ready && Array.isArray(data.analysis) ? data.analysis.filter((record) => typeof record?.id === 'string' && record.id !== '') : []
  const filteredTasks = index === null || filter === null ? null : index.tasks.filter((task) => requirementIdsOf(task, data.entities?.get?.(task.id)?.frontmatter).includes(filter)).length
  const filteredTests = index === null || filter === null ? null : index.tests.filter((test) => test.reqId === filter).length

  const MODE_COLOR = { req: TYPE_COLOR.req, plan: TYPE_COLOR.evidence, board: TYPE_COLOR.task, map: TYPE_COLOR.node, trace: TYPE_COLOR.test, docs: '#94A3B8' }
  const modeButton = (id, label) => h('button', {
    id: `ps-tab-${id}`,
    type: 'button',
    role: 'tab',
    'aria-selected': mode === id,
    'aria-controls': 'ps-panel',
    className: 'ps-mode',
    style: { '--ps-type': MODE_COLOR[id] },
    onClick: () => setMode(id),
    onKeyDown: onModeKeyDown,
    tabIndex: mode === id ? 0 : -1,
  }, label)

  const filterEntity = filter === null ? null : data.entities.get(filter)
  const filterTitle = filter === null ? '' : titleOf(filterEntity, filter)

  return h('div', { className: 'ps-root', role: 'main', 'aria-label': 'Project state' },
    h('style', null, CSS),
    // THE ANNOUNCEMENT, not the visible notice. A live region created together with its
    // text is not reliably announced (MDN: establish the region first, start empty), and
    // the refusal used to arrive as a notice nobody heard. This one is in the first paint
    // and only its text changes; the visible .ps-notice stays for the eye.
    h('p', { className: 'ps-visually-hidden', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
      statusNotice !== null
        ? `${statusNotice.code === null || statusNotice.code === undefined ? '' : `${statusNotice.code}: `}${statusNotice.message}`
        : (entityNotice !== null && entityNotice !== undefined
          ? entityNotice.message
          // THE SAVE CONFIRMATION RIDES THE SAME ANNOUNCER: a live region created together with
          // its text (the visible .ps-notice) is not reliably read, so the owner's requirement
          // save uses the region that exists from the first paint. The visible node stays for
          // the eye; this one is the screen reader's copy, and no second visible message is drawn.
          : (reqNotice !== null && reqNotice !== undefined
            ? `${reqNotice.code === null || reqNotice.code === undefined ? '' : `${reqNotice.code}: `}${reqNotice.message}`
            : '')),
    ),
    h('div', { className: 'ps-top' },
      h('button', { type: 'button', className: 'ps-btn icon ps-back', onClick: () => props.layout.selectPanel(null), title: 'Back to chat', 'aria-label': 'Back to chat' }, h(BackIcon, { size: 16 })),
      h('span', { className: 'ps-appname' }, 'Project state'),
      h('label', { className: 'ps-field ps-theme' },
        h('span', null, 'Theme'),
        h('select', {
          value: theme,
          'aria-label': 'Theme',
          onChange: (event) => setTheme(event.target.value === 'dark' ? 'dark' : 'light'),
        },
          h('option', { value: 'light' }, 'Light'),
          h('option', { value: 'dark' }, 'Dark'),
        ),
      ),
      h('span', { className: 'ps-spacer' }),
      // A BADGE ONLY WHEN IT HAS NEWS. The corner used to carry the build line, the count of
      // tasks waiting for a new brief and the projection's version whether or not any of them
      // changed; the owner read that as decoration. The build line appears only when the
      // running server differs from what is installed, and the board shows its own needs.
      driftNeedsAttention(index?.drift) ? h('span', {
        className: 'ps-count attention',
        title: buildLineOf(index.drift),
        'aria-label': buildLineOf(index.drift),
      }, h('span', { className: 'ps-dot', 'aria-hidden': 'true' }), buildLineOf(index.drift)) : null,
      // THE RAIL BUTTON EXISTS ONLY WHILE A RAIL EXISTS: a control that toggles nothing is a
      // dead end, and the drawer already has its own close button.
      drawer === null
        ? null
        : h('button', {
            type: 'button',
            className: 'ps-btn icon',
            'aria-pressed': !railOpen,
            'aria-controls': 'ps-rail',
            title: railOpen ? 'Hide the detail column' : 'Show the detail column',
            'aria-label': railOpen ? 'Hide the detail column' : 'Show the detail column',
            onClick: () => setRailOpen((value) => !value),
          }, h(RightColumnIcon, { size: 16 })),
      // ONE REFRESH BUTTON, NOT TWO. It runs the state core's own command (the same transport
      // the status write and the Edit tab use), reports what came back, and then re-reads each
      // view ONCE, then re-read the index and the analysis records the plan groups.
      h('button', {
        type: 'button',
        className: 'ps-btn small',
        onClick: refreshViews,
        disabled: viewsBusy || data.phase === 'loading',
        title: 'Regenerate the generated views from the entities and the journal, then re-read them',
      }, viewsBusy ? 'Refreshing…' : 'Refresh views'),
      viewsNote === null ? null : h('span', { className: 'ps-meta', title: viewsNote.title }, viewsNote.text),
    ),
    filter === null ? null : h('div', { className: 'ps-filterbar', role: 'status' },
      h(TypeChip, { kind: 'req', id: filter, static: true }),
      h('b', null, 'filters the other modes'),
      filteredTasks === null ? null : h('span', { className: 'ps-meta' }, `${filteredTasks} task${filteredTasks === 1 ? '' : 's'} · ${filteredTests} test${filteredTests === 1 ? '' : 's'}`),
      h('span', { className: 'ps-spacer' }),
      h('button', { type: 'button', className: 'ps-btn small', onClick: clearFilter, title: 'Show every mode without the requirement filter' }, 'Clear filter'),
    ),
    !ready && data.phase === 'loading' ? h('div', { className: 'ps-main' }, h('p', { className: 'ps-loading' }, 'Reading state/views/index.json…')) : null,
    data.phase === 'empty' ? h('div', { className: 'ps-main' },
      h(Empty, { title: 'This workspace has no generated projections yet' },
        h('p', null, 'The state core writes ', h('code', null, 'state/views/index.json'), '. The panel asks it to and then reads the answer: the ask runs once when the panel opens, and this button runs it again.'),
        h('p', null, 'Requirements, Board and Tests stay empty until the core has written the projections. The Design map reads its own pages and does not depend on them.'),
        h('p', null, h('button', {
          type: 'button',
          className: 'ps-btn small',
          disabled: viewsBusy,
          onClick: refreshViews,
          title: 'Ask the state core to write state/views for this workspace, then re-read them',
        }, viewsBusy ? 'Generating…' : 'Generate projections')),
      ),
    ) : null,
    data.phase === 'error' ? h('div', { className: 'ps-main' },
      h(Alert, { code: data.code }, data.message),
      h('p', { className: 'ps-muted' }, 'The panel shows the named failure instead of guessing. Reload after the projections are regenerated.'),
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setReloadToken((value) => value + 1) }, 'Reload'),
    ) : null,
    ready ? h('div', { className: railOpen && drawer !== null ? 'ps-shell' : 'ps-shell ps-no-rail' },
      h('nav', { className: 'ps-nav', 'aria-label': 'Project state modes' },
        h('div', { className: 'ps-brand' },
          h('span', { className: 'mark', 'aria-hidden': 'true' }, 'DS'),
          h('div', null, h('strong', null, 'DSH kit'), h('small', null, 'State panel')),
        ),
        h('p', { className: 'ps-kicker ps-navlabel' }, 'Project'),
        h('div', { className: 'ps-modes', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Project state modes' },
          modeButton('req', 'Requirements'),
          modeButton('board', 'Board'),
          modeButton('map', 'Design map'),
          modeButton('trace', 'Tests'),
          modeButton('plan', 'Plan'),
          modeButton('docs', 'Documents'),
        ),
        // THE FILTER LIVES WITH THE SELECTION, not in a panel of its own: it appears only
        // while one requirement is selected, and the bar above the content repeats it.
        filter === null
          ? null
          : h('div', { className: 'ps-navfilter' },
              h(TypeChip, { kind: 'req', id: filter, static: true }),
              h('p', { className: 't' }, filterTitle),
              h('span', { className: 'ps-meta' }, `${filteredTasks} task${filteredTasks === 1 ? '' : 's'} · ${filteredTests} test${filteredTests === 1 ? '' : 's'}`),
              h('button', { type: 'button', className: 'ps-btn small', onClick: clearFilter, style: { marginTop: 7 } }, 'Clear filter'),
            ),
        // THE MUTATION LINE IS THE SUITE'S STRENGTH AS A NUMBER (EX-4): how many cases were
        // measured against a break, and how many stayed green on it. It reads index.mutation,
        // which the core derives from the stored case_mutate measurements; a workspace whose
        // projection carries no mutation answer says "not measured" instead of a zero that
        // would look like a passing suite.
        index === null
          ? null
          : h('div', { className: 'ps-navfoot' },
              h('p', {
                className: index.mutation !== undefined && index.mutation !== null && index.mutation.missed > 0 ? 'ps-navcounts attention' : 'ps-navcounts',
                title: 'Cases measured against a break (case_mutate) and cases that stayed green on it',
              }, 'Mutation: ' + (index.mutation === undefined || index.mutation === null
                ? 'not measured'
                : String(index.mutation.measured) + ' measured, ' + String(index.mutation.missed) + ' not catching')),
            ),
      ),
      h('section', {
        className: mode === 'map' ? 'ps-main ps-main-map' : 'ps-main',
        id: 'ps-panel',
        role: 'tabpanel',
        'aria-labelledby': `ps-tab-${mode}`,
        // THE PLAN TAB HOLDS NO CONTROL, AND THIS SECTION IS THE SCROLLER. A scrollable
        // region with nothing focusable cannot be scrolled from the keyboard; the plan (a
        // table, two lists, no buttons) is exactly that, so the panel itself takes the tab
        // stop there and answers the arrow keys (axe: scrollable-region-focusable). The other
        // tabs keep their own controls as the stop.
        tabIndex: mode === 'plan' ? 0 : undefined,
      },
        statusNotice === null
          ? null
          : h('div', { className: `ps-notice ps-toast ${statusNotice.tone}` },
              statusNotice.code === null || statusNotice.code === undefined ? null : h('code', null, `${statusNotice.code}: `),
              statusNotice.message,
            ),
        data.issues !== undefined && data.issues.length > 0 ? h('div', { className: 'ps-warnline', role: 'status' }, `Entity metadata issues: ${data.issues.join('; ')}`) : null,
        // THE PROTOTYPE'S SHELL: the hero (a title, one line and one real owner action), the
        // state strip and the metric strip. The action is the intake sheet; it posts /analysis,
        // not a simulated run. The hero title is the focus target on a view change.
        h('div', { className: 'ps-hero' },
          h('div', null,
            h('h1', { id: 'ps-view-title', ref: heroTitle, tabIndex: -1 }, HERO[mode][0]),
            h('p', null, HERO[mode][1]),
          ),
          mode === 'req'
            ? h('div', { className: 'ps-hero-actions' },
                h('button', { type: 'button', className: 'ps-btn primary', onClick: openIntake }, 'Add requirement'),
              )
            : null,
        ),
        h('div', { className: 'ps-state-strip' },
          h('span', { className: 'ps-dot', 'aria-hidden': 'true' }),
          h('span', null, 'Live projections · updated ' + generatedAtLabel + ' · event ' + String(index === null ? 'unknown' : index.lastSeq ?? 'unknown')),
          driftNeedsAttention(index?.drift) ? h('span', { className: 'ps-badge warn' }, buildLineOf(index.drift)) : null,
        ),
        h('dl', { className: 'ps-metrics', 'aria-label': 'Project progress' },
          metricCell('Requirements proven', provenRequirements, index === null ? 0 : index.reqs.length),
          metricCell('Tasks unfinished', unfinishedTasks, index === null ? 0 : index.tasks.length),
          metricCell('Cases verified', verifiedTests, index === null ? 0 : index.tests.length),
        ),
        driftNeedsAttention(index?.drift)
          ? h('div', { className: 'ps-callout warn' },
              h('p', null, h('strong', null, 'The running build is behind the installation.')),
              h('p', null, buildLineOf(index.drift)),
              h('p', null, 'Converge with ', h('code', null, 'node scripts/kit-update.mjs --apply'), ', then restart the harness.'),
            )
          : null,
        // THE PLAN WAITS FOR ITS OWN PROJECTION, not for the analysis records: it draws
        // state/views/plan.json. The records are only what an expanded line edits.
        mode === 'req' && data.analysisLoaded !== true
          ? h('p', { className: 'ps-loading' }, 'Reading the analysis records…')
          : mode === 'req'
          ? h(RequirementsMode, {
              rows: requirementRows,
              data,
              onOpenMode: openMode,
              analysisState: data.analysisError ? { code: 'analysis_unreadable', message: String(data.analysisError) } : null,
              selectedReqId: filter,
              expandedKey: reqCardKey,
              coverage,
              busy: reqBusy,
              notice: reqNotice,
              onToggle: (key) => {
                setReqNotice(null)
                setReqCardKey((previous) => (previous === key ? null : key))
              },
              onClose: () => setReqCardKey(null),
              onSave: saveRequirement,
              onIntake: intakeRequirement,
              onStartWork: startWork,
              onConfirmDraft: confirmDraft,
              onOpenRequirement: (id) => {
                const next = requirementRows.find((row) => row.id === id)
                if (next !== undefined) setReqCardKey(next.key)
              },
              onFilter: setFilter,
              remote,
              sessionId,
              onCreateRequirement: createRequirementFromForm,
              onCreateInitiative: createInitiativeFromForm,
              onRetire: removeRequirementFromCard,
              onAcceptRun: acceptRunFromCard,
              onCloseByDecision: decideRequirementFromCard,
            })
          : mode === 'plan'
            ? h(PlanMode, {
                plan,
                rows: requirementRows,
                data,
                remote,
                sessionId,
                expandedKey: reqCardKey,
                coverage,
                busy: reqBusy,
                notice: reqNotice,
                onToggle: (key) => {
                  setReqNotice(null)
                  setReqCardKey((previous) => (previous === key ? null : key))
                },
                onClose: () => setReqCardKey(null),
                onSave: saveRequirement,
                onIntake: intakeRequirement,
                onStartWork: startWork,
                onConfirmDraft: confirmDraft,
                onOpenRequirement: (id) => {
                  const next = requirementRows.find((row) => row.id === id)
                  if (next !== undefined) setReqCardKey(next.key)
                },
                onFilter: setFilter,
              })
          : mode === 'board'
            ? h(BoardMode, {
                data,
                filter,
                onOpenTask: openEntity,
                onClearFilter: () => { unpinRows(); clearFilter() },
                view: taskView,
                sort: taskSort,
                onView: (next) => { unpinRows(); setTaskView(next) },
                onSort: (next) => { unpinRows(); setTaskSort(next) },
                sessionsById,
                onChangeStatus: changeStatus,
                statusBusy,
                statusPinned,
                hideChores,
                onHideChores: (next) => { unpinRows(); setHideChores(next) },
              })
            : mode === 'map'
              ? h(MapMode, { remote, sessionId })
              : mode === 'docs'
                ? h(DocsMode, { docs })
                : h(TestsMode, {
                    data,
                    filter,
                    coverage,
                    onOpenTest: openEntity,
                    onSelectReq: setFilter,
                    onEditTest: (id) => { openEntity(id); setDrawerTab('edit') },
                  }),
      ),
      // THE COLUMN EXISTS EVEN WHEN IT IS CLOSED. The header's right-column toggle names it
      // with aria-controls; an IDREF to an element that is absent while the drawer is closed is
      // exactly what axe reports as aria-valid-attr-value (critical). Hidden, the element takes
      // no grid cell and draws nothing, so the panel looks the same.
      h('div', { className: 'ps-rail', id: 'ps-rail', hidden: !(railOpen && drawer !== null) },
        railOpen && drawer !== null ? h(Drawer, {
              drawer,
              data,
              analysisLinks,
              filter,
              onClose: closeDrawer,
              onOpenEntity: (id) => { openEntity(id); if (kindOfId(id) !== 'req') setDrawerTab('links') },
              onOpenRequirement: (id) => { openEntity(id); setModeState('req') },
              onOpenRequirementCard: (reqId) => {
                const row = requirementRows.find((entry) => entry.reqId === reqId)
                if (row !== undefined) { setReqNotice(null); setReqCardKey(row.key) }
              },
              onOpenMode: openMode,
              onClearFilter: clearFilter,
              tab: drawerTab,
              setTab: setDrawerTab,
              sessionsById,
              onOpenSession: typeof props.uiWorkspace?.openSession === 'function' ? openSession : undefined,
              onChangeStatus: changeStatus,
              statusBusy,
              onSaveEntity: saveEntityFields,
              onReleaseField: releaseEntityField,
              entityBusy,
              entityNotice,
            }) : null,
      ),
    ) : null,
    h('p', { className: 'ps-visually-hidden', 'aria-live': 'polite' },
      // THE REGION STAYS (a live region must exist before its text), but it says nothing while
      // no filter is set: an empty text is not an announcement, and the phrase read as noise on
      // every tab.
      filter === null ? '' : `Filtered by ${filter}.`,
    ),
    // THE MODAL SHEET: the prototype's dialog, carrying ONE real owner action. It posts the
    // same /analysis intake the requirement screen posts; Escape, the close button and the
    // backdrop all leave it, and the first field takes the focus when it opens.
    sheet === null ? null : h('div', { className: 'ps-sheet-backdrop' },
      h('div', { className: 'ps-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ps-sheet-title' },
        h('div', { className: 'ps-sheet-head' },
          h('div', null,
            h('p', { className: 'ps-kicker' }, 'Owner action'),
            h('h2', { id: 'ps-sheet-title' }, 'Add requirement'),
          ),
          h('button', { type: 'button', className: 'ps-btn icon', onClick: closeSheet, title: 'Close (Escape)', 'aria-label': 'Close' }, '✕'),
        ),
        h('form', { className: 'ps-sheet-body', onSubmit: submitIntake },
          sheetNotice === null ? null : h('div', { className: 'ps-callout bad', role: 'alert' },
            (sheetNotice.code === null || sheetNotice.code === undefined ? '' : sheetNotice.code + ': ') + String(sheetNotice.message ?? 'the intake was refused'),
          ),
          analysisRecords.length === 0
            ? h('p', { className: 'ps-muted' }, 'No analysis record is loaded, so there is nothing to add a requirement to.')
            : h('label', { className: 'ps-field' },
                h('span', null, 'Initiative'),
                h('select', { ref: sheetFirst, value: intakeInitiative, required: true, onChange: (event) => setIntakeInitiative(event.target.value) },
                  analysisRecords.map((record) => h('option', { key: record.id, value: record.id }, record.id + (typeof record.title === 'string' && record.title !== '' ? ' · ' + record.title : ''))),
                ),
              ),
          h('label', { className: 'ps-field' },
            h('span', null, 'Owner quote'),
            h('textarea', { value: intakeQuote, required: true, rows: 2, onChange: (event) => setIntakeQuote(event.target.value), placeholder: 'the owner\'s words, verbatim' }),
          ),
          h('label', { className: 'ps-field' },
            h('span', null, 'Message'),
            h('textarea', { value: intakeText, required: true, rows: 3, onChange: (event) => setIntakeText(event.target.value), placeholder: 'what the owner asked for' }),
          ),
          h('div', { className: 'ps-sheet-actions' },
            h('button', { type: 'button', className: 'ps-btn', onClick: closeSheet }, 'Cancel'),
            h('button', { type: 'submit', className: 'ps-btn primary', disabled: sheetBusy || analysisRecords.length === 0 }, sheetBusy ? 'Adding…' : 'Add requirement'),
          ),
        ),
      ),
    ),
  )
}

/* ---------- shell registration ---------- */

/**
 * The State entry in the session header: the panel, plus the three load counters the owner
 * asked for (D1/D2) — unfinished tasks, active tasks (both from the workspace projections the
 * panel opens) and active subagents (live child sessions of this chat).
 *
 * IT POLLS state/views/counters.json, NOT index.json. The old tick read the whole index
 * (463 017 B on this workspace) every five seconds in every open chat to draw four numbers;
 * the core now writes those numbers as their own projection. A workspace from an older build
 * has no counters.json: the badge then reads index.json ONCE, keeps those numbers, and still
 * looks for counters.json on every later tick - the tax is paid once, not every five seconds.
 */
export function PanelTrigger({ layout, sessionId, remote, useSessions }) {
  const sessionsRaw = useSessions === undefined ? {} : useSessions((snapshot) => snapshot.byId)
  const sessionsById = sessionsRaw !== null && typeof sessionsRaw === 'object' ? sessionsRaw : {}
  const [counts, setCounts] = useState({ phase: 'loading' })

  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') {
      setCounts({ phase: 'empty' })
      return undefined
    }
    let cancelled = false
    const controller = new AbortController()
    // THE BIG FILE IS READ AT MOST ONCE, AND ONLY BY AN OLD BUILD. counters.json is the
    // badge's own projection; without it the header still shows numbers from a single
    // index.json read, and every later tick looks for counters.json again - never the index.
    let legacyAttempted = false
    const tick = async () => {
      const result = await readJson(remote, sessionId, COUNTERS_PATH, controller.signal)
      if (cancelled) return
      if (result.ok === true) {
        const invalid = validateCounters(result.value)
        if (invalid !== null) {
          setCounts({ phase: 'error', message: invalid })
          return
        }
        setCounts(badgeCountsOfCounters(result.value))
        return
      }
      // A MISSING counters.json IS THE OLD BUILD, not a broken one: one fallback read.
      if (result.missing === true) {
        if (legacyAttempted) return
        legacyAttempted = true
        const legacy = await readJson(remote, sessionId, INDEX_PATH, controller.signal)
        if (cancelled) return
        if (legacy.ok !== true) {
          setCounts({ phase: 'error', message: legacy.message ?? legacy.code ?? 'the projections could not be read' })
          return
        }
        const invalid = validateIndex(legacy.value)
        if (invalid !== null) {
          setCounts({ phase: 'error', message: invalid })
          return
        }
        setCounts(badgeCountsOfIndex(legacy.value))
        return
      }
      setCounts({ phase: 'error', message: result.message ?? result.code ?? 'the projections could not be read' })
    }
    tick().catch((error) => { if (!cancelled) setCounts({ phase: 'error', message: errorText(error) }) })
    // ONE READ, NO FEED. The header used to poll counters.json every five seconds and to
    // re-read it on every state change, so the numbers moved while the owner was reading the
    // board. The panel is a still window now: the counters come from the read that opened
    // it and are refreshed by opening the panel again.
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [remote, sessionId])

  const subagents = activeSubagents(sessionsById, sessionId)
  const failed = counts.phase === 'error'
  const unfinished = counts.phase === 'ready' ? String(counts.unfinished) : '—'
  const active = counts.phase === 'ready' ? String(counts.active) : '—'
  const subagentText = failed ? '—' : String(subagents)
  // The Analysis Record's number, read from the projection; null means this workspace does
  // not mount the analysis plugin, and then the badge keeps its task counters only.
  const debt = counts.phase === 'ready' && Number.isInteger(counts.debt) ? String(counts.debt) : null
  // WHICH FILE ANSWERED, because an old build's fallback is worth saying once.
  const scope = counts.phase === 'ready' && counts.source === 'index'
    ? 'This build writes no state/views/counters.json yet, so the numbers came from one read of state/views/index.json; subagents are the live child sessions of this chat.'
    : 'Counts are read from state/views/counters.json of this workspace; subagents are the live child sessions of this chat.'
  const hover = failed
    ? `Counts unavailable: ${counts.message}. Open the project state panel.`
    : `${debt === null ? '' : `Evidence debt: ${debt} unproven requirements. `}Unfinished tasks: ${unfinished}. Active tasks: ${active}. Active subagents: ${subagentText}.`
  const label = failed
    ? `Counts unavailable: ${counts.message}. Open the project state panel.`
    : `${debt === null ? '' : `Requirements that owe proof: ${debt}. `}Unfinished tasks in this workspace: ${unfinished}. Active tasks in this workspace: ${active}. Active subagents in this chat: ${subagentText}.`
  return h('button', {
    type: 'button',
    title: failed ? `Counts unavailable: ${counts.message}. ${scope}` : `${hover} ${scope}`,
    'aria-label': label,
    style: { display: 'inline-flex', alignItems: 'center', gap: 5, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', borderRadius: 7, minHeight: 24, padding: '3px 8px', font: 'inherit', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' },
    onClick: () => {
      try {
        if (typeof sessionId === 'string' && sessionId !== '') sessionStorage.setItem(SESSION_KEY, sessionId)
      } catch {
        /* private mode: the panel falls back to the live session */
      }
      layout.selectPanel(PANEL_ID)
    },
  },
    h('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
      h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5, stroke: 'currentColor', strokeWidth: 1.6 }),
      h('path', { d: 'M7 9.5h10M7 13h10M7 16.5h6', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }),
    ),
    h('span', null, 'State'),
    h('span', { 'aria-hidden': 'true', style: { display: 'inline-flex', alignItems: 'center', gap: 3, marginLeft: 2, color: 'var(--dsw-alias-label-secondary)', fontSize: 11, fontWeight: 700, fontVariantNumeric: 'tabular-nums' } },
      // Each number says what it counts on hover; the group is too terse to read otherwise.
      // THE FIRST NUMBER IS THE EVIDENCE DEBT; the array keeps the slash between neighbours.
      ...(debt === null ? [] : [
        h('span', { title: `Evidence debt: ${debt} — requirements that owe proof` }, debt),
        h('span', null, '/'),
      ]),
      h('span', { title: `Unfinished tasks: ${unfinished} — everything that is neither done nor cancelled` }, unfinished),
      h('span', null, '/'),
      h('span', { title: `Active tasks: ${active} — status active` }, active),
      h('span', null, '/'),
      h('span', { title: `Active subagents: ${subagentText} — live child sessions of this chat` }, subagentText),
    ),
  )
}
