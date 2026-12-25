import { COVERAGE_PATH, DOCS_PATH, HISTORY_PATH, PLAN_PATH, REVIEWS_PATH, useEffect, useMemo, useRef, useState } from '../core.mjs'
import { pickSession } from './helpers.mjs'
import { errorText, loadAnalysis, readJson, validateCoverage, validatePlan, withLoadedEntities } from '../store/projection.mjs'
import { loadWorkspace, readCachedIndex, workspaceFromIndex, writeCachedIndex } from '../store/requirement-rows.mjs'
import { runCaseCommand } from '../store/commands.mjs'
import { selectionOf } from '../store/selection.mjs'

export function usePageState({ props }) {
  const remote = props.remote
  const sessionsById = props.useSessions === undefined ? {} : props.useSessions((snapshot) => snapshot.byId)
  const workspaces = props.useWorkspaces === undefined ? [] : props.useWorkspaces((snapshot) => snapshot.items)
  const sessionId = useMemo(() => pickSession(workspaces, sessionsById), [workspaces, sessionsById])
  // The header names the working area beside the chat: the workspace title the owner sees.
  const workspaceName = useMemo(() => {
    const row = (Array.isArray(workspaces) ? workspaces : []).find((item) => Array.isArray(item?.sessionIds) && item.sessionIds.includes(sessionId))
    return typeof row?.title === 'string' ? row.title : ''
  }, [workspaces, sessionId])
  const [mode, setModeState] = useState('plan')
  const [filter, setFilter] = useState(null)
  // The derived matrix: idle/loading before the first read, ready (or refreshing with the
  // previous rows kept) when complete, unavailable when missing or incomplete.
  const [coverage, setCoverage] = useState({ phase: 'idle' })
  // The machine plan of the Plan screen: one read with the panel, kept while a refresh runs.
  const [plan, setPlan] = useState({ phase: 'idle' })
  const [cases, setCases] = useState({ phase: 'idle' })
  // The live-document registry: idle/loading, ready with rows and content, unavailable when
  // state/views/docs.json is missing or incomplete.
  const [docs, setDocs] = useState({ phase: 'idle' })
  const [history, setHistory] = useState({ phase: 'idle' })
  const [reviews, setReviews] = useState({ phase: 'idle' })
  const [docTarget, setDocTarget] = useState(null)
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
  const [side, setSide] = useState(null)
  // R-H36: filters, search and selected keys survive a switch between sections (memory only).
  const [listState, setListState] = useState({})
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
  // The intake sheet is the shell's one owner action and calls the same /analysis intake
  // the requirements screen calls. It is a real control, not a demo switch.
  const [sheet, setSheet] = useState(null)
  const [sheetBusy, setSheetBusy] = useState(false)
  const [sheetNotice, setSheetNotice] = useState(null)
  const heroTitle = useRef(null)
  const sawMode = useRef(false)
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
        // A fresh index invalidates prefetched task details and routes.
        setData((previous) => withLoadedEntities(previous, next))
        if (next.phase === 'ready') writeCachedIndex(sessionId, next.index)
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
    // THE HEADER COUNTS AND THE REQUIREMENT LIST SHARE ONE SELECTION, so the records are read
    // for every mode, not only the screens that draw them.
    if (typeof sessionId !== 'string' || sessionId === '') return undefined
    // THE LOAD STATE IS NOT A DEPENDENCY. When the index resolved first, the analysis effect
    // re-ran on analysisLoaded:false, aborted the first batch and read every record a second
    // time (the measured duplicate read). It depends only on the session and transport; a
    // finished load for this session is skipped by the ref, not by the hook dependencies.
    const current = dataRef.current
    // A terminal projection state (missing or unreadable index) draws no requirement screen,
    // so there is nothing for the records to fill.
    if (current.phase === 'empty' || current.phase === 'error' || current.phase === 'no-session') return undefined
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
        analysisTruncated: result.truncated === true,
      }))
    }, (error) => {
      if (!cancelled) setData((previous) => ({ ...previous, analysisLoaded: true, analysisSession: sessionId, analysisTruncated: false, analysis: [], analysisError: errorText(error) }))
    })
    return () => { cancelled = true; controller.abort() }
  }, [sessionId, remote, reloadToken])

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

  // THE CASE LIBRARY IS ONE READ WITH THE PANEL, like the plan: the case counter and the case
  // list read docs/cases through the cases service, never the old TEST registry.
  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') {
      setCases({ phase: 'unavailable', code: 'no_session', message: 'there is no session workspace' })
      return undefined
    }
    let cancelled = false
    setCases((previous) => (previous.phase === 'ready' || previous.phase === 'refreshing' ? { ...previous, phase: 'refreshing' } : { phase: 'loading' }))
    runCaseCommand(remote, sessionId, { op: 'list' }).then((result) => {
      if (cancelled) return
      if (result.ok !== true) {
        setCases({ phase: 'unavailable', code: result.code ?? 'cases_unreadable', message: result.message ?? 'the case library could not be read' })
        return
      }
      const payload = result.payload
      if (!Array.isArray(payload?.cases)) {
        setCases({ phase: 'unavailable', code: 'cases_incomplete', message: 'the case library reply has no cases list' })
        return
      }
      setCases({ phase: 'ready', value: payload })
    }, (error) => {
      if (!cancelled) setCases({ phase: 'unavailable', code: 'cases_unreadable', message: errorText(error) })
    })
    return () => { cancelled = true }
  }, [sessionId, remote, reloadToken])

  // THE DOCUMENT REGISTRY IS READ WHEN THE MODE OPENS. The bodies are read by the document
  // view only when the owner opens one document; a missing/incomplete registry is a named
  // unavailable state.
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
      const rows = value.rows.map((row) => {
        const path = String(row?.path ?? '')
        if (path === '') return { ...row, path, content: null, size: null, readError: { code: 'docs_row_invalid', message: 'registry row without a path' } }
        return { ...row, path, content: null, size: null, readError: null }
      })
      if (!cancelled) setDocs({ phase: 'ready', rows, problems: Array.isArray(value.problems) ? value.problems : [], generatedAt: value.generatedAt })
    }, (error) => {
      if (!cancelled) setDocs({ phase: 'unavailable', code: 'docs_unreadable', message: errorText(error) })
    })
    return () => { cancelled = true; controller.abort() }
  }, [mode, sessionId, remote, reloadToken])

  // THE STATE CORE'S HISTORY AND REVIEWS are read once with the panel; a missing or malformed
  // projection is named, never guessed from text.
  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') return undefined
    let cancelled = false
    const controller = new AbortController()
    readJson(remote, sessionId, HISTORY_PATH, controller.signal).then((result) => {
      if (cancelled) return
      if (result.ok !== true) return setHistory({ phase: 'unavailable', code: result.code ?? 'history_unreadable', message: result.message ?? HISTORY_PATH + ' could not be read' })
      const value = result.value
      if (value === null || typeof value !== 'object' || typeof value.byRequirement !== 'object' || typeof value.byPlanItem !== 'object') {
        return setHistory({ phase: 'unavailable', code: 'history_incomplete', message: 'history.json has no byRequirement/byPlanItem objects' })
      }
      setHistory({ phase: 'ready', value })
    }, (error) => { if (!cancelled) setHistory({ phase: 'unavailable', code: 'history_unreadable', message: errorText(error) }) })
    readJson(remote, sessionId, REVIEWS_PATH, controller.signal).then((result) => {
      if (cancelled) return
      if (result.ok !== true) return setReviews({ phase: 'unavailable', code: result.code ?? 'reviews_unreadable', message: result.message ?? REVIEWS_PATH + ' could not be read' })
      const value = result.value
      if (value === null || typeof value !== 'object' || !Array.isArray(value.reviews)) {
        return setReviews({ phase: 'unavailable', code: 'reviews_incomplete', message: 'reviews.json has no reviews array' })
      }
      setReviews({ phase: 'ready', value })
    }, (error) => { if (!cancelled) setReviews({ phase: 'unavailable', code: 'reviews_unreadable', message: errorText(error) }) })
    return () => { cancelled = true; controller.abort() }
  }, [sessionId, remote, reloadToken])

  const selection = useMemo(() => selectionOf({ data, plan, cases }), [data, plan, cases])
  return { cases, coverage, data, dataRef, docTarget, docs, drawer, drawerTab, filter, heroTitle, hideChores, history, listState, mode, plan, reviews, railOpen, reloadToken, selection, remote, reqBusy, reqCardKey, reqNotice, returnFocus, sawMode, sessionId, sessionsById, workspaceName, setCoverage, setData, setDocTarget, setDocs, setDrawer, setDrawerTab, setFilter, setHideChores, setHistory, setListState, setModeState, setPlan, setRailOpen, setReloadToken, setReqBusy, setReqCardKey, setReqNotice, setReviews, setSheet, setSheetBusy, setSheetNotice, setSide, setTaskSort, setTaskView, sheet, sheetBusy, sheetNotice, side, taskSort, taskView, workspaces }
}
