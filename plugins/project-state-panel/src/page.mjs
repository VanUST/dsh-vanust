/* The page shell: modes, sidebar, header badge and the slot registration. */
import { COUNTERS_PATH, INDEX_PATH, PANEL_ID, SESSION_KEY, h, useEffect, useState } from './core.mjs'
import { activeSubagents, runTaskboard } from './store/tasks.mjs'
import { badgeCountsOfCounters, badgeCountsOfIndex, errorText, readJson, validateCounters, validateIndex } from './store/projection.mjs'

/* ---------- shell ---------- */

import {  } from './page/helpers.mjs'
import { usePageState } from './page/page-state.mjs'
import { usePageActions } from './page/page-actions.mjs'
import { usePageStatusActions } from './page/page-status-actions.mjs'
import { renderPage } from './page/page-view.mjs'
export { sessionsOfWorkspace, pickSession, BackIcon, SidebarToggleIcon, RightColumnIcon, applyTaskStatus } from './page/helpers.mjs'

export function ProjectStatePage(props) {
  const part1 = usePageState({ props })
  const part2 = usePageActions({ data: part1.data, dataRef: part1.dataRef, props, remote: part1.remote, reqBusy: part1.reqBusy, returnFocus: part1.returnFocus, sessionId: part1.sessionId, setData: part1.setData, setDrawer: part1.setDrawer, setDrawerTab: part1.setDrawerTab, setFilter: part1.setFilter, setModeState: part1.setModeState, setRailOpen: part1.setRailOpen, setReloadToken: part1.setReloadToken, setReqBusy: part1.setReqBusy, setReqCardKey: part1.setReqCardKey, setReqNotice: part1.setReqNotice, setSheet: part1.setSheet, setSheetBusy: part1.setSheetBusy, setSheetNotice: part1.setSheetNotice, sheet: part1.sheet, sheetBusy: part1.sheetBusy, selection: part1.selection, side: part1.side, setSide: part1.setSide,  })
  const part3 = usePageStatusActions({  data: part1.data, dataRef: part1.dataRef, docs: part1.docs, drawer: part1.drawer, filter: part1.filter, mode: part1.mode, plan: part1.plan, props, remote: part1.remote, sessionId: part1.sessionId, setData: part1.setData, setMode: part2.setMode, setReloadToken: part1.setReloadToken, sheet: part1.sheet, selection: part1.selection })
  return renderPage({ history: part1.history, reviews: part1.reviews, listState: part1.listState, setListState: part1.setListState, setData: part1.setData, acceptRunFromCard: part2.acceptRunFromCard, analysisLinks: part2.analysisLinks, analysisRecords: part3.analysisRecords, changeStatus: part3.changeStatus, clearFilter: part2.clearFilter, closeDrawer: part2.closeDrawer, closeSide: part2.closeSide, openSide: part2.openSide, side: part1.side, closeSheet: part2.closeSheet, confirmDraft: part2.confirmDraft, coverage: part1.coverage, docTarget: part1.docTarget, emptyFailure: part3.emptyFailure, data: part1.data, decideRequirementFromCard: part2.decideRequirementFromCard, docs: part1.docs, drawer: part1.drawer, drawerTab: part1.drawerTab, entityBusy: part3.entityBusy, entityNotice: part3.entityNotice, filter: part1.filter, filterTitle: part3.filterTitle, filteredTasks: part3.filteredTasks, filteredTests: part3.filteredTests, generatedAtLabel: part3.generatedAtLabel, heroTitle: part1.heroTitle, hideChores: part1.hideChores, index: part3.index, intakeRequirement: part2.intakeRequirement, mode: part1.mode, modeButton: part3.modeButton, openEntity: part2.openEntity, openIntake: part2.openIntake, openMode: part2.openMode, openSession: part2.openSession, plan: part1.plan, props, provenRequirements: part3.provenRequirements, railOpen: part1.railOpen, ready: part3.ready, refreshViews: part3.refreshViews, releaseEntityField: part3.releaseEntityField, remote: part1.remote, removeRequirementFromCard: part2.removeRequirementFromCard, reqBusy: part1.reqBusy, reqCardKey: part1.reqCardKey, reqNotice: part1.reqNotice, requirementRows: part2.requirementRows, saveEntityFields: part3.saveEntityFields, saveRequirement: part2.saveRequirement, sessionId: part1.sessionId, workspaceName: part1.workspaceName, selection: part1.selection, sessionsById: part1.sessionsById, setDocTarget: part1.setDocTarget, setDrawerTab: part1.setDrawerTab, setFilter: part1.setFilter, setHideChores: part1.setHideChores, setModeState: part1.setModeState, setRailOpen: part1.setRailOpen, setReloadToken: part1.setReloadToken, setReqCardKey: part1.setReqCardKey, setReqNotice: part1.setReqNotice, setTaskSort: part1.setTaskSort, setTaskView: part1.setTaskView, sheet: part1.sheet, sheetBusy: part1.sheetBusy, sheetNotice: part1.sheetNotice, startWork: part2.startWork, statusBusy: part3.statusBusy, statusNotice: part3.statusNotice, statusPinned: part3.statusPinned, submitIntake: part2.submitIntake, taskSort: part1.taskSort, taskView: part1.taskView, unfinishedTasks: part3.unfinishedTasks, unpinRows: part3.unpinRows, verifiedTests: part3.verifiedTests, viewsBusy: part3.viewsBusy, viewsNote: part3.viewsNote })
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

/* The owner's switch between the orchestrator chat and its permanent architect session. */
export function architectSwitchPair(sessionId, agents) {
  if (typeof sessionId !== 'string' || sessionId === '') return null
  const list = Array.isArray(agents) ? agents : []
  const isArchitect = (agent) => agent !== null && typeof agent === 'object'
    && (String(agent.preset ?? '') === 'architect' || String(agent.role ?? '').toLowerCase() === 'architect')
  const self = list.find((agent) => isArchitect(agent) && agent.sessionId === sessionId)
  if (self !== undefined && typeof self.chatSessionId === 'string' && self.chatSessionId !== '' && self.chatSessionId !== sessionId) {
    return { target: self.chatSessionId, text: 'Оркестратор', label: 'Переключиться на оркестратора', title: 'Открыть ленту оркестратора' }
  }
  const paired = list.find((agent) => isArchitect(agent) && agent.chatSessionId === sessionId && typeof agent.sessionId === 'string' && agent.sessionId !== '')
  if (paired !== undefined) return { target: paired.sessionId, text: 'Архитектор', label: 'Переключиться на архитектора', title: 'Открыть ленту архитектора' }
  return null
}

export function ArchitectSwitch({ sessionId, remote, uiWorkspace }) {
  const [agents, setAgents] = useState([])
  useEffect(() => {
    if (typeof sessionId !== 'string' || sessionId === '') return undefined
    let cancelled = false
    runTaskboard(remote, sessionId, { op: 'agents' }).then((result) => {
      if (cancelled || result.ok !== true) return
      const rows = Array.isArray(result.payload?.agents) ? result.payload.agents : []
      setAgents(rows)
    }).catch(() => {})
    return () => { cancelled = true }
  }, [remote, sessionId])
  const pair = architectSwitchPair(sessionId, agents)
  if (pair === null || typeof uiWorkspace?.openSession !== 'function') return null
  const style = { border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)', borderRadius: 7, minHeight: 24, padding: '3px 8px', font: 'inherit', fontSize: 11.5, cursor: 'pointer' }
  return h('button', {
    type: 'button',
    title: pair.title,
    'aria-label': pair.label,
    onClick: () => { uiWorkspace.openSession(pair.target) },
    style,
  }, pair.text)
}
