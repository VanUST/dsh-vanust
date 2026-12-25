import { TaskEditor } from './task-editor.mjs'
/* The drawer and the entity editor it hosts. */
import { KIND_NAME, TYPE_COLOR, h, useEffect, useRef, useState } from './core.mjs'
import { EDIT_FIELDS, EDIT_STATUS_CHOICES, buildEditPatch, initialDraft, requirementIdsOf, taskRow } from './store/tasks.mjs'
import { analysisStatusOf, kindOfId, requirementsForNode, shortHash, titleOf } from './store/requirement-rows.mjs'
import { listOf, relativeLabel, taskSessions } from './store/projection.mjs'
import { Gap, Status, TypeChip } from './components.mjs'
import { Model, TaskStatusBadge } from './board.mjs'
import { HistoryReview } from './entity-history.mjs'
export function EvidenceBlock({ text }) {
  if (typeof text !== 'string' || text.trim() === '') return null
  const lines = text.split('\n')
  return h('pre', { className: 'ps-pre', tabIndex: 0 }, lines.map((line, index) => {
    const trimmed = line.trimStart()
    const tone = /^RED\b/i.test(trimmed) ? 'red' : /^GREEN\b/i.test(trimmed) ? 'green' : /^(exit|evidence|run)\b/i.test(trimmed) ? 'dim' : null
    return h('span', { key: index, className: tone ?? undefined }, `${line}${index < lines.length - 1 ? '\n' : ''}`)
  }))
}
export function EntityLinks({ kind, id, filter, data, analysisLinks, node, onOpenEntity, onOpenRequirement, onOpenMode, onCloseFilter }) {
  const index = data.index
  const req = kind === 'req' ? index.reqs.find((row) => row.id === id) : null
  const test = kind === 'test' ? index.tests.find((row) => row.id === id) : null
  const task = kind === 'task' ? index.tasks.find((row) => row.id === id) : null
  const entity = data.entities.get(id)
  const fm = entity?.frontmatter ?? {}
  const sections = []
  if (req !== null) {
    sections.push(h('div', { className: 'ps-sec', key: 'tasks' },
      h('h3', null, `Tasks (${req.tasks.length})`),
      req.tasks.length > 0
        ? h('div', { className: 'ps-chiplist' }, req.tasks.map((taskId) => h(TypeChip, { key: taskId, kind: 'task', id: taskId, onClick: () => onOpenEntity(taskId) })))
        : h('p', { className: 'muted' }, h(Gap, { onClick: () => onOpenMode('board', req.id) }, 'no task'), ' This requirement has no task in the projections.'),
    ))
    sections.push(h('div', { className: 'ps-sec', key: 'tests' },
      h('h3', null, `Tests (${req.tests.length})`),
      req.tests.length > 0
        ? h('div', { className: 'ps-chiplist' }, req.tests.map((testId) => h(TypeChip, { key: testId, kind: 'test', id: testId, onClick: () => onOpenEntity(testId) })))
        : h('p', { className: 'muted' }, h(Gap, { onClick: () => onOpenMode('trace', req.id) }, 'no test'), ' No test proves this requirement yet.'),
    ))
  }

  if (task !== null) {
    sections.push(h('div', { className: 'ps-sec', key: 'req' },
      h('h3', null, 'Requirement'),
      task.reqId
        ? h('div', { className: 'ps-chiplist' }, h(TypeChip, { kind: 'req', id: task.reqId, onClick: () => onOpenEntity(task.reqId) }))
        : h('p', { className: 'muted' }, task.chore === true ? `Chore: ${String(fm.choreReason ?? 'reason not recorded')}.` : 'This task has no requirement.', ' The state core reports `task_req_missing` for a non-chore task.'),
    ))
    const tests = index.tests.filter((row) => Array.isArray(row.evidenceRefs) && row.evidenceRefs.some((ref) => ref.kind === 'task' && ref.id === task.id))
    sections.push(h('div', { className: 'ps-sec', key: 'tests' },
      h('h3', null, `Tests (${tests.length})`),
      tests.length > 0
        ? h('div', { className: 'ps-chiplist' }, tests.map((row) => h(TypeChip, { key: row.id, kind: 'test', id: row.id, onClick: () => onOpenEntity(row.id) })))
        : h('p', { className: 'muted' }, 'No test links this task as evidence.'),
    ))
  }

  if (test !== null) {
    const reqId = test.reqId
    sections.push(h('div', { className: 'ps-sec', key: 'req' },
      h('h3', null, 'Requirement'),
      reqId
        ? h('div', { className: 'ps-chiplist' }, h(TypeChip, { kind: 'req', id: reqId, onClick: () => onOpenEntity(reqId) }))
        : h('p', { className: 'muted' }, 'This test has no requirement. The state core reports `test_req_required` for a test without one.'),
    ))
    const refs = Array.isArray(test.evidenceRefs) ? test.evidenceRefs : []
    const extra = Array.isArray(fm.evidenceRefs) ? fm.evidenceRefs : []
    sections.push(h('div', { className: 'ps-sec', key: 'evidence' },
      h('h3', null, `Evidence references (${refs.length + extra.length})`),
      refs.length + extra.length > 0
        ? h('div', { className: 'ps-chiplist' },
            refs.map((ref, position) => h(TypeChip, {
              key: `${ref.id}-${position}`,
              kind: kindOfId(ref.id),
              id: ref.id,
              title: `${ref.kind ?? kindOfId(ref.id)} ${ref.id}; ${shortHash(ref.hash)}`,
              onClick: data.entities.has(ref.id) ? () => onOpenEntity(ref.id) : undefined,
              static: !data.entities.has(ref.id),
            })),
            extra.map((refId, position) => h(TypeChip, {
              key: `${refId}-extra-${position}`,
              kind: kindOfId(refId),
              id: refId,
              static: !data.entities.has(refId),
              onClick: data.entities.has(refId) ? () => onOpenEntity(refId) : undefined,
            })),
          )
        : h('p', { className: 'muted' }, h(Gap, { static: true }, 'no evidence'), ' A test without a recorded reference cannot carry a red→green pair.'),
    ))
  }

  if (kind === 'node') {
    const reqIds = requirementsForNode(node, analysisLinks)
    sections.push(h('div', { className: 'ps-sec', key: 'reqs' },
      h('h3', null, `Requirements traced to ${node.label || node.id} (${reqIds.length})`),
      reqIds.length > 0
        ? h('div', { className: 'ps-chiplist' }, reqIds.map((reqId) => h(TypeChip, { key: reqId, kind: 'req', id: reqId, title: `Go to requirement ${reqId} in Requirements mode`, onClick: () => onOpenRequirement(reqId) })))
        : h('p', { className: 'muted' }, 'No requirement is traced to this node. The link comes from the analysis record trace[].componentId; an unmatched node is a gap in the analysis, not a missing requirement.'),
    ))
  }

  return h('div', null,
    sections,
    filter !== null && req === null
      ? h('div', { className: 'ps-sec' }, h('h3', null, 'Current filter'), h('p', { className: 'muted' }, `The panel is filtered by ${filter}. `, h('button', { type: 'button', className: 'ps-gap', onClick: onCloseFilter }, 'clear filter'), ' to see every row.'))
      : null,
  )
}

/**
 * The concrete task a TASK row carries: the same fields the Tasks panel edits. A row
 * written before the schema grew them says "not recorded" instead of rendering an empty
 * section, and a row with no child session says so rather than offering a dead Open.
 */
export function TaskSpecifics({ fm, row, sessionsById = {}, onOpenSession }) {
  const scope = listOf(fm.scope)
  const nonScope = listOf(fm.nonScope)
  const steps = listOf(fm.steps)
  const stepsDone = Number.isSafeInteger(fm.stepsDone) ? fm.stepsDone : 0
  const acceptance = (Array.isArray(fm.acceptance) ? fm.acceptance : [])
    .filter((row) => row !== null && typeof row === 'object' && typeof row.text === 'string' && row.text.trim() !== '')
  const sessions = taskSessions(fm, sessionsById)
  const resultSummary = typeof fm.resultSummary === 'string' ? fm.resultSummary.trim() : ''
  const resultEvidence = listOf(fm.resultEvidence)
  const owner = fm.owner !== null && typeof fm.owner === 'object' ? fm.owner : null
  const notRecorded = (what) => h('p', { className: 'muted' }, `${what} not recorded in this TASK (written before the field existed, or the task has none).`)
  const bulletList = (title, items) => h('div', { className: 'ps-sec' },
    h('h3', null, title),
    h('ul', { className: 'ps-criteria', style: { color: 'var(--ps-ink)' } }, items.map((item, position) => h('li', { key: position }, item))),
  )
  return h('div', null,
    h('div', { className: 'ps-sec' },
      h('h3', null, 'Concrete task'),
      h('dl', { className: 'ps-defs' },
        h('dt', null, 'Role'), h('dd', null, typeof fm.role === 'string' && fm.role !== '' ? String(fm.role) : (fm.inline === true ? 'inline — the owner does it' : 'not recorded')),
        h('dt', null, 'Model'), h('dd', null, h(Model, { row })),
        h('dt', null, 'Owner'), h('dd', null, owner === null
          ? 'not recorded'
          : `${String(owner.label ?? '')}${owner.sessionId === undefined || owner.sessionId === null ? '' : ` · ${String(owner.sessionId)}`}`),
        h('dt', null, 'Steps'), h('dd', null, steps.length === 0 ? 'not recorded' : `${stepsDone} of ${steps.length} done`),
      ),
    ),
    steps.length === 0
      ? null
      : h('div', { className: 'ps-sec' },
          h('h3', null, 'Planned steps'),
          h('p', { className: 'muted', style: { marginTop: -2 } }, 'The count above is the task\'s stepsDone counter, written by its owner with task_update; it does not advance on its own, so the first stepsDone steps are shown as done.'),
          h('ol', { className: 'ps-criteria', style: { color: 'var(--ps-ink)' } }, steps.map((step, position) => h('li', { key: position },
            h('span', { 'aria-hidden': 'true', style: { color: position < stepsDone ? 'var(--ps-ok)' : 'var(--ps-muted)', marginRight: 5 } }, position < stepsDone ? '✓' : '•'),
            step,
          ))),
        ),
    scope.length === 0 ? notRecorded('Scope') : bulletList('Scope', scope),
    nonScope.length === 0 ? notRecorded('Non-scope') : bulletList('Non-scope', nonScope),
    h('div', { className: 'ps-sec' },
      h('h3', null, 'Acceptance'),
      acceptance.length === 0
        ? notRecorded('Acceptance')
        : h('ul', { className: 'ps-criteria', style: { color: 'var(--ps-ink)' } }, acceptance.map((row, position) => h('li', { key: position },
            h('span', { 'aria-hidden': 'true', style: { color: row.done === true ? 'var(--ps-ok)' : 'var(--ps-muted)', marginRight: 5 } }, row.done === true ? '✓' : '•'),
            row.text,
          ))),
    ),
    h('div', { className: 'ps-sec' },
      h('h3', null, 'Subagents'),
      sessions.length === 0
        ? notRecorded('A subagent session')
        : h('ul', { style: { listStyle: 'none', paddingLeft: 0, margin: 0 } }, sessions.map((row) => h('li', { key: row.sessionId, style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5, flexWrap: 'wrap' } },
            h(Status, { status: row.status }),
            h('span', { style: { fontWeight: 600, overflowWrap: 'anywhere' } }, row.label),
            row.role !== '' ? h('span', { className: 'ps-meta' }, row.role) : null,
            h('code', { className: 'ps-meta', style: { marginLeft: 'auto', fontSize: 10, overflowWrap: 'anywhere' }, title: row.sessionId }, row.sessionId),
            typeof onOpenSession === 'function'
              ? h('button', {
                  type: 'button',
                  className: 'ps-btn small',
                  onClick: () => onOpenSession(row.sessionId),
                  title: `Open session ${row.sessionId}`,
                  'aria-label': `Open subagent session ${row.label}`,
                }, 'Open')
              : h('span', { className: 'ps-meta', title: 'This shell does not expose session navigation to the panel' }, 'Open unavailable'),
          ))),
    ),
    resultSummary !== '' || resultEvidence.length > 0
      ? h('div', { className: 'ps-sec' },
          h('h3', null, 'Result'),
          resultSummary !== '' ? h('p', null, resultSummary) : null,
          resultEvidence.length > 0 ? h('ul', { className: 'ps-criteria', style: { color: 'var(--ps-ink)' } }, resultEvidence.map((item, position) => h('li', { key: position }, item))) : null,
        )
      : null,
  )
}

/**
 * THE OWNER'S EDIT FORM. Every field of the kind's schema gets a typed control, because a
 * free-form frontmatter box would let a typo break the file and would hide which keys the
 * core owns. A field the owner already took over carries a badge and a release action on
 * its own row: that is where "why did my text not move?" gets answered.
 *
 * The form never writes: Save and Release hand the patch to the panel, which runs the
 * `/state` command. Only changed fields are in the patch, so saving does not take ownership
 * of a field the owner left alone.
 */
export function EntityEditor({ entity, kind, busy, notice, onSave, onRelease }) {
  const fm = entity?.frontmatter ?? {}
  const [draft, setDraft] = useState(() => initialDraft(entity, kind))
  const revision = Number.isInteger(fm.revision) ? fm.revision : null
  // Re-seed when another write moved the entity (a save, or a mirror while the drawer was
  // open): the revision shown in the header is exactly the one the next save sends.
  useEffect(() => {
    setDraft(initialDraft(entity, kind))
  }, [entity?.frontmatter?.revision, entity?.id, kind])
  if (entity === undefined || entity === null) return h('p', { className: 'muted' }, 'The entity file is still loading.')
  if (entity.error !== undefined) return h('p', { className: 'muted' }, `The entity file could not be read: ${entity.error}`)
  const fields = EDIT_FIELDS[kind] ?? []
  const manualFields = Array.isArray(fm.manualFields) ? fm.manualFields : []
  const patch = buildEditPatch(entity, kind, draft)
  const dirty = Object.keys(patch).length > 0
  const setValue = (key, value) => setDraft((previous) => ({ ...previous, [key]: value }))
  const control = (field) => {
    const id = `ps-edit-${field.key}`
    const value = draft[field.key]
    if (field.type === 'status') {
      const choices = EDIT_STATUS_CHOICES[kind] ?? []
      const options = choices.includes(value) ? choices : [...choices, value].filter((entry) => entry !== undefined && entry !== '')
      return h('select', { id, value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) },
        options.map((option) => h('option', { key: option, value: option }, option)))
    }
    if (field.type === 'select') {
      const options = field.options ?? []
      return h('select', { id, value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) },
        options.map((option) => h('option', { key: option, value: option }, option)))
    }
    if (field.type === 'bool') {
      return h('input', { id, type: 'checkbox', checked: Boolean(value), onChange: (event) => setValue(field.key, event.target.checked) })
    }
    if (field.type === 'number') {
      return h('input', { id, type: 'number', min: 0, value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) })
    }
    if (field.type === 'body' || field.type === 'textarea') {
      return h('textarea', { id, rows: field.rows ?? 3, value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) })
    }
    if (field.type === 'list') {
      return h('textarea', { id, rows: Math.min(10, Math.max(3, String(value ?? '').split('\n').length)), value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) })
    }
    return h('input', { id, type: 'text', value: value ?? '', onChange: (event) => setValue(field.key, event.target.value) })
  }
  return h('div', null,
    h('div', { className: 'ps-sec' },
      h('h3', null, `Edit ${KIND_NAME[kind] ?? kind}`),
      h('p', { className: 'muted' }, `Saved through the state core, which checks revision ${revision ?? '—'}. A field you change becomes yours: the mirrors leave it alone until you release it.`),
      notice === null || notice === undefined ? null : h('p', { className: `ps-edit-note ${notice.tone === 'bad' ? 'bad' : 'ok'}` }, notice.message),
      h('div', { className: 'ps-edit-form' },
        fields.map((field) => {
          const manual = manualFields.includes(field.key)
          return h('div', { key: field.key, className: manual ? 'ps-edit-field manual' : 'ps-edit-field' },
            h('label', { className: 'ps-edit-label', htmlFor: `ps-edit-${field.key}` },
              field.label,
              manual ? h('span', { className: 'ps-manual-badge', title: 'You edited this field by hand; a mirror write will not overwrite it until you release it.' }, 'edited by hand') : null,
              manual
                ? h('button', {
                    type: 'button',
                    className: 'ps-btn',
                    disabled: busy === true || revision === null,
                    title: 'Return this field to its source: the next mirror write will set it again.',
                    onClick: () => onRelease(field.key),
                  }, '↺ revert to source')
                : null,
            ),
            control(field),
            field.hint === undefined ? null : h('span', { className: 'ps-edit-hint' }, field.hint),
          )
        }),
      ),
    ),
    h('div', { className: 'ps-edit-actions' },
      h('button', { type: 'button', className: 'ps-btn primary', disabled: busy === true || dirty !== true || revision === null, onClick: () => onSave(patch, []) }, busy === true ? 'Saving…' : 'Save'),
      h('button', { type: 'button', className: 'ps-btn', disabled: busy === true || dirty !== true, onClick: () => setDraft(initialDraft(entity, kind)) }, 'Reset'),
      h('span', { className: 'muted' }, dirty ? `${Object.keys(patch).length} field(s) changed` : 'no changes'),
    ),
    h('div', { className: 'ps-sec' },
      h('h3', null, 'Owned by the core'),
      h('dl', { className: 'ps-edit-readonly' },
        h('dt', null, 'id'), h('dd', null, String(fm.id ?? entity.id ?? '—')),
        h('dt', null, 'revision'), h('dd', null, revision === null ? '—' : String(revision)),
        h('dt', null, 'updated'), h('dd', null, String(fm.updatedAt ?? '—')),
        fm.analysisRef === undefined ? null : h('dt', null, 'analysisRef'),
        fm.analysisRef === undefined ? null : h('dd', null, `${String(fm.analysisRef.requirementId ?? '')}`),
        fm.boardId === undefined ? null : h('dt', null, 'boardId'),
        fm.boardId === undefined ? null : h('dd', null, String(fm.boardId)),
        fm.caseId === undefined ? null : h('dt', null, 'caseId'),
        fm.caseId === undefined ? null : h('dd', null, String(fm.caseId)),
        fm.criteriaHash === undefined ? null : h('dt', null, 'criteriaHash'),
        fm.criteriaHash === undefined ? null : h('dd', null, String(fm.criteriaHash).slice(0, 16)),
        manualFields.length === 0 ? null : h('dt', null, 'yours'),
        manualFields.length === 0 ? null : h('dd', null, manualFields.join(', ')),
      ),
      h('p', { className: 'muted' }, 'These keys are how the mirrors find their row or how other fields are derived. Editing them from a text box would duplicate a mirrored row or leave a hash that claims something the record no longer says, so the core refuses them.'),
    ),
  )
}

export function Drawer({ drawer, remote, sessionId, onReload, data, analysisLinks, filter, onClose, onOpenEntity, onOpenRequirement, onOpenRequirementCard, onOpenMode, onClearFilter, tab, setTab, sessionsById = {}, onOpenSession, onChangeStatus, statusBusy, onSaveEntity, onReleaseField, entityBusy, entityNotice, history, reviews, reviewSummary }) {
  const closeRef = useRef(null)
  const isNode = drawer.kind === 'node'
  // A REQ IS NOT EDITED HERE ANY MORE. Its status, weight, criteria and evidence are owned
  // by the analysis record; the drawer opens the requirement card, which writes through the
  // Only the board can edit a task. A mirror without a board row stays read-only.
  const entity = isNode ? null : data.entities.get(drawer.id)
  // An analysis-only requirement (a draft with no REQ mirror) has no state file; the row
  // handed over by the Requirements quick action is its detail model.
  const requirement = drawer.requirement ?? null
  const fm = entity?.frontmatter ?? (requirement === null ? {} : {
    title: requirement.title,
    criteria: (Array.isArray(requirement.criteria) ? requirement.criteria : []).map((criterion) => typeof criterion === 'string' ? criterion : String(criterion?.text ?? '')),
    analysisRef: { initiative: requirement.initiative, requirementId: requirement.id },
  })
  const editable = drawer.kind === 'test' || (drawer.kind === 'task' && !!fm.boardId)
  const node = drawer.node ?? null
  const title = isNode ? (node?.label || node?.id || drawer.id) : requirement === null ? titleOf(entity, drawer.id) : String(requirement.title ?? requirement.id)
  // A REQ's status comes from the analysis record (via analysisRef); `fm.status` is the
  // register's proposed/done and must not be shown as the requirement's status.
  const status = isNode ? null : drawer.kind === 'req' ? (requirement === null ? analysisStatusOf(data, fm.analysisRef ?? fm) : requirement.status) : (fm.status ?? null)
  const kindLabel = KIND_NAME[drawer.kind] ?? drawer.kind

  useEffect(() => {
    if (closeRef.current !== null) closeRef.current.focus()
  }, [drawer.id, drawer.kind])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const revision = fm.revision === undefined ? null : String(fm.revision)
  const updatedAt = typeof fm.updatedAt === 'string' ? fm.updatedAt : null
  const indexRow = (isNode ? null : drawer.kind === 'task'
    ? data.index.tasks.find((row) => row.id === drawer.id)
    : drawer.kind === 'test'
      ? data.index.tests.find((row) => row.id === drawer.id)
      : drawer.kind === 'req'
        ? data.index.reqs.find((row) => row.id === drawer.id)
        : null) ?? null
  const requirementIds = isNode ? [] : requirementIdsOf(indexRow, fm)
  const evidenceRefs = indexRow !== null && Array.isArray(indexRow.evidenceRefs) ? indexRow.evidenceRefs : []
  const extraEvidence = Array.isArray(fm.evidenceRefs) ? fm.evidenceRefs : []

  return h('aside', { className: 'ps-drawer', 'aria-labelledby': 'ps-drawer-title' },
    h('div', { className: 'ps-drawerhead' },
      h('div', { className: 'grow' },
        h('p', { className: 'ps-kicker' }, kindLabel),
        h('h2', { id: 'ps-drawer-title' }, title),
      ),
      h('button', { ref: closeRef, type: 'button', className: 'ps-btn close icon', onClick: onClose, title: 'Close details (Escape)', 'aria-label': 'Close details' }, '✕'),
    ),
    h('div', { className: 'ps-rowmeta', style: { marginTop: -2, marginBottom: 10 } },
      isNode
        ? h('span', { className: 'ps-chip static', style: { '--ps-type': TYPE_COLOR.node } }, h('span', { className: 'mark' }), h('code', null, String(node?.id ?? drawer.id)))
        : h(TypeChip, { kind: drawer.kind, id: drawer.id, static: true }),
      status === null
        ? null
        : (drawer.kind === 'task' && typeof onChangeStatus === 'function'
            ? h(TaskStatusBadge, { taskId: drawer.id, status: fm.status ?? '', onChange: onChangeStatus, busy: statusBusy === drawer.id })
            : h(Status, { status })),
      revision === null ? null : h('span', { className: 'ps-meta' }, `revision ${revision}`),
    ),
    h('div', { className: 'ps-group', role: 'tablist', 'aria-label': 'Entity detail sections', style: { marginBottom: 10 } },
      h('button', { type: 'button', role: 'tab', id: 'ps-dtab-overview', 'aria-selected': tab === 'overview', 'aria-controls': 'ps-drawer-panel', className: tab === 'overview' ? 'on' : '', onClick: () => setTab('overview') }, 'Overview'),
      h('button', { type: 'button', role: 'tab', id: 'ps-dtab-links', 'aria-selected': tab === 'links', 'aria-controls': 'ps-drawer-panel', className: tab === 'links' ? 'on' : '', onClick: () => setTab('links') }, 'Links'),
      drawer.kind === 'req' && typeof onOpenRequirementCard === 'function'
        ? h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenRequirementCard(drawer.id), title: 'Open the requirement card and edit the analysis record' }, 'Requirement card')
        : null,
      editable
        ? h('button', { type: 'button', role: 'tab', id: 'ps-dtab-edit', 'aria-selected': tab === 'edit', 'aria-controls': 'ps-drawer-panel', className: tab === 'edit' ? 'on' : '', onClick: () => setTab('edit') }, 'Edit')
        : null,
    ),
    h('div', { id: 'ps-drawer-panel', role: 'tabpanel', 'aria-labelledby': `ps-dtab-${tab === 'links' ? 'links' : tab === 'edit' ? 'edit' : 'overview'}` },
      tab === 'edit' && editable
        ? drawer.kind === 'task'
          ? h(TaskEditor, { key: fm.boardId, boardId: fm.boardId, remote, sessionId, onReload })
          : h(EntityEditor, {
            entity,
            kind: drawer.kind,
            busy: entityBusy,
            notice: entityNotice,
            onSave: (patch, release) => onSaveEntity(drawer.id, drawer.kind, fm.revision, patch, release),
            onRelease: (field) => onReleaseField(drawer.id, drawer.kind, fm.revision, field),
          })
        : tab === 'links'
        ? h(EntityLinks, { kind: drawer.kind, id: drawer.id, filter, data, analysisLinks, node, onOpenEntity, onOpenRequirement, onOpenMode, onCloseFilter: onClearFilter })
        : isNode
          ? h('div', null,
              h('div', { className: 'ps-sec' },
                h('h3', null, 'Scene facts'),
                h('dl', { className: 'ps-nodefacts' },
                  h('dt', null, 'Node'), h('dd', null, String(node?.id ?? '—')),
                  h('dt', null, 'Type'), h('dd', null, String(node?.type ?? '—')),
                  h('dt', null, 'Source'), h('dd', null, String(node?.source ?? 'no source path')),
                  h('dt', null, 'View'), h('dd', null, String(drawer.view?.view?.title || drawer.view?.view?.viewId || '—')),
                ),
                node?.stale === true ? h('p', { className: 'muted' }, 'This node is marked stale by designmap: the source file changed after the scene was rendered.') : null,
              ),
              h('p', { className: 'muted' }, 'The node is a design-map node, not a state entity. Its requirement links come from the analysis trace; open Links to follow them.'),
            )
          : h('div', null,
              h('div', { className: 'ps-sec' },
                h('h3', null, 'Overview'),
                drawer.kind === 'task' || drawer.kind === 'test'
                  ? h('div', { className: 'ps-chiplist', style: { marginBottom: 6 } },
                      h('span', { className: 'muted' }, requirementIds.length === 1 ? 'Requirement: ' : 'Requirements: '),
                      requirementIds.length > 0
                        ? requirementIds.map((id) => h(TypeChip, { key: id, kind: 'req', id, onClick: () => onOpenEntity(id) }))
                        : h(Gap, { static: true }, drawer.kind === 'task' ? 'no requirement' : 'no requirement'),
                    )
                  : null,
                drawer.kind === 'task'
                  ? h('p', { className: 'ps-chiplist', style: { marginBottom: 6 } },
                      h('span', { className: 'muted' }, 'Tests: '),
                      (() => {
                        const tests = data.index.tests.filter((row) => Array.isArray(row.evidenceRefs) && row.evidenceRefs.some((ref) => ref.kind === 'task' && ref.id === drawer.id))
                        return tests.length > 0
                          ? tests.map((row) => h(TypeChip, { key: row.id, kind: 'test', id: row.id, onClick: () => onOpenEntity(row.id) }))
                          : h('span', { className: 'muted' }, 'none linked as evidence')
                      })(),
                    )
                  : null,
                drawer.kind === 'task'
                  ? h(TaskSpecifics, { fm, row: taskRow(indexRow ?? fm, data.entities, sessionsById), sessionsById, onOpenSession })
                  : null,
                drawer.kind === 'test' && (evidenceRefs.length > 0 || extraEvidence.length > 0)
                  ? h('p', { className: 'ps-chiplist', style: { marginBottom: 6 } },
                      h('span', { className: 'muted' }, 'Evidence: '),
                      evidenceRefs.map((ref, position) => h(TypeChip, {
                        key: `${ref.id}-${position}`,
                        kind: kindOfId(ref.id),
                        id: ref.id,
                        title: `${ref.kind ?? kindOfId(ref.id)} ${ref.id}; ${shortHash(ref.hash)}`,
                        onClick: data.entities.has(ref.id) ? () => onOpenEntity(ref.id) : undefined,
                        static: !data.entities.has(ref.id),
                      })),
                      extraEvidence.map((id, position) => h(TypeChip, {
                        key: `${id}-extra-${position}`,
                        kind: kindOfId(id),
                        id,
                        onClick: data.entities.has(id) ? () => onOpenEntity(id) : undefined,
                        static: !data.entities.has(id),
                      })),
                    )
                  : null,
                drawer.kind === 'req'
                  ? (Array.isArray(fm.criteria) && fm.criteria.length > 0
                      ? h('ol', { className: 'ps-criteria', style: { color: 'var(--ps-ink)' } }, fm.criteria.map((criterion, position) => h('li', { key: position }, String(criterion))))
                      : h('p', { className: 'muted' }, h(Gap, { static: true }, 'no criteria'), ' The state core rejects acceptance without criteria (`req_criteria_missing`).'))
                  : null,
                drawer.kind === 'task' && requirementIds.length === 0 && fm.chore !== true
                  ? h('p', { className: 'muted' }, h(Gap, { static: true }, 'no requirement'), ' The state core reports `task_req_missing` for a non-chore task.')
                  : null,
                drawer.kind === 'task' && fm.chore === true ? h('p', null, h('b', null, 'Chore: '), String(fm.choreReason ?? 'reason not recorded')) : null,
                drawer.kind === 'test'
                  ? h('dl', { className: 'ps-defs' },
                      h('dt', null, 'Command'), h('dd', null, typeof fm.command === 'string' && fm.command !== '' ? h('code', { className: 'ps-code' }, fm.command) : 'not recorded'),
                      h('dt', null, 'Author role'), h('dd', null, String(fm.authorRole ?? 'not recorded')),
                    )
                  : null,
                fm.analysisRef !== undefined && fm.analysisRef !== null
                  ? h('p', { className: 'muted', style: { marginTop: 6 } }, `Analysis: ${String(fm.analysisRef.requirementId ?? '')}`)
                  : null,
                entity?.error !== undefined ? h('p', { className: 'muted' }, `The entity file could not be read (${entity.error}); the index row is shown.`) : null,
              ),
              entity?.body !== undefined && typeof entity.body === 'string' && entity.body !== ''
                ? h('div', { className: 'ps-sec' },
                    h('h3', null, drawer.kind === 'test' ? 'Recorded evidence' : (drawer.kind === 'task' ? 'Objective' : 'Body')),
                    drawer.kind === 'test'
                      ? h(EvidenceBlock, { text: entity.body })
                      : h('pre', { className: 'ps-pre', tabIndex: 0 }, entity.body),
                  )
                : requirement !== null && String(requirement.text ?? '') !== ''
                  ? h('div', { className: 'ps-sec' },
                      h('h3', null, 'Body'),
                      h('pre', { className: 'ps-pre', tabIndex: 0 }, String(requirement.text)),
                    )
                  : drawer.kind === 'test'
                    ? h('div', { className: 'ps-sec' }, h('h3', null, 'Recorded evidence'), h('p', { className: 'muted' }, h(Gap, { static: true }, 'no red→green pair recorded'), ' A green result without a red run is not evidence; the state core refuses closure with `evidence_required`.'))
                    : null,
              drawer.kind === 'req' || drawer.kind === 'test' || drawer.kind === 'task'
                ? h(HistoryReview, { entityId: drawer.id, entityKind: drawer.kind, currentVersion: fm.version ?? fm.revision, history, reviews, reviewSummary })
                : null,
              updatedAt !== null
                ? h('p', { className: 'ps-meta', title: `updated ${updatedAt}${fm.createdAt === undefined ? '' : ` · created ${String(fm.createdAt)}`}` }, `Updated ${relativeLabel(updatedAt)}${fm.createdAt === undefined ? '' : ` · created ${relativeLabel(fm.createdAt)}`}`)
                : null,
            ),
    ),
  )
}

