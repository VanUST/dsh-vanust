import { h, useEffect, useMemo, useRef, SECTION_COLOR } from '../core.mjs'
import { DocumentIntake } from '../intake.mjs'
import { CSS } from '../styles.mjs'
import { BackIcon, HERO, RightColumnIcon, metricCell } from './helpers.mjs'
import { PlanMode, buildLineOf, driftNeedsAttention } from '../plan.mjs'
import { Alert, Empty, TypeChip } from '../components.mjs'
import { RequirementForm, RequirementsMode } from '../requirements.mjs'
import { BoardMode } from '../board.mjs'
import { MapMode } from '../map.mjs'
import { DocDetail, DocsMode } from '../docs-view.mjs'
import { TestsMode } from '../tests.mjs'
import { CaseDetail } from '../cases-mode.mjs'
import { Drawer } from '../dialogs.mjs'
import { PlanDetail } from '../plan-graph.mjs'
import { kindOfId } from '../store/requirement-rows.mjs'
import { OwnerStatusMode } from '../owner-status.mjs'

export function renderPage(fields) {
  const { acceptRunFromCard, analysisLinks, changeStatus, closeSide, docTarget, history, listState, reviews, setListState, emptyFailure, clearFilter, closeDrawer, closeSheet, confirmDraft, coverage, data, decideRequirementFromCard, docs, drawer, drawerTab, entityBusy, entityNotice, filter, filterTitle, filteredTasks, filteredTests, generatedAtLabel, heroTitle, hideChores, index, mode, modeButton, openEntity, openIntake, openMode, openSession, openSide, plan, props, provenRequirements, railOpen, ready, refreshViews, releaseEntityField, remote, removeRequirementFromCard, reqBusy, reqCardKey, reqNotice, requirementRows, saveEntityFields, saveRequirement, selection, sessionId, sessionsById, setDocTarget, setDrawerTab, setFilter, setHideChores, setModeState, setRailOpen, setReloadToken, setReqCardKey, setReqNotice, setTaskSort, setTaskView, sheet, sheetBusy, sheetNotice, side, startWork, statusBusy, statusNotice, statusPinned, submitIntake, taskSort, taskView, unfinishedTasks, unpinRows, verifiedTests, viewsBusy, viewsNote, workspaceName } = fields
  const requirementSelection = selection?.requirements ?? null
  const caseSelection = selection?.cases ?? null
  const requirementCounts = requirementSelection?.counts ?? null
  const caseCounts = caseSelection?.counts ?? null
  const unavailableReason = (source) => (source !== null && source !== undefined && (source.phase === 'unavailable' || source.phase === 'diverged') ? String(source.reason ?? 'the source is incomplete') : null)
  const reload = () => setReloadToken((value) => value + 1)
  const sectionColor = mode === 'trace' ? SECTION_COLOR.test : mode === 'map' ? SECTION_COLOR.overview : SECTION_COLOR[mode] ?? SECTION_COLOR.status
  const workspaceLabel = workspaceName ?? props.uiWorkspace?.workspaceName ?? props.uiWorkspace?.workspace?.name ?? ''
  const remember = (key, patch) => setListState((previous) => ({ ...previous, [key]: { ...(previous?.[key] ?? {}), ...patch } }))
  const mainRef = useRef(null)
  useEffect(() => {
    const element = mainRef.current
    if (element !== null) element.scrollTop = Number(listState?.[mode]?.scrollKey ?? 0)
    return () => { if (element !== null) remember(mode, { scrollKey: element.scrollTop }) }
  }, [mode])
  const requirementProps = {
    rows: requirementRows,
    selection: requirementSelection,
    onReload: reload,
    data,
    onOpenMode: openMode,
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
    cases: caseSelection,
    onStartWork: startWork,
    onConfirmDraft: confirmDraft,
    listState: listState?.req ?? {},
    onListState: (patch) => remember('req', patch),
    onOpenEntity: (id, requirement = null) => openEntity(id, requirement),
    onOpenPlanItem: (id) => openSide({ kind: 'plan', id }),
    onOpenRequirement: (id) => {
      const next = requirementRows.find((row) => row.id === id)
      if (next !== undefined) setReqCardKey(next.key)
    },
    onFilter: setFilter,
    onOpenDocument: (target) => { setDocTarget(target); openMode('docs') },
    remote,
    sessionId,
    onRetire: removeRequirementFromCard,
    onAcceptRun: acceptRunFromCard,
    onCloseByDecision: decideRequirementFromCard,
  }

  const board = useMemo(() => mode !== 'board' || !ready ? null : h(BoardMode, {
    remote, sessionId, data, setData: fields.setData,
    listState: listState?.board ?? {},
    onListState: (patch) => remember('board', patch),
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
  }), [mode, ready, remote, sessionId, data, fields.setData, filter, openEntity, unpinRows, clearFilter,
    taskView, taskSort, setTaskView, setTaskSort, sessionsById, changeStatus, statusBusy, statusPinned, hideChores, setHideChores])
  return h('div', { className: 'ps-root', role: 'main', lang: 'en', 'aria-label': 'Project state' },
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
      h('span', { className: 'ps-spacer' }),
      // A BADGE ONLY WHEN IT HAS NEWS. The corner used to carry the build line, the count of
      // tasks waiting for a new brief and the projection's version whether or not any of them
      // changed; the owner read that as decoration. The build line appears only when the
      // running server differs from what is installed, and the board shows its own needs.
      // THE RAIL BUTTON EXISTS ONLY WHILE A RAIL EXISTS: a control that toggles nothing is a
      // dead end, and the drawer already has its own close button.
      drawer === null
        ? null
        : h('button', {
            type: 'button',
            className: 'ps-btn icon',
            'aria-pressed': !railOpen,
            'aria-controls': 'ps-rail',
            title: railOpen ? 'Hide details' : 'Show details',
            'aria-label': railOpen ? 'Hide details' : 'Show details',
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
        title: 'Rebuild the views from the journal and reload them',
      }, viewsBusy ? 'Refreshing…' : 'Refresh'),
      viewsNote === null ? null : h('span', { className: 'ps-meta', title: viewsNote.title }, viewsNote.text),
    ),
    filter === null ? null : h('div', { className: 'ps-filterbar', role: 'status' },
      h(TypeChip, { kind: 'req', id: filter, static: true }),
      h('b', null, 'filters other sections'),
      filteredTasks === null ? null : h('span', { className: 'ps-meta' }, `${filteredTasks} task${filteredTasks === 1 ? '' : 's'} · ${filteredTests} test${filteredTests === 1 ? '' : 's'}`),
      h('span', { className: 'ps-spacer' }),
      h('button', { type: 'button', className: 'ps-btn small', onClick: clearFilter, title: 'Show every mode without the requirement filter' }, 'Clear filter'),
    ),
    !ready && data.phase === 'loading' ? h('div', { className: 'ps-main' }, h('p', { className: 'ps-loading' }, 'Reading state/views/index.json…')) : null,
    data.phase === 'empty' ? h('div', { className: 'ps-main' },
      emptyFailure === null
        ? h(Empty, { title: 'This workspace has no generated projections yet' },
            h('p', null, 'The state core writes ', h('code', null, 'state/views/index.json'), '. The panel asks it to and then reads the answer: the ask runs once when the panel opens, and this button runs it again.'),
            h('p', null, 'Requirements, Board and Tests stay empty until the core has written the projections. The Design map reads its own pages and does not depend on them.'),
            h('p', null, h('button', {
              type: 'button',
              className: 'ps-btn small',
              disabled: viewsBusy,
              onClick: refreshViews,
              title: 'Ask the state core to write state/views for this workspace, then re-read them',
            }, viewsBusy ? 'Generating…' : 'Generate projections')),
          )
        : h(Empty, { title: 'The project state summary could not be created' },
            h('p', { role: 'status' }, emptyFailure),
            h('p', null, h('button', {
              type: 'button',
              className: 'ps-btn small',
              disabled: viewsBusy,
              onClick: refreshViews,
              title: 'Ask the state core to write state/views again, then re-read them',
            }, viewsBusy ? 'Retrying…' : 'Retry')),
          ),
    ) : null,
    data.phase === 'error' ? h('div', { className: 'ps-main' },
      h(Alert, { code: data.code }, data.message),
      h('p', { className: 'ps-muted' }, 'The panel shows the named failure instead of guessing. Reload after the projections are regenerated.'),
      h('button', { type: 'button', className: 'ps-btn small', onClick: () => setReloadToken((value) => value + 1) }, 'Refresh'),
    ) : null,
    ready ? h('div', { className: railOpen && drawer !== null ? 'ps-shell' : 'ps-shell ps-no-rail' },
      h('nav', { className: 'ps-nav', 'aria-label': 'Project sections' },
        h('div', { className: 'ps-brand' },
          h('div', null,
            h('strong', null, 'Project state'),
            h('small', null, [workspaceLabel, sessionsById?.[sessionId]?.title ?? ''].filter((word) => word !== '').join(' · ') || 'Workspace and chat not named')),
        ),
        h('p', { className: 'ps-kicker ps-navlabel' }, 'Sections'),
        h('div', { className: 'ps-modes', role: 'tablist', 'aria-orientation': 'vertical', 'aria-label': 'Project sections' },
          modeButton('status', 'Owner status'),
          modeButton('plan', 'Plan'),
          modeButton('req', 'Requirements'),
          modeButton('board', 'Tasks'),
          modeButton('trace', 'Cases'),
          modeButton('docs', 'Documents'),
          modeButton('map', 'Map'),
          modeButton('intake', 'Import Markdown'),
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
              driftNeedsAttention(index?.drift)
                ? h('p', { className: 'ps-navcounts attention', title: buildLineOf(index.drift) }, index.drift?.status === 'behind' ? 'Сборки различаются' : 'Сборка не проверена')
                : null,
              h('p', {
                className: index.mutation !== undefined && index.mutation !== null && index.mutation.missed > 0 ? 'ps-navcounts attention' : 'ps-navcounts',
                title: 'Cases measured against a break (case_mutate) and cases that stayed green on it',
              }, 'Cases checked against a fault: ' + (!index.mutation?.measured
                ? 'not measured'
                : String(index.mutation.measured) + ' · missed the fault: ' + String(index.mutation.missed))),
            ),
      ),
      h('section', {
        key: mode,
        ref: mainRef,
        className: mode === 'map' ? 'ps-main ps-main-map' : 'ps-main',
        id: 'ps-panel',
        style: { '--ps-type': sectionColor },
        role: 'tabpanel',
        'aria-labelledby': `ps-tab-${mode}`,
        // Keep the plan scrollable from the keyboard even when no rows are available.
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
            h('p', { className: 'ps-meta' }, [workspaceLabel, sessionsById?.[sessionId]?.title ?? ''].filter((word) => word !== '').join(' · ') || 'Workspace and chat not named'),
            h('h1', { id: 'ps-view-title', ref: heroTitle, tabIndex: -1 }, HERO[mode][0]),
          ),
          h('div', { className: 'ps-hero-actions' },
            h('button', { type: 'button', className: 'ps-btn small', onClick: reload, title: 'Read the projections again' }, 'Обновить'),
            mode === 'req'
              ? h('button', { type: 'button', className: 'ps-btn primary', onClick: openIntake }, 'Add requirement')
              : null,
          ),
        ),

        // THE PLAN WAITS FOR ITS OWN PROJECTION, not for the analysis records: it draws
        // state/views/plan.json. The records are only what an expanded line edits.
        mode === 'req' && data.analysisLoaded !== true
          ? h('p', { className: 'ps-loading' }, 'Loading requirements…')
          : mode === 'req'
          ? h(RequirementsMode, {
              ...requirementProps,
              analysisState: data.analysisError ? { code: 'analysis_unreadable', message: String(data.analysisError) } : null,
              selectedReqId: filter,

            })
          : mode === 'status'
            ? h(OwnerStatusMode, { index, plan })
          : mode === 'plan'
            ? h(PlanMode, {
                plan,
              ...requirementProps,
                listState: listState?.plan ?? {},
                onListState: (patch) => remember('plan', patch),
              })
          : mode === 'intake'
            ? h(DocumentIntake, { remote, sessionId, rows: requirementRows, onReload: reload })
            : mode === 'board' ? board
            : mode === 'map'
              ? h(MapMode, { remote, sessionId })
              : mode === 'docs'
                ? h(DocsMode, { docs, target: docTarget, remote, sessionId, onReload: reload, listState: listState?.docs ?? {}, onListState: (patch) => remember('docs', patch), onOpen: (target) => { setDocTarget(target); openSide({ kind: 'doc', path: target.path }) } })
                : h(TestsMode, {
                    data,
                    listState: listState?.tests ?? {},
                    onListState: (patch) => remember('tests', patch),
                    filter,
                    cases: caseSelection, requirements: requirementRows, remote, sessionId,
                    onReload: reload,
                    coverage,
                    onOpenTest: openEntity,
                    openCaseId: railOpen && drawer !== null && drawer.kind === 'case' ? drawer.id : null,
                    onOpenCase: (row) => {
                      if (drawer !== null && drawer.kind === 'case' && drawer.id === row.id) closeSide()
                      else openSide({ kind: 'case', id: row.id })
                    },
                    onSelectReq: setFilter,
                    onEditTest: (id) => { openEntity(id); setDrawerTab('edit') },
                  }),
      ),
      // THE COLUMN EXISTS EVEN WHEN IT IS CLOSED. The header's right-column toggle names it
      // with aria-controls; an IDREF to an element that is absent while the drawer is closed is
      // exactly what axe reports as aria-valid-attr-value (critical). Hidden, the element takes
      // no grid cell and draws nothing, so the panel looks the same.
      h('div', { className: 'ps-rail', id: 'ps-rail', hidden: !(railOpen && drawer !== null) },
        railOpen && drawer !== null && drawer.kind === 'doc'
          ? h(DocDetail, { path: drawer.path ?? drawer.id, docs, section: '', remote, sessionId, onClose: closeSide })
          : railOpen && drawer !== null && drawer.kind === 'plan'
            ? h(PlanDetail, { item: (Array.isArray(plan?.value?.items) ? plan.value.items : []).find((entry) => String(entry?.id ?? '') === String(drawer.id ?? '')) ?? null, onClose: closeSide, history, reviews, reviewSummary: index?.review })
            : railOpen && drawer !== null && drawer.kind === 'case'
              ? h(CaseDetail, { caseId: drawer.id, requirements: requirementRows, remote, sessionId, onReload: reload, onClose: closeSide })
            : railOpen && drawer !== null ? h(Drawer, {
              drawer, remote, sessionId, onReload: reload,
              data,
              analysisLinks,
              filter,
              onClose: closeDrawer,
              onOpenEntity: (id) => { openEntity(id); if (kindOfId(id) !== 'req') setDrawerTab('links') },
              onOpenRequirement: (id) => { openEntity(id); setModeState('req') },
              onOpenRequirementCard: (reqId) => {
                const row = requirementRows.find((entry) => entry.reqId === reqId || entry.id === reqId)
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
              history,
              reviews,
              reviewSummary: index?.review,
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
        h('div', { className: 'ps-sheet-body' },
          !data.analysisLoaded || data.analysisError || data.analysisTruncated
            ? h('p', { role: 'status' }, 'Load the complete plan before adding a requirement.')
            : h(RequirementForm, { busy: sheetBusy, notice: sheetNotice, onSubmit: submitIntake }),
        ),
      ),
    ),
  )
}
