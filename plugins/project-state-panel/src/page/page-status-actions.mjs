import { STATE_CHANGED_EVENT, SECTION_COLOR, TYPE_COLOR, h, useCallback, useEffect, useRef, useState } from '../core.mjs'
import { changeTaskStatus, requirementIdsOf } from '../store/tasks.mjs'
import { editStateEntity, runStateCommand } from '../store/commands.mjs'
import { errorText } from '../store/projection.mjs'
import { dateTimeLabel, loadEntity, titleOf } from '../store/requirement-rows.mjs'
import { BackIcon, applyTaskStatus } from './helpers.mjs'
import { CSS } from '../styles.mjs'
import { Empty } from '../components.mjs'

export function usePageStatusActions(fields) {
  const { data, dataRef, docs, drawer, filter, mode, plan, props, remote, selection, sessionId, setData, setMode, setReloadToken, sheet } = fields
  const [statusNotice, setStatusNotice] = useState(null)
  // THE VIEWS REFRESH. The answer names the state in one line: fresh, or how many journal
  // events the views were behind, and when they were generated.
  const [viewsBusy, setViewsBusy] = useState(false)
  const [viewsNote, setViewsNote] = useState(null)
  // ONE ASK PER SESSION when the workspace has no projections yet: the core owns the files,
  // and a refusal must not turn into a loop. A refusal becomes one plain explanation and Retry.
  const [emptyFailure, setEmptyFailure] = useState(null)
  const askedEmpty = useRef(null)
  useEffect(() => {
    if (data.phase !== 'empty' || typeof sessionId !== 'string' || sessionId === '' || askedEmpty.current === sessionId) return undefined
    askedEmpty.current = sessionId
    let cancelled = false
    setEmptyFailure(null)
    runStateCommand(remote, sessionId, { op: 'regenerate' }).then((result) => {
      if (cancelled) return
      if (result.ok === true) { setReloadToken((value) => value + 1); return }
      setEmptyFailure('The panel could not create the project state summary: the state core refused to write the projections.')
    }, () => {
      if (!cancelled) setEmptyFailure('The panel could not create the project state summary: the state core did not answer.')
    })
    return () => { cancelled = true }
  }, [data.phase, remote, sessionId, setReloadToken])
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
        const when = generated === '' ? '' : ' · Updated ' + dateTimeLabel(generated)
        const lag = typeof payload.lag === 'number' ? payload.lag : 0
        const files = Array.isArray(payload.files) ? payload.files.length : 0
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
    const order = ['plan', 'req', 'board', 'trace', 'docs', 'map', 'intake']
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
  // THE SAME SELECTION AS THE LIST: proven among active plan requirements with a capability,
  // verified among active cases from the case library. A diverged source is null, never zero.
  const provenRequirements = selection?.requirements?.counts?.proven ?? null
  const unfinishedTasks = index === null ? 0 : index.tasks.filter((row) => row.status !== 'done' && row.status !== 'cancelled').length
  const verifiedTests = selection?.cases?.counts?.verified ?? null
  const generatedAtLabel = index === null || typeof index.generatedAt !== 'string' || index.generatedAt === '' ? 'unknown time' : index.generatedAt
  // The intake sheet chooses among the analysis records the page already loaded; it never invents one.
  const analysisRecords = ready && Array.isArray(data.analysis) ? data.analysis.filter((record) => typeof record?.id === 'string' && record.id !== '') : []
  const filteredTasks = index === null || filter === null ? null : index.tasks.filter((task) => requirementIdsOf(task, data.entities?.get?.(task.id)?.frontmatter).includes(filter)).length
  const filteredTests = index === null || filter === null ? null : index.tests.filter((test) => test.reqId === filter).length

  const MODE_COLOR = { status: SECTION_COLOR.status, req: SECTION_COLOR.req, plan: SECTION_COLOR.plan, board: SECTION_COLOR.board, map: SECTION_COLOR.overview, trace: SECTION_COLOR.test, docs: SECTION_COLOR.docs, intake: SECTION_COLOR.intake }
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
  return { MODE_COLOR, analysisRecords, changeStatus, counts, emptyFailure, entityBusy, entityNotice, filterEntity, filterTitle, filteredTasks, filteredTests, generatedAtLabel, index, modeButton, onModeKeyDown, pinRow, provenRequirements, ready, refreshViews, releaseEntityField, saveEntityFields, setEntityBusy, setEntityNotice, setStatusBusy, setStatusNotice, setStatusPinned, setViewsBusy, setViewsNote, statusBusy, statusNotice, statusPinned, unfinishedTasks, unpinRows, verifiedTests, viewsBusy, viewsNote }
}
