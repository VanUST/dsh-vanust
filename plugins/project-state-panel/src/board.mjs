/* Board screen: the task table, the task card and the status editor. */
import { useVisibleTasks } from './visible-tasks.mjs'
import { SORT_TAGS, TASK_COLUMNS, TASK_STATUS_CHOICES, h, useRef, useState } from './core.mjs'
import { selectRows, listSearchText } from './list-rule.mjs'
import { isChoreTask, pinOrder, requirementIdsOf, runLabel, runOfSessions, runTitle, sortTasks, taskRow } from './store/tasks.mjs'
import { statusTone, titleOf } from './store/requirement-rows.mjs'
import { Empty, Status, TypeChip } from './components.mjs'

/* ---------- board mode ---------- */

/**
 * THE STATUS BADGE IS THE CONTROL. There is no second control repeating the state: the
 * tone-coloured badge itself is a native `<select>`, so clicking it opens the status list and
 * choosing one writes through the board. Native select keeps keyboard, screen-reader and
 * touch behaviour for free; the caret is CSS (`.ps-statuswrap::after`), not a second element
 * with its own text. Without a write path (no command transport) the plain read-only chip is
 * rendered instead, so a consumer of this component cannot offer a control that cannot work.
 */
export function StatusSelect({ taskId, status, onChange, busy }) {
  if (typeof onChange !== 'function') return h(Status, { status })
  const current = String(status ?? '')
  // A legacy row may carry a status the registry does not list (`paused` maps to blocked on
  // the mirror, but a hand-written TASK can say anything): it is still shown, as the selected
  // option, instead of the browser silently displaying the first choice.
  const choices = TASK_STATUS_CHOICES.includes(current) ? TASK_STATUS_CHOICES : (current === '' ? TASK_STATUS_CHOICES : [current, ...TASK_STATUS_CHOICES])
  return h('span', { className: 'ps-statuswrap' },
    h('select', {
      className: `ps-status ps-statusselect ${statusTone(current)}`,
      value: current,
      disabled: busy === true,
      'aria-label': `Status of ${taskId}: ${current || 'unknown'}. Choose another status to change it as the owner`,
      title: 'Click the status and pick another: as the owner this overrides the lifecycle rules, and the board records it in the state journal',
      onClick: (event) => event.stopPropagation(),
      onKeyDown: (event) => event.stopPropagation(),
      onChange: (event) => onChange(taskId, event.target.value),
    }, choices.map((choice) => h('option', { key: choice, value: choice }, choice))),
  )
}

/**
 * The drawer's status badge plus the one thing a click cannot carry: WHY the owner changed it.
 * The reason is optional and travels with the next pick (the journal event records it).
 */
export function TaskStatusBadge({ taskId, status, onChange, busy }) {
  const [reason, setReason] = useState('')
  return h('span', { className: 'ps-statuscontrol' },
    h(StatusSelect, { taskId, status, onChange: (id, next) => { onChange(id, next, reason); setReason('') }, busy }),
    h('input', {
      className: 'ps-input ps-reason',
      type: 'text',
      value: reason,
      maxLength: 200,
      disabled: busy === true,
      placeholder: 'Reason (optional)',
      'aria-label': `Why ${taskId} changes status (optional, recorded in the state journal)`,
      onClick: (event) => event.stopPropagation(),
      onChange: (event) => setReason(event.target.value),
    }),
  )
}

/**
 * One task on the board. The open action and the status badge are siblings — a card that
 * opens a drawer must not contain a nested control — so the badge sits in the card's corner
 * and the rest of the card is one button.
 */
function modelLabel(row) {
  return row.reasoningEffort ? row.model + ' · ' + row.reasoningEffort : row.model
}

export function Model({ row }) {
  if (!row.model) return h('span', { className: 'ps-meta' }, 'not measured')
  const title = 'Provider: ' + (row.provider || 'not recorded') + ' · Reasoning budget: ' + (row.reasoningEffort || 'not measured')
  return h('code', { className: 'ps-model', title }, modelLabel(row), row.modelCount > 1 ? ' +' + (row.modelCount - 1) : '')
}

export function TaskCard({ task, data, onOpen, sessionsById = {}, onChangeStatus, busy }) {
  const entity = data.entities.get(task.id)
  const fm = entity?.frontmatter ?? {}
  const tests = data.index.tests.filter((test) => Array.isArray(test.evidenceRefs) && test.evidenceRefs.some((ref) => ref.kind === 'task' && ref.id === task.id))
  const runs = data.runs ?? {}
  const route = taskRow(task, data.entities, sessionsById, runs)
  const { sessions } = route
  // THE CARD SAYS THE SAME THING THE LIST ROW SAYS (OV-4): working since the child linked, or
  // waiting for acceptance since it finished. One helper, so the two views cannot disagree.
  const run = runOfSessions(task.status ?? fm.status, sessions)
  const running = sessions.filter((session) => session.running).length
  const reqIds = requirementIdsOf(task, fm)
  const title = titleOf(entity, task.id)
  return h('div', { className: 'ps-card', 'data-task-id': task.id, 'data-status': task.status },
    h('button', {
      type: 'button',
      className: 'ps-cardopen',
      onClick: () => onOpen(task.id),
    },
      h('div', { className: 't' }, title, task.chore === true ? h('span', { className: 'ps-tag', title: 'Side work: the board keeps chores next to the tasks that carry a requirement' }, 'chore') : null),
      h('div', { className: 'ps-roleline' },
        task.role ? h('b', null, task.role) : null,
        task.preset ? h('span', { className: 'ps-meta' }, task.preset) : null,
        h(Model, { row: route }),
      ),
      h('div', { className: 'm' }, h(TypeChip, { kind: 'task', id: task.id, static: true })),
      h('div', { className: 'm' },
        task.break !== undefined && task.break !== null ? h('span', { className: 'ps-chip static', title: 'Options: ' + (task.break.options ?? []).join(' | ') + '; recommendation: ' + (task.break.recommendation ?? '') }, h('span', { className: 'mark' }), h('code', null, 'waits for the owner')) : null,
        task.checkpoint !== undefined && task.checkpoint !== null ? h('span', { className: 'ps-count', title: 'Checkpoint before preemption' }, h('b', null, String(task.checkpoint.step ?? 0) + '/' + String(task.checkpoint.total ?? 0)), ' steps') : null,
        task.class !== undefined && task.class !== 'committed' ? h('span', { className: 'ps-chip static', style: { '--ps-type': task.class === 'incident' ? '#EF4444' : '#38BDF8' } }, h('span', { className: 'mark' }), h('code', null, task.class + (task.severity === undefined ? '' : ' · ' + task.severity))) : null,
        reqIds.length > 0
          ? reqIds.map((id) => h(TypeChip, { key: id, kind: 'req', id, static: true }))
          : (task.chore === true ? null : h('span', { className: 'none' }, 'no requirement')),
        tests.length > 0 ? h('span', { className: 'ps-count' }, h('b', null, String(tests.length)), tests.length === 1 ? ' test' : ' tests') : h('span', { className: 'none' }, fm.status === 'done' ? 'no test' : ''),
      ),
      // WHO IS WORKING NOW, as a row of its own: a task can be active with an idle child,
      // and a running child is the claim the board must be able to show without opening it.
      sessions.length === 0 || taskTerminal(task.status ?? fm.status)
        ? null
        : h('div', { className: 'm', 'aria-label': `${running} of ${sessions.length} subagents running` },
            running > 0
              ? h('span', { className: 'ps-count', style: { color: 'var(--ps-ok)' } }, h('span', { className: 'ps-dot', 'aria-hidden': 'true' }), h('b', null, String(running)), ` of ${sessions.length} subagent${sessions.length === 1 ? '' : 's'} running`)
              : h('span', { className: 'ps-count', style: { color: 'var(--ps-muted)' } }, h('span', { className: 'ps-dot', 'aria-hidden': 'true' }), `${sessions.length} subagent${sessions.length === 1 ? '' : 's'} idle`),
            run === null ? null : h('span', { className: 'ps-run', title: runTitle({ run }) }, runLabel({ run })),
          ),
    ),
    // THE BADGE IS THE CONTROL, AND THE ONLY STATUS DISPLAY ON THE CARD: it sits in its own
    // row under the open button (a button must not contain another control), so the title
    // keeps the card's full width and nothing repeats the state.
    h('div', { className: 'ps-cardfoot' },
      h(StatusSelect, { taskId: task.id, status: task.status, onChange: onChangeStatus, busy }),
    ),
  )
}
/** A closed task has no open work to wait on: its idle children are history, not progress. */
export function taskTerminal(status) {
  const key = String(status ?? '')
  return key === 'done' || key === 'cancelled'
}

/** The accessible name of the progress cell: the same facts the parts draw, in one sentence. */
export function progressLabelOf(row) {
  const parts = []
  if (row.steps > 0) parts.push(`${row.stepsDone} of ${row.steps} steps done`)
  if (!taskTerminal(row.status) && row.sessions.length > 0) parts.push(row.running > 0 ? `${row.running} of ${row.sessions.length} subagent sessions running` : `${row.sessions.length} subagent session${row.sessions.length === 1 ? '' : 's'} idle`)
  return parts.length === 0 ? 'No steps and no subagent session are recorded on this task' : parts.join(', ')
}

export function TaskListTable({ rows, onOpenTask, onChangeStatus, statusBusy }) {
  // THE REQUIREMENT LINE EXISTS WHEN THERE IS A LINK. A chore used to fill this slot with a
  // "chore" chip, which read as if the chore were a requirement; it is now a quiet tag beside
  // the title, and the line is drawn only for a link or for a real gap ("no requirement").
  // One chip per link made a forty-requirement batch wider than the panel: two chips and a
  // counted "+N" keep the column fixed, and the full list is the title.
  const requirementLine = (row) => {
    if (row.reqIds.length === 0) {
      return row.chore ? null : h('div', { className: 'ps-reqline' }, h('span', { className: 'none' }, 'no requirement'))
    }
    return h('div', { className: 'ps-reqline', title: row.reqIds.join(', ') },
      row.reqIds.slice(0, 2).map((id) => h(TypeChip, { key: id, kind: 'req', id, static: true })),
      row.reqIds.length > 2
        ? h('span', { className: 'ps-chip static', title: row.reqIds.slice(2).join(', ') }, h('code', null, '+' + String(row.reqIds.length - 2)))
        : null,
    )
  }
  return h('table', { className: 'ps-table ps-tasklist' },
    h('thead', null, h('tr', null,
      h('th', { scope: 'col' }, 'Status'),
      h('th', { scope: 'col' }, 'Task'),
      h('th', { scope: 'col' }, 'Role'),
      h('th', { scope: 'col', className: 'ps-col-progress' }, 'Progress'),
      h('th', { scope: 'col', className: 'ps-col-updated' }, 'Updated'),
    )),
    h('tbody', null, rows.map((row) => h('tr', {
      key: row.id,
      'data-task-id': row.id,
      tabIndex: 0,
      onClick: () => onOpenTask(row.id),
      onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenTask(row.id) } },
      'aria-label': `${row.id}: ${row.title}, ${row.status}${row.role === '' ? '' : `, role ${row.role}`}${row.model === '' ? '' : `, model ${modelLabel(row)}`}${row.reqIds.length === 0 ? '' : `, requirement ${row.reqIds.join(', ')}`}`,
    },
      // THE BADGE ITSELF IS THE CONTROL (the list is the default view, so it must be here).
      // Its click stops at the badge; the row's click opens the drawer.
      h('td', null, h(StatusSelect, { taskId: row.id, status: row.status, onChange: onChangeStatus, busy: statusBusy === row.id })),
      h('td', null,
        h('div', { className: 'ps-cellchips' }, h(TypeChip, { kind: 'task', id: row.id, static: true })),
        h('div', { className: 'ps-tasktitle' },
          row.title,
          row.break !== undefined && row.break !== null ? h('span', { className: 'ps-meta', style: { marginLeft: 6, fontWeight: 400 } }, 'waits for the owner') : null,
          row.class !== undefined && row.class !== 'committed' ? h('span', { className: 'ps-meta', style: { marginLeft: 6, fontWeight: 400 } }, row.class + (row.severity === undefined ? '' : ' · ' + row.severity)) : null,
          row.chore ? h('span', { className: 'ps-tag', title: 'Side work: the board keeps chores next to the tasks that carry a requirement' }, 'chore') : null,
        ),
        requirementLine(row),
      ),
      h('td', { className: 'ps-rolecell' },
        h('div', null,
          h('b', null, row.role || (row.inline ? 'inline' : '')),
          row.preset === '' ? null : h('span', { className: 'ps-meta' }, row.preset),
          h(Model, { row }))),
      // NO NATIVE TOOLTIP HERE. At the right edge the browser's title bubble hung outside
      // the window (owner, 1737 px). The cell keeps the compact 0/6 and the full sentence
      // is the cell's accessible name, so nothing can paint past the table.
      // ONE LINE, AND ONLY WHAT WAS MEASURED. The cell used to stack "—" for the step count
      // above "1 live", which read as two numbers that belonged together. Now the parts are
      // separated by a dot and a part that has nothing to say is not drawn at all.
      h('td', { className: 'ps-updated ps-col-progress', 'aria-label': progressLabelOf(row) },
        h('span', { className: 'ps-progress' },
          row.steps > 0 ? h('span', { className: 'ps-steps', title: `${row.stepsDone} of ${row.steps} steps done` }, `${row.stepsDone}/${row.steps}`) : null,
          row.steps > 0 && !taskTerminal(row.status) && row.sessions.length > 0 ? h('span', { className: 'ps-sep', 'aria-hidden': 'true' }, '·') : null,
          taskTerminal(row.status) || row.sessions.length === 0
            ? null
            : h('span', { className: row.running > 0 ? 'ps-live on' : 'ps-live', title: `${row.running} of ${row.sessions.length} subagent sessions running now` },
                row.running > 0 ? h('span', { className: 'ps-dot', 'aria-hidden': 'true' }) : null,
                row.running > 0 ? `${row.running} live` : `${row.sessions.length} idle`),
          row.steps === 0 && (taskTerminal(row.status) || row.sessions.length === 0) ? h('span', { className: 'none' }, '—') : null,
        )),
      h('td', { className: 'ps-updated ps-col-updated' + (row.run === null ? '' : ' ps-running'), title: runTitle(row) }, runLabel(row)),
    ))),
  )
}
export function BoardMode({ remote, sessionId, data, setData, filter, onOpenTask, onClearFilter, view, sort, onView, onSort, sessionsById = {}, onChangeStatus, statusBusy, statusPinned = null, hideChores, onHideChores, listState, onListState }) {
  // The order of the previous paint, so a row whose status just changed can be kept in it.
  const orderRef = useRef(new Map())
  const [statusFilter, setStatusFilter] = useState(listState?.status ?? 'all')
  const [query, setQuery] = useState(listState?.query ?? '')
  const rememberList = (patch) => { if (typeof onListState === 'function') onListState(patch) }
  const boardRef = useVisibleTasks({ remote, sessionId, data, setData, view, filter, hideChores })
  // A FILTER MATCHES EVERY LINKED REQUIREMENT, not just `reqId`: a batch task carries
  // `reqIds` and used to disappear from a board filtered by one of them.
  const scoped = data.index.tasks.filter((task) => filter === null || requirementIdsOf(task, data.entities.get(task.id)?.frontmatter).includes(filter))
  if (data.index.tasks.length === 0) return h(Empty, { title: 'No tasks yet' }, h('p', null, 'The task board is a projection of state/task/. Tasks are created in the Tasks panel or by the orchestrator.'))
  if (filter !== null && scoped.length === 0) return h('div', null,
    h('p', { className: 'ps-kicker' }, 'Task board'),
    h('p', { className: 'ps-empty' }, `No task is linked to ${filter}. This is a traceability gap, not an empty board: `, h('button', { type: 'button', className: 'ps-gap', onClick: onClearFilter }, 'clear the filter'), ' to see every task.'),
  )
  // VIEW ONLY: the hidden rows stay in the projection and on the board; this filter decides
  // what is DRAWN, so hiding chores never touches state/ or .dsh/taskboard.json.
  const choreCount = scoped.filter((task) => isChoreTask(task, data.entities.get(task.id)?.frontmatter)).length
  const visible = hideChores === true ? scoped.filter((task) => !isChoreTask(task, data.entities.get(task.id)?.frontmatter)) : scoped
  const shown = statusFilter === 'all' ? visible : visible.filter((task) => task.status === statusFilter)
  const allHidden = hideChores === true && shown.length === 0 && scoped.length > 0
  const needle = String(query ?? '').trim().toLowerCase()
  const rowObjects = visible.map((task) => taskRow(task, data.entities, sessionsById, data.runs ?? {})).filter((row) => needle === '' || listSearchText(row).includes(needle))
  const rows = sort === 'oldest' || sort === 'newest'
    ? selectRows(rowObjects, { direction: sort === 'oldest' ? 'old' : 'new', status: statusFilter }, { timeOf: (row) => row.updatedAt ?? row.createdAt, statusOf: (row) => row.status, keyOf: (row) => row.id })
    : pinOrder(sortTasks(statusFilter === 'all' ? rowObjects : rowObjects.filter((row) => row.status === statusFilter), sort), statusPinned, orderRef.current)
  orderRef.current = new Map(rows.map((row, index) => [row.id, index]))
  const kicker = view === 'list' ? 'Task list' : 'Task board'
  return h('div', { ref: boardRef },
    h('p', { className: 'ps-kicker' }, filter === null ? kicker : `${kicker} · filtered by ${filter}`),
    h('div', { className: 'ps-subbar' },
      h('div', { className: 'ps-group', role: 'group', 'aria-label': 'Task view' },
        h('button', { type: 'button', className: view === 'board' ? 'on' : '', 'aria-pressed': view === 'board', title: 'Group tasks by status', onClick: () => onView('board') }, 'Board'),
        h('button', { type: 'button', className: view === 'list' ? 'on' : '', 'aria-pressed': view === 'list', title: 'Read tasks as a sortable table', onClick: () => onView('list') }, 'List'),
      ),
      h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'),
        h('input', { type: 'search', value: query, placeholder: 'id, title, requirement', onChange: (event) => { setQuery(event.target.value); rememberList({ query: event.target.value }) } })),
      h('label', { className: 'ps-field' }, h('span', null, 'Status'),
        h('select', { value: statusFilter, onChange: (event) => { setStatusFilter(event.target.value); rememberList({ status: event.target.value }) } },
          h('option', { value: 'all' }, 'All'),
          TASK_COLUMNS.map((column) => h('option', { key: column.id, value: column.statuses[0] }, column.label)),
        )),
      view === 'list'
        ? h('div', { className: 'ps-group', role: 'group', 'aria-label': 'Sort tasks' }, SORT_TAGS.map((tag) => h('button', {
            key: tag.id,
            type: 'button',
            className: sort === tag.id ? 'on' : '',
            'aria-pressed': sort === tag.id,
            title: tag.title,
            onClick: () => onSort(tag.id),
          }, tag.label)))
        : null,
      // ONE BUTTON, BOTH VIEWS. The count is the chore tasks in the current requirement
      // filter, so the control says what it would hide before it is pressed.
      h('div', { className: 'ps-group', role: 'group', 'aria-label': 'Task visibility' },
        h('button', {
          type: 'button',
          className: hideChores === true ? 'on' : '',
          'aria-pressed': hideChores === true,
          disabled: choreCount === 0,
          title: choreCount === 0
            ? 'No chores here'
            : `${choreCount} chore task${choreCount === 1 ? '' : 's'} in this view; ${hideChores === true ? 'hidden' : 'shown'}. Hiding is a view setting: no file is written.`,
          onClick: () => onHideChores(hideChores !== true),
        }, `Hide chores (${choreCount})`),
      ),
      h('span', { className: 'ps-meta' }, `${rows.length} task${rows.length === 1 ? '' : 's'}`),
    ),
    view === 'list'
      ? (allHidden
          ? h('p', { className: 'ps-empty' }, `Every task in this view is a chore (${choreCount}) and chore tasks are hidden. `, h('button', { type: 'button', className: 'ps-gap', onClick: () => onHideChores(false) }, 'Show chores'), ' to see them.')
          : h('div', { className: 'ps-tablewrap' }, h(TaskListTable, { rows, onOpenTask, onChangeStatus, statusBusy })))
      : (allHidden
          ? h('p', { className: 'ps-empty' }, `Every task in this view is a chore (${choreCount}) and chore tasks are hidden. `, h('button', { type: 'button', className: 'ps-gap', onClick: () => onHideChores(false) }, 'Show chores'), ' to see them.')
          : h('div', { className: 'ps-board' }, TASK_COLUMNS.map((column) => {
          const items = shown.filter((task) => column.statuses.includes(task.status))
          return h('div', { className: 'ps-col', key: column.id, role: 'group', 'aria-label': `${column.label} tasks`, 'data-status': column.statuses[0] },
            h('h2', null, column.label, h('span', { className: 'n' }, String(items.length))),
            items.length === 0
              ? h('div', { className: 'ps-empty', style: { padding: '6px 2px', fontSize: 11 } }, '—')
              : items.map((task) => h(TaskCard, { task, data, onOpen: onOpenTask, sessionsById, key: task.id, onChangeStatus, busy: statusBusy === task.id })),
          )
        }))),
  )
}

