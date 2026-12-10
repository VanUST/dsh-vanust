/* @cc/dsh-project-state-panel — the Project state panel.
 *
 * One panel, four modes over ONE selection:
 *   Requirements   the REQ registry with criteria and its gaps
 *   Board          TASK grouped by status, filtered by the selected REQ
 *   Design map     the designmap PAGE EDITOR over designmap/pages/*.excalidraw (v2 P2)
 *   Tests & trace  TEST rows and the REQ x TASK/TEST/DECISION matrix
 *
 * Data: `state/views/index.json` is the link contract. The entity files under
 * `state/req|task|test|decision/` are read only for the fields index.json does not carry
 * (title, criteria, body, command, revision); the panel never parses a markdown projection.
 * The map-to-requirement link comes from the analysis records (`docs/analysis/*.json`,
 * `trace[].componentId`), because index.json carries no map link; the matcher is exact id,
 * dotted suffix, then `node.id = <componentId>`.
 *
 * Writes: TWO, both the owner's, both through the command Remote. The status badge (in the list,
 * on a board card and in the task drawer) runs the taskboard's `owner-status` op, because the
 * board owns that row. The Edit tab runs the state core's `/state` command for any field of a
 * REQ, TASK or TEST: the core writes, checks the revision, journals `origin: human` and marks the
 * field as the owner's own (`manualFields`), so a later mirror leaves it alone. The panel writes
 * no file itself, and the header badge says so.
 */
window.__ModuleLoader__.load({
  id: '@cc/dsh-project-state-panel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const designmap = require('@cc/dsh-designmap')
    // v2 P2: the design map mode hosts the PAGE EDITOR, not the v1 React Flow scene. The client
    // external stays in package.json; only the import target changes.
    const PageEditor = designmap !== null && typeof designmap === 'object' ? designmap.PageEditor : undefined
    const createDesignmapHost = designmap !== null && typeof designmap === 'object' ? designmap.createRemoteHost : undefined

    const PANEL_ID = 'project-state'
    const SESSION_KEY = 'dsh:project-state-panel:session'
    // A WINDOW EVENT, NOT A SHARED STORE. The panel and the session header are two slots of the
    // same document, so a status the owner just wrote can move the header counters immediately
    // instead of waiting for their five-second poll (REQ-136: the panel shows the new status
    // without a reload).
    const STATE_CHANGED_EVENT = 'dsh:project-state-changed'
    const INDEX_PATH = 'state/views/index.json'
    // THE BADGE'S OWN PROJECTION. The session header polls it every five seconds; index.json is
    // the panel's first paint, not a five-second tax (463 017 B on this workspace).
    const COUNTERS_PATH = 'state/views/counters.json'
    // The coverage matrix is its own projection: it is read on its own, never folded into
    // index.json or cases.json (their formats stay as they are).
    const COVERAGE_PATH = 'state/views/coverage.json'
    // THE MACHINE PLAN the Plan screen draws (ARCH-PANEL-PLAN-1). The core derives the groups and
    // the counters; the screen reads this file once with the panel and never groups anything.
    const PLAN_PATH = 'state/views/plan.json'
    // The human plan beside it: what the screen points at when the machine plan is not measured.
    const PLAN_MD_PATH = 'state/views/plan.md'
    // THE DOCUMENT REGISTRY: one row per live document with its path, review date and size.
    const DOCS_PATH = 'state/views/docs.json'
    const ANALYSIS_DIR = 'docs/analysis'
    const KIND_DIR = { req: 'req', task: 'task', test: 'test', decision: 'decision' }
    const KIND_LABEL = { req: 'REQ', task: 'TASK', test: 'TEST', decision: 'DEC', evidence: 'EVIDENCE', node: 'NODE' }
    const KIND_NAME = { req: 'Requirement', task: 'Task', test: 'Test', decision: 'Decision', evidence: 'Evidence', node: 'Map node' }
    // The prototype's entity grammar: one colour per type, used only as the chip marker and
    // as a tint; the text stays the theme's ink so contrast does not depend on the type.
    const TYPE_COLOR = { req: '#FFB020', task: '#38BDF8', test: '#A3E635', decision: '#E879F9', evidence: '#22D3EE', node: '#94A3B8' }
    const TASK_COLUMNS = [
      { id: 'open', label: 'Open', statuses: ['open'] },
      { id: 'active', label: 'Active', statuses: ['active'] },
      { id: 'needs-rebrief', label: 'Needs a new brief', statuses: ['needs-rebrief'] },
      { id: 'review', label: 'Review', statuses: ['review'] },
      { id: 'blocked', label: 'Blocked', statuses: ['blocked'] },
      { id: 'done', label: 'Done', statuses: ['done', 'cancelled'] },
    ]
    // Relevance is the owner's reading order (D3): work in flight first, history at the bottom.
    // Inside a status the task that has moved furthest comes first, then the newest update, then id.
    const STATUS_RELEVANCE = { active: 0, blocked: 1, review: 2, open: 3, done: 4, cancelled: 5 }
    const SORT_TAGS = [
      { id: 'relevance', label: 'Relevance', title: 'Active, blocked, review, open, done, cancelled; then more steps done, newest update, id' },
      { id: 'updated', label: 'Updated', title: 'Newest update first' },
      { id: 'status', label: 'Status', title: 'Status name A–Z, newest update, id' },
      { id: 'title', label: 'Title', title: 'Task title A–Z, id' },
    ]
    // THE OWNER'S STATUS CONTROL offers the statuses the TASK registry holds, including the one
    // that used to be invisible: `needs-rebrief` (the board maps it to open in the register, and
    // the panel showed that as a fresh task). `paused` is a board state the register maps to
    // blocked, so offering it here would show a status the panel cannot read back.
    const TASK_STATUS_CHOICES = ['open', 'active', 'needs-rebrief', 'review', 'blocked', 'done', 'cancelled']

    function statusRank(status) {
      return Object.prototype.hasOwnProperty.call(STATUS_RELEVANCE, status) ? STATUS_RELEVANCE[status] : 6
    }

    function byIdAsc(left, right) {
      return String(left.id).localeCompare(String(right.id))
    }

    /**
     * THE ROW THE OWNER JUST CHANGED KEEPS ITS PLACE. Sorting by relevance puts a closed task at
     * the bottom of the board, so the row jumped thousands of pixels and every row between moved
     * while the request was still in flight. A pinned id is put back at the index it had on the
     * previous paint; the pin ends on the next deliberate action (another sort, view or filter,
     * or a fresh panel), when the board is free to settle into its own order.
     */
    function pinOrder(sorted, pinnedIds, previous) {
      if (pinnedIds === null || pinnedIds === undefined || pinnedIds.size === 0) return sorted
      const list = sorted.slice()
      for (const id of pinnedIds) {
        const at = list.findIndex((row) => row.id === id)
        const was = previous.get(id)
        if (at === -1 || was === undefined || was === at) continue
        const moved = list.splice(at, 1)
        list.splice(Math.min(was, list.length), 0, moved[0])
      }
      return list
    }

    /** A copy, sorted: the callers pass projection rows and must never see them reordered. */
    function sortTasks(rows, sort) {
      const list = Array.isArray(rows) ? rows.slice() : []
      if (sort === 'updated') {
        return list.sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')) || byIdAsc(left, right))
      }
      if (sort === 'status') {
        return list.sort((left, right) => String(left.status ?? '').localeCompare(String(right.status ?? '')) || String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')) || byIdAsc(left, right))
      }
      if (sort === 'title') {
        return list.sort((left, right) => String(left.title ?? '').toLowerCase().localeCompare(String(right.title ?? '').toLowerCase()) || byIdAsc(left, right))
      }
      return list.sort((left, right) => (statusRank(left.status) - statusRank(right.status))
        || ((Number(right.stepsDone) || 0) - (Number(left.stepsDone) || 0))
        || String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? ''))
        || byIdAsc(left, right))
    }

    /** Unfinished = not done and not cancelled; active = the status "active" itself. */
    function taskCounts(tasks) {
      let unfinished = 0
      let active = 0
      for (const row of Array.isArray(tasks) ? tasks : []) {
        if (row?.status === 'active') active += 1
        if (row?.status !== 'done' && row?.status !== 'cancelled') unfinished += 1
      }
      return { unfinished, active }
    }

    /** The root session of a chat: a child's work is the chat's work (same walk as the taskboard). */
    function chatRootOf(sessionId, sessionsById) {
      if (typeof sessionId !== 'string' || sessionId === '') return ''
      let id = sessionId
      for (let hop = 0; hop < 8; hop += 1) {
        const parent = sessionsById?.[id]?.parentId
        if (typeof parent !== 'string' || parent === '') break
        if (sessionsById?.[parent] === undefined) break
        id = parent
      }
      return id
    }

    /** Live child sessions of this chat: a running subagent of the chat root, never the current one. */
    function activeSubagents(sessionsById, sessionId) {
      if (typeof sessionId !== 'string' || sessionId === '') return 0
      const root = chatRootOf(sessionId, sessionsById)
      let count = 0
      for (const [id, summary] of Object.entries(sessionsById ?? {})) {
        if (id === sessionId) continue
        if (summary?.origin !== 'subagent' || summary?.running !== true) continue
        if (chatRootOf(id, sessionsById) === root) count += 1
      }
      return count
    }

    /**
     * One list row: index.json carries id/status/reqId (and sometimes steps), the entity
     * frontmatter carries title, steps/stepsDone, reqIds and updatedAt. Read-only merge.
     */
    /**
     * THE RUN A ROW SHOWS: a child the board reports running is «работает» since it linked to
     * this task; a task in review whose child finished is «ждёт приёмки» since that moment. Both
     * facts are the board's (startedAt/endedAt of the child row), never the session's creation
     * time - a reused role session would make fresh work read as hours old (OV-4).
     */
    function runOfSessions(status, sessions) {
      const working = sessions.filter((session) => session?.run?.state === 'working')
      if (working.length > 0) {
        const starts = working.map((session) => (typeof session.run.startedAt === 'string' ? session.run.startedAt : '')).filter((value) => value !== '').sort()
        return { state: 'working', at: starts[0] ?? '', childSessionId: working[0].sessionId }
      }
      const waiting = sessions.filter((session) => session?.run?.state === 'waiting')
      if (status === 'review' && waiting.length > 0) {
        const ends = waiting.map((session) => (typeof session.run.endedAt === 'string' ? session.run.endedAt : '')).filter((value) => value !== '').sort()
        return { state: 'waiting', at: ends[ends.length - 1] ?? '', childSessionId: waiting[0].sessionId }
      }
      return null
    }

    /**
     * The row's time cell. Without a run it keeps the old fact (when the row last changed); with
     * one it names the state the owner asked for and how long it has held.
     */
    function runLabel(row, nowMs = Date.now()) {
      const run = row?.run ?? null
      if (run === null) return relativeLabel(row?.updatedAt, nowMs)
      const state = run.state === 'working' ? 'working' : 'awaiting acceptance'
      const since = durationLabel(run.at, nowMs)
      return since === '' ? state : state + ' · ' + since
    }

    /** The full timestamps behind the label, so nothing is lost to the short form. */
    function runTitle(row) {
      const run = row?.run ?? null
      if (run === null) return row?.updatedAt === '' || row?.updatedAt === undefined ? 'No updatedAt in the projection' : row.updatedAt
      const what = run.state === 'working' ? 'Current run started' : 'Child finished, waiting for acceptance'
      const at = run.at === '' ? 'at a time the board did not record' : run.at
      return `${what} ${at}${run.childSessionId === '' ? '' : ' · child ' + run.childSessionId}`
    }

    function taskRow(task, entities, sessionsById = {}, runs = {}) {
      const entity = typeof entities?.get === 'function' ? entities.get(task.id) : undefined
      const fm = entity?.frontmatter ?? {}
      // The index carries the step COUNT; the planned list is in the entity file the drawer
      // fetches on open (a list per task was what pushed the index over one gateway page).
      const steps = typeof task.steps === 'number'
        ? task.steps
        : (Array.isArray(task.steps) ? task.steps.length : (Array.isArray(fm.steps) ? fm.steps.length : 0))
      const rawDone = task.stepsDone !== undefined ? task.stepsDone : fm.stepsDone
      const stepsDone = typeof rawDone === 'number' && Number.isFinite(rawDone) ? rawDone : 0
      const reqIds = requirementIdsOf(task, fm)
      const sessions = taskSessions({ ...fm, status: task.status ?? fm.status }, sessionsById, runs)
      // THE MODEL ROUTE OF THE ROW, deduplicated across its sessions: a task usually has one, a
      // batch can have several. The first is drawn and the rest become "+N" on the same chip.
      const models = []
      let provider = ''
      for (const session of sessions) {
        if (session.model === '') continue
        if (provider === '') provider = session.provider
        if (!models.includes(session.model)) models.push(session.model)
      }
      return {
        id: task.id,
        status: task.status,
        title: titleOf(entity, typeof task.title === 'string' && task.title !== '' ? task.title : task.id),
        human: task.human ?? fm.human,
        reqIds,
        chore: task.chore === true || fm.chore === true,
        steps,
        stepsDone,
        updatedAt: String(fm.updatedAt ?? task.updatedAt ?? ''),
        role: typeof task.role === 'string' && task.role !== '' ? task.role : (typeof fm.role === 'string' ? fm.role : ''),
        preset: typeof task.preset === 'string' && task.preset !== '' ? task.preset : (typeof fm.preset === 'string' ? fm.preset : ''),
        model: models[0] ?? '',
        modelCount: models.length,
        provider,
        inline: task.inline === true || fm.inline === true,
        sessions,
        // LIVE, NOT THE STATUS: a task stays `active` until it is accepted, while its child
        // may be idle or gone. The count is what the list shows beside the status.
        running: sessions.filter((session) => session.running).length,
        run: runOfSessions(task.status ?? fm.status, sessions),
      }
    }

    /**
     * THE REQUIREMENTS ONE TASK IS LINKED TO. A batch task carries `reqIds` and no `reqId`; the
     * card and the drawer used to read only `reqId`, so a task with two requirements read as
     * "no requirement" there and vanished from a board filtered by either one. One helper, used
     * by the list, the card, the drawer, the filter and the header count, so the four cannot
     * disagree again. Both spellings are folded: the row's and the entity's.
     */
    function requirementIdsOf(row, fm = {}) {
      const single = typeof row?.reqId === 'string' && row.reqId !== ''
        ? [row.reqId]
        : (typeof fm?.reqId === 'string' && fm.reqId !== '' ? [fm.reqId] : [])
      const listed = Array.isArray(row?.reqIds) ? row.reqIds : (Array.isArray(fm?.reqIds) ? fm.reqIds : [])
      const ids = []
      for (const value of [...listed, ...single]) {
        const id = String(value ?? '').trim()
        if (id !== '' && !ids.includes(id)) ids.push(id)
      }
      return ids
    }

    /**
     * IS THIS A CHORE? A chore is work the board keeps next to the requirement-linked tasks and
     * that the owner may want out of the view. The index row carries the flag; an older or a
     * hand-written TASK may only carry it in its frontmatter, so both are read.
     */
    function isChoreTask(row, fm = {}) {
      return row?.chore === true || fm?.chore === true
    }

    /**
     * The `/taskboard` request for one owner status change: the board id the TASK records, the
     * target status and the reason. A TASK without a board row is refused with `no_board_row`
     * instead of writing a status the next mirror would overwrite.
     */
    function taskStatusRequest(entity, status) {
      const fm = entity?.frontmatter ?? {}
      const boardId = typeof fm.boardId === 'string' ? fm.boardId.trim() : ''
      if (boardId === '') {
        return { ok: false, code: 'no_board_row', message: 'this TASK has no board row (boardId), so the panel cannot change its status' }
      }
      if (!TASK_STATUS_CHOICES.includes(status)) {
        return { ok: false, code: 'status_invalid', message: `status "${String(status)}" is not one of ${TASK_STATUS_CHOICES.join(', ')}` }
      }
      return { ok: true, boardId, status }
    }

    /**
     * One `/taskboard` reply, as the command Remote returns it: `value.result` is
     * `{kind:'success', text}` or `{kind:'error', text: "taskboard: CODE; message"}`. A refusal
     * keeps its code so the panel can quote it rather than paraphrase.
     */
    function parseTaskboardReply(result) {
      if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the taskboard command returned no result' }
      if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
      const outcome = result.value?.result
      if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the taskboard command returned no result' }
      if (outcome.kind === 'error') {
        const text = String(outcome.text ?? '')
        const match = /^taskboard:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
        if (match === null) return { ok: false, code: 'command_failed', message: text }
        return { ok: false, code: match[1], message: match[2] }
      }
      if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the taskboard command returned an unexpected result' }
      let payload
      try {
        payload = JSON.parse(outcome.text)
      } catch (error) {
        return { ok: false, code: 'command_result_invalid', message: errorText(error) }
      }
      if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the taskboard command returned no payload' }
      if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the taskboard command refused the change' }
      return { ok: true, payload }
    }

    /** One `/taskboard` op through the command Remote; the same transport the Tasks panel uses. */
    async function runTaskboard(remote, sessionId, op) {
      if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
        return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the status cannot be changed' }
      }
      let result
      try {
        result = await remote.commands.execute(sessionId, `/taskboard ${JSON.stringify(op)}`, [])
      } catch (error) {
        return { ok: false, code: 'command_failed', message: errorText(error) }
      }
      return parseTaskboardReply(result)
    }

    /**
     * Change one task status AS THE OWNER. The board owns a task's status, so the write goes
     * there (`owner-status`, a compare-and-set on the revision the panel just read), and the
     * mirror moves the TASK in `state/` and the projections with it. The panel itself writes no
     * file: it reads the TASK for its `boardId`, reads the row's revision, then asks the board.
     */
    async function changeTaskStatus(remote, sessionId, { taskId, status, reason = '', signal }) {
      const entity = await loadEntity(remote, sessionId, taskId, 'task', signal)
      if (entity.error !== undefined) return { ok: false, code: 'entity_unreadable', message: entity.error }
      const plan = taskStatusRequest(entity, status)
      if (plan.ok !== true) return plan
      const got = await runTaskboard(remote, sessionId, { op: 'get', id: plan.boardId })
      if (got.ok !== true) return got
      const boardTask = got.payload.task
      // TWO FACTS, TWO CODES. A TASK whose `boardId` is not on the board has no row to compare a
      // revision against, and blaming "no revision" sent the owner looking for a stale row that
      // was never there. The board answers `not_found` for that case now; this branch keeps a
      // server that still answers `{ok:true}` from reading as a revision problem.
      if (boardTask === null || typeof boardTask !== 'object') {
        return { ok: false, code: 'no_board_row', message: `the board has no row ${plan.boardId}, so the panel cannot change this status` }
      }
      if (!Number.isSafeInteger(boardTask.revision)) {
        return { ok: false, code: 'command_result_invalid', message: `the board row ${plan.boardId} carries no revision` }
      }
      const applied = await runTaskboard(remote, sessionId, {
        op: 'owner-status',
        id: plan.boardId,
        expectedRevision: boardTask.revision,
        status,
        ...(String(reason ?? '').trim() === '' ? {} : { reason: String(reason).trim().slice(0, 1000) }),
      })
      if (applied.ok !== true) return applied
      return { ok: true, payload: applied.payload, boardId: plan.boardId }
    }

    // ── THE OWNER'S HAND EDIT ───────────────────────────────────────────────────────────────
    // The Edit tab writes ONLY through the state core: `/state` is the same command Remote the
    // status control uses for `/taskboard`. The core is the single writer, so the revision, the
    // journal and the projections stay consistent, and the entity records which fields the
    // owner has taken over (`manualFields`), so a later mirror leaves them alone until the
    // owner releases them. The panel still writes no file: pointing it at the workspace files
    // would bypass the lock and let a mirror overwrite the edit on its next pass.
    const EDIT_STATUS_CHOICES = {
      req: ['proposed', 'open', 'accepted', 'done', 'rejected', 'dropped'],
      task: TASK_STATUS_CHOICES,
      test: ['unverified', 'verified', 'failing', 'stale'],
    }
    const EDIT_FIELDS = {
      req: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'status', label: 'Status', type: 'status' },
        { key: 'source', label: 'Source', type: 'select', options: ['agent', 'human'] },
        { key: 'criteria', label: 'Criteria', type: 'list', hint: 'One per line. Edits do not recompute the frozen criteria hash, which keeps saying what the source accepted.' },
        { key: 'reason', label: 'Reason', type: 'textarea', rows: 2, hint: 'The "why" the source gave (a deferral, a rejection, a correction).' },
        { key: 'body', label: 'Text', type: 'body', rows: 8, hint: 'The requirement text itself.' },
      ],
      task: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'status', label: 'Status', type: 'status', hint: 'The board owns a task status: a value set here stays until you release it.' },
        { key: 'reqIds', label: 'Requirements', type: 'list', hint: 'REQ ids, one per line. The first becomes the task\'s primary requirement.' },
        { key: 'ownerRole', label: 'Owner role', type: 'text' },
        { key: 'role', label: 'Role', type: 'text' },
        { key: 'preset', label: 'Preset', type: 'text' },
        { key: 'scope', label: 'Scope', type: 'list', hint: 'One item per line.' },
        { key: 'nonScope', label: 'Non-scope', type: 'list', hint: 'One item per line.' },
        { key: 'acceptance', label: 'Acceptance', type: 'acceptance', hint: 'One per line. A line that keeps its exact wording keeps its done mark.' },
        { key: 'steps', label: 'Steps', type: 'list', hint: 'One per line; the plan and its progress are frozen together.' },
        { key: 'stepsDone', label: 'Steps done', type: 'number', hint: 'Leave empty to clear.' },
        { key: 'chore', label: 'Chore (no requirement)', type: 'bool' },
        { key: 'choreReason', label: 'Chore reason', type: 'text' },
        { key: 'reason', label: 'Blocked reason', type: 'text' },
        { key: 'resultSummary', label: 'Result summary', type: 'textarea', rows: 3 },
        { key: 'resultEvidence', label: 'Result evidence', type: 'list', hint: 'One per line.' },
        { key: 'resultArtifacts', label: 'Result artifacts', type: 'list', hint: 'One per line.' },
        { key: 'body', label: 'Objective', type: 'body', rows: 6, hint: 'The task text: what it is for.' },
      ],
      test: [
        { key: 'title', label: 'Title', type: 'text' },
        { key: 'status', label: 'Status', type: 'status' },
        { key: 'reqId', label: 'Requirement', type: 'text', hint: 'The REQ this test protects.' },
        { key: 'authorRole', label: 'Author role', type: 'text' },
        { key: 'testPath', label: 'Test path', type: 'text' },
        { key: 'command', label: 'Run command', type: 'text' },
        { key: 'evidenceRefs', label: 'Evidence refs', type: 'list', hint: 'One per line; the case library writes these when a run passes.' },
        { key: 'body', label: 'Description', type: 'body', rows: 6, hint: 'What the test proves.' },
      ],
    }
    /** Keys the core owns: shown read-only so the owner sees why they are not text boxes. */
    const EDIT_READONLY = ['id', 'revision', 'createdAt', 'updatedAt', 'analysisRef', 'boardId', 'caseId', 'criteriaHash', 'frozenHash', 'links', 'sessions', 'manualAt']

    /** The form's initial values, one string per control, from the entity as read. */
    function initialDraft(entity, kind) {
      const fm = entity?.frontmatter ?? {}
      const draft = {}
      for (const field of EDIT_FIELDS[kind] ?? []) {
        if (field.type === 'body') draft[field.key] = String(entity?.body ?? '')
        else if (field.type === 'acceptance') draft[field.key] = (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => String(row?.text ?? row ?? '')).filter((text) => text !== '').join('\n')
        else if (field.type === 'list') draft[field.key] = listOf(fm[field.key]).join('\n')
        else if (field.type === 'number') draft[field.key] = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
        else if (field.type === 'bool') draft[field.key] = fm[field.key] === true
        else draft[field.key] = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
      }
      // A TASK may carry one `reqId` (older rows) or a `reqIds` batch: the form edits one list.
      if (kind === 'task') {
        draft.reqIds = [...new Set([...(fm.reqId === undefined || fm.reqId === '' ? [] : [String(fm.reqId)]), ...listOf(fm.reqIds)])].join('\n')
      }
      return draft
    }

    /**
     * What changed, as the core's patch. Only changed fields are sent, so a save cannot
     * silently take ownership of a field the owner did not touch. An acceptance line keeps its
     * done mark when its exact wording is unchanged; a new line starts not done.
     */
    function buildEditPatch(entity, kind, draft) {
      const fm = entity?.frontmatter ?? {}
      const patch = {}
      const acceptanceDone = new Map(
        (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => [String(row?.text ?? row ?? ''), row?.done === true]),
      )
      for (const field of EDIT_FIELDS[kind] ?? []) {
        const value = draft[field.key]
        if (field.type === 'list' || field.type === 'acceptance') {
          const lines = String(value ?? '').split('\n').map((line) => line.trim()).filter((line) => line !== '')
          const current = field.key === 'reqIds' && kind === 'task'
            ? [...new Set([...(fm.reqId === undefined || fm.reqId === '' ? [] : [String(fm.reqId)]), ...listOf(fm.reqIds)])]
            : listOf(fm[field.key])
          const next = field.type === 'acceptance' ? lines.map((text) => ({ text, done: acceptanceDone.get(text) === true })) : lines
          const currentRows = field.type === 'acceptance'
            ? (Array.isArray(fm.acceptance) ? fm.acceptance : []).map((row) => ({ text: String(row?.text ?? row ?? ''), done: row?.done === true }))
            : current
          if (JSON.stringify(next) !== JSON.stringify(currentRows)) patch[field.key] = next
        } else if (field.type === 'number') {
          const text = String(value ?? '').trim()
          const current = fm[field.key]
          if (text === '') {
            if (current !== undefined) patch[field.key] = null
          } else {
            const number = Number(text)
            if (Number.isSafeInteger(number) && number !== current) patch[field.key] = number
          }
        } else if (field.type === 'bool') {
          if (Boolean(value) !== (fm[field.key] === true)) patch[field.key] = Boolean(value)
        } else if (field.type === 'body') {
          if (String(value ?? '') !== String(entity?.body ?? '')) patch.body = String(value ?? '')
        } else {
          const text = field.key === 'title' ? String(value ?? '').trim() : String(value ?? '')
          const current = fm[field.key] === undefined || fm[field.key] === null ? '' : String(fm[field.key])
          if (text !== current) patch[field.key] = text
        }
      }
      // The requirement list is one value in two keys: the first becomes `reqId` so older
      // readers (and the board's single-requirement path) keep working.
      if (kind === 'task' && Array.isArray(patch.reqIds)) patch.reqId = patch.reqIds[0] ?? ''
      return patch
    }

    /** One `/state` reply: `{kind:'success'|'error', text}`, errors as `state: CODE; message`. */
    function parseStateReply(result) {
      if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the state command returned no result' }
      if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
      const outcome = result.value?.result
      if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the state command returned no result' }
      if (outcome.kind === 'error') {
        const text = String(outcome.text ?? '')
        const match = /^state:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
        if (match === null) return { ok: false, code: 'command_failed', message: text }
        return { ok: false, code: match[1], message: match[2] }
      }
      if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the state command returned an unexpected result' }
      let payload
      try {
        payload = JSON.parse(outcome.text)
      } catch (error) {
        return { ok: false, code: 'command_result_invalid', message: errorText(error) }
      }
      if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the state command returned no payload' }
      if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the state command refused the change' }
      return { ok: true, payload }
    }

    async function runStateCommand(remote, sessionId, op) {
      if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
        return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so the entity cannot be edited' }
      }
      let result
      try {
        result = await remote.commands.execute(sessionId, `/state ${JSON.stringify(op)}`, [])
      } catch (error) {
        return { ok: false, code: 'command_failed', message: errorText(error) }
      }
      return parseStateReply(result)
    }

    /**
     * Save a hand edit. `expectedRevision` is the revision of the file the form was built from;
     * a refusal keeps its code (`revision_conflict`, `status_invalid`, `field_not_editable`) so
     * the panel quotes the core instead of paraphrasing it.
     */
    async function editStateEntity(remote, sessionId, { id, kind, expectedRevision, patch, release }) {
      if (typeof id !== 'string' || id === '') return { ok: false, code: 'id_required', message: 'the edit has no entity id' }
      if (!Number.isInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: `the form has no revision for ${id}; close and reopen it` }
      const op = { op: 'edit', id, expectedRevision, ...(Object.keys(patch ?? {}).length === 0 ? {} : { patch }), ...(Array.isArray(release) && release.length > 0 ? { release } : {}) }
      return runStateCommand(remote, sessionId, op)
    }

    /** One /analysis reply: {kind:'success'|'error'}, errors as 'analysis: CODE; message'. */
    function parseAnalysisReply(result) {
      if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the analysis command returned no result' }
      if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
      const outcome = result.value?.result
      if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no result' }
      if (outcome.kind === 'error') {
        const text = String(outcome.text ?? '')
        const match = /^analysis:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
        if (match === null) return { ok: false, code: 'command_failed', message: text }
        return { ok: false, code: match[1], message: match[2] }
      }
      if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the analysis command returned an unexpected result' }
      let payload
      try {
        payload = JSON.parse(outcome.text)
      } catch (error) {
        return { ok: false, code: 'command_result_invalid', message: errorText(error) }
      }
      if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the analysis command returned no payload' }
      if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the analysis command refused the change' }
      return { ok: true, payload }
    }

    async function runAnalysisCommand(remote, sessionId, op) {
      if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
        return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a requirement cannot be edited' }
      }
      let result
      try {
        result = await remote.commands.execute(sessionId, '/analysis ' + JSON.stringify(op), [])
      } catch (error) {
        return { ok: false, code: 'command_failed', message: errorText(error) }
      }
      return parseAnalysisReply(result)
    }

    /** The intake operation the panel sends; the service owns the quote and authority rules. */
    function intakeDraftRequest({ initiative, text, quote, source }) {
      return { op: 'intake', action: 'draft', initiative, text, quote, ...(source === undefined ? {} : { source }) }
    }

    function intakeConfirmRequest({ initiative, id, approval }) {
      return { op: 'intake', action: 'confirm', initiative, id, ...(approval === undefined ? {} : { approval }) }
    }

    async function runAnalysisIntake(remote, sessionId, op) {
      return runAnalysisCommand(remote, sessionId, op)
    }

    /* THE OWNER'S OWN FORMS (manual-control MC-1..MC-4). The panel writes nothing itself:
       every form sends one command the services already own - /analysis for a requirement, an
       initiative or an accepted run, /test-cases for a case - and quotes the refusal code. */
    function parseCaseReply(result) {
      if (result === null || result === undefined) return { ok: false, code: 'command_failed', message: 'the case command returned no result' }
      if (result.ok !== true) return { ok: false, code: result?.error?.code ?? 'command_failed', message: errorText(result?.error) }
      const outcome = result.value?.result
      if (outcome === null || outcome === undefined) return { ok: false, code: 'command_result_invalid', message: 'the case command returned no result' }
      if (outcome.kind === 'error') {
        const text = String(outcome.text ?? '')
        const match = /^test-cases:\s*([A-Za-z0-9_-]+)\s*(?:[;:]\s*)?([\s\S]*)$/.exec(text)
        if (match === null) return { ok: false, code: 'command_failed', message: text }
        return { ok: false, code: match[1], message: match[2] }
      }
      if (outcome.kind !== 'success') return { ok: false, code: 'command_failed', message: 'the case command returned an unexpected result' }
      let payload
      try {
        payload = JSON.parse(outcome.text)
      } catch (error) {
        return { ok: false, code: 'command_result_invalid', message: errorText(error) }
      }
      if (payload === null || typeof payload !== 'object') return { ok: false, code: 'command_result_invalid', message: 'the case command returned no payload' }
      if (payload.ok !== true) return { ok: false, code: payload.code ?? 'command_result_invalid', message: payload.message ?? 'the case command refused the change' }
      return { ok: true, payload }
    }

    async function runCaseCommand(remote, sessionId, op) {
      if (remote?.commands === undefined || typeof remote.commands.execute !== 'function') {
        return { ok: false, code: 'command_unavailable', message: 'this build has no command transport, so a case cannot be changed' }
      }
      let result
      try {
        result = await remote.commands.execute(sessionId, '/test-cases ' + JSON.stringify(op), [])
      } catch (error) {
        return { ok: false, code: 'command_failed', message: errorText(error) }
      }
      return parseCaseReply(result)
    }

    /** The requirement row a form creates: the record's own shape, status proposed. */
    function requirementRowOfDraft(draft, at) {
      const id = String(draft.id ?? '').trim()
      const texts = (Array.isArray(draft.criteria) ? draft.criteria : []).map((line) => String(line ?? '').trim()).filter((line) => line !== '')
      const document = String(draft.document ?? '').trim()
      const section = String(draft.section ?? '').trim()
      return {
        id,
        kind: 'FR',
        text: String(draft.text ?? '').trim(),
        acceptance: texts,
        criteria: texts.map((text, index) => ({ id: id + '-AC-' + String(index + 1), text })),
        status: 'proposed',
        tier: String(draft.tier ?? '').trim() || 'normal',
        capability: String(draft.capability ?? '').trim(),
        source: { by: 'owner', quote: String(draft.quote ?? '').trim(), ...(document === '' ? {} : { document: { path: document, section } }) },
      }
    }

    /** Create one requirement: an upsert whose requirements array keeps every stored row. */
    async function createRequirement(remote, sessionId, record, draft) {
      const rows = Array.isArray(record?.requirements) ? record.requirements : []
      const row = requirementRowOfDraft(draft)
      if (row.id === '') return { ok: false, code: 'id_required', message: 'a new requirement needs an id' }
      if (row.text === '') return { ok: false, code: 'text_required', message: 'a new requirement needs its text' }
      if (rows.some((entry) => String(entry?.id ?? '') === row.id)) return { ok: false, code: 'id_taken', message: 'this record already has ' + row.id }
      return editAnalysisRequirement(remote, sessionId, { initiative: record?.id, expectedRev: record?.rev, requirements: [...rows, row] })
    }

    /* Deleting a requirement: the record retires a requirement by status, never by dropping
       the row, so the plan and the journal keep the history. The owner confirms first, and
       the reason he types is stored with it. */
    async function retireRequirement(remote, sessionId, record, requirementId, reason) {
      const text = String(reason ?? '').trim()
      if (text === '') return { ok: false, code: 'reason_required', message: 'say why the requirement goes' }
      return editAnalysisRequirement(remote, sessionId, {
        initiative: record?.id,
        expectedRev: record?.rev,
        requirements: requirementsAfterEdit(record, requirementId, { status: 'withdrawn', reason: text, ownerQuote: text }),
      })
    }

    /* The owner's closing verbs (MC-4): the service's `decision` op, never an upsert. */
    async function decideRequirement(remote, sessionId, { initiative, expectedRev, requirementId, status, reason, ownerQuote, expiresAt }) {
      return runAnalysisCommand(remote, sessionId, {
        op: 'decision',
        initiative,
        expectedRev,
        requirementId,
        status,
        reason,
        ...(String(ownerQuote ?? '').trim() === '' ? {} : { ownerQuote: String(ownerQuote).trim() }),
        ...(status === 'deferred' && String(expiresAt ?? '').trim() !== '' ? { expiresAt: String(expiresAt).trim() } : {}),
      })
    }

    /** Deleting a requirement is the service's own remove verb, with a reason and a confirm. */
    async function removeRequirement(remote, sessionId, { initiative, expectedRev, requirementId, reason }) {
      return runAnalysisCommand(remote, sessionId, { op: 'requirement.remove', initiative, expectedRev, requirementId, reason, confirm: true })
    }

    /** One initiative from nothing: expectedRev 0 creates the record file. */
    async function createInitiative(remote, sessionId, draft) {
      const initiative = String(draft.initiative ?? '').trim()
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) return { ok: false, code: 'initiative_required', message: 'the initiative is its record file name: lowercase letters, digits and dashes' }
      const row = requirementRowOfDraft({ ...draft, id: String(draft.id ?? '').trim() || 'R-1' })
      if (row.text === '') return { ok: false, code: 'text_required', message: 'the first requirement needs its text' }
      return runAnalysisCommand(remote, sessionId, {
        op: 'upsert',
        initiative,
        expectedRev: 0,
        patch: { title: String(draft.title ?? '').trim() || initiative, businessOutcome: String(draft.outcome ?? '').trim() || row.text, requirements: [row] },
      })
    }

    /** A case is created and edited through the case library's own update op. */
    async function saveCase(remote, sessionId, draft) {
      const title = String(draft.title ?? '').trim()
      const requirement = String(draft.requirement ?? '').trim()
      const steps = (Array.isArray(draft.steps) ? draft.steps : String(draft.steps ?? '').split('\n')).map((line) => String(line).trim()).filter((line) => line !== '')
      const expected = String(draft.expected ?? '').trim()
      const command = String(draft.command ?? '').trim()
      if (title === '') return { ok: false, code: 'title_required', message: 'a case needs a title' }
      if (steps.length === 0) return { ok: false, code: 'steps_required', message: 'a case needs its steps' }
      if (expected === '') return { ok: false, code: 'expected_required', message: 'a case needs the expected outcome' }
      const id = String(draft.id ?? '').trim()
      // THE LIBRARY IS COMPARE-AND-SET: an update of a stored case needs the revision the panel
      // read, or the service refuses with missing required property "expectedRevision".
      const expectedRevision = Number(draft.expectedRevision)
      if (id !== '' && !Number.isSafeInteger(expectedRevision)) return { ok: false, code: 'revision_required', message: 'the case record carries no revision; reopen the block and retry' }
      // ONLY WHAT case_update DECLARES: it refuses a key it does not write (CASE_FIELD_UNKNOWN),
      // so `kind` and `source` - the record's own defaults - are not sent from here.
      // THE HUMAN LAYER IS PART OF THE WRITE. case_update refuses a changed record whose stored
      // human layer is not re-stated (human_required), so the owner's words travel with the edit:
      // what the change is, why it is right, where it stands, and the sentence he typed.
      const quote = String(draft.quote ?? '').trim()
      const human = {
        what: 'Шаги, ожидание и команда проверки правятся из панели состояния.',
        why: expected.length > 0 ? expected.slice(0, 200) : 'Владелец уточняет проверку поведения.',
        status: quote === '' ? 'Сохранено владельцем из панели.' : 'Сохранено владельцем из панели: ' + quote.slice(0, 120),
        fromYou: quote === '' ? title : quote,
      }
      return runCaseCommand(remote, sessionId, {
        op: 'update',
        ...(id === '' ? {} : { id, expectedRevision }),
        title,
        ...(requirement === '' ? {} : { requirement }),
        steps,
        expected,
        ...(command === '' ? {} : { testPath: command, runCommand: command }),
        human,
      })
    }

    async function removeCase(remote, sessionId, caseId) {
      const id = String(caseId ?? '').trim()
      if (id === '') return { ok: false, code: 'id_required', message: 'the case has no id' }
      return runCaseCommand(remote, sessionId, { op: 'remove', id })
    }

    /* ACCEPT (MC-4): the owner takes a measured run as the proof, or closes the requirement by
       a decision with a reason. Both go to the record's own op: the service owns what proven
       means, the panel only names the run and the words. */
    /* There is no `accept` op: the record's write takes the run as a proofRun, and the service
       decides whether it may prove anything. taskId, caseId and runId are the run's own names. */
    async function acceptRequirementRun(remote, sessionId, { initiative, expectedRev, requirementId, taskId, caseId, runId }) {
      return runAnalysisCommand(remote, sessionId, {
        op: 'upsert',
        initiative,
        expectedRev,
        patch: {},
        proofRuns: [{ requirementId, taskId, caseId, runId }],
      })
    }

    /**
     * Start work from a requirement: one /taskboard create that links the task to the mirror
     * REQ and records the Analysis Record revision it was started from. The taskboard ignores
     * unknown fields, so the revision also travels in constraints where a reader can see it.
     */
    function taskStartRequest(row, form = {}) {
      const reqId = row?.reqId === null || row?.reqId === undefined ? '' : String(row.reqId)
      const title = String(form.title ?? '').trim() || String(row?.title ?? row?.id ?? '')
      const role = String(form.role ?? '').trim() || 'ORCHESTRATOR'
      const revision = row?.record?.rev
      return {
        op: 'create',
        task: {
          title,
          objective: String(row?.text ?? ''),
          role,
          priority: 'normal',
          verification: 'proof',
          ...(reqId === '' ? {} : { reqId, reqIds: [reqId] }),
          constraints: [String(row?.initiative ?? '') + '@rev:' + String(revision ?? '')],
          analysisId: String(row?.initiative ?? ''),
          analysisRev: Number.isInteger(revision) ? revision : null,
        },
      }
    }

    async function startRequirementWork(remote, sessionId, row, form) {
      return runTaskboard(remote, sessionId, taskStartRequest(row, form))
    }

    /**
     * Save one requirement through the Analysis Record service (DEC-PANEL-1): the patch carries
     * the FULL requirements array because an analysis patch replaces the array, with only the
     * edited requirement changed. expectedRev is the revision the panel read; a refusal keeps
     * its code (revision_conflict, deferral_expires_required, owner_status_forbidden, ...).
     */
    async function editAnalysisRequirement(remote, sessionId, { initiative, expectedRev, requirements }) {
      if (typeof initiative !== 'string' || initiative === '') return { ok: false, code: 'initiative_required', message: 'the requirement has no initiative' }
      if (!Number.isInteger(expectedRev)) return { ok: false, code: 'revision_required', message: 'the record has no revision; re-read it and retry' }
      if (!Array.isArray(requirements)) return { ok: false, code: 'patch_required', message: 'the edit has no requirements to write' }
      return runAnalysisCommand(remote, sessionId, { op: 'upsert', initiative, expectedRev, patch: { requirements } })
    }

    /** The full requirements array after one requirement is changed; every other row is kept. */
    function requirementsAfterEdit(record, requirementId, changes) {
      const rows = Array.isArray(record?.requirements) ? record.requirements : []
      return rows.map((row) => (String(row?.id ?? '') === String(requirementId) ? { ...row, ...changes } : row))
    }

    /**
     * THE CRITERIA KEEP THEIR IDS. A criteria save maps the edited lines back onto the
     * requirement's own ids: a line whose text is unchanged keeps its id, a new or rewritten
     * line takes an unused id in the same style (PA-AC-4 after PA-AC-1..3, AC-4 after AC-1..3),
     * and the id of a line the owner removed is not handed to a new line. The next number is
     * one past the highest live id, so a gap left by a removed line is never filled again.
     */
    function criteriaWithStableIds(criteria, texts) {
      const kept = new Set()
      const rows = texts.map((text) => {
        const at = criteria.findIndex((criterion, index) => !kept.has(index) && String(criterion.text ?? '').trim() === text)
        if (at === -1) return null
        kept.add(at)
        return { id: String(criteria[at].id), text }
      })
      const used = new Set(criteria.map((criterion) => String(criterion.id)))
      let prefix = 'AC-'
      let width = 1
      const first = criteria.find((criterion) => /^(.*?\D)(\d+)$/.test(String(criterion.id)))
      if (first !== undefined) {
        prefix = /^(.*?\D)(\d+)$/.exec(String(first.id))[1]
        const suffixes = criteria
          .map((criterion) => String(criterion.id))
          .filter((id) => id.startsWith(prefix))
          .map((id) => id.slice(prefix.length))
          .filter((suffix) => /^\d+$/.test(suffix))
        width = suffixes.reduce((longest, suffix) => Math.max(longest, suffix.length), 1)
      }
      let next = criteria.reduce((max, criterion) => {
        const id = String(criterion.id)
        if (!id.startsWith(prefix)) return max
        const suffix = id.slice(prefix.length)
        return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max
      }, 0)
      for (let at = 0; at < rows.length; at += 1) {
        if (rows[at] !== null) continue
        let id
        do {
          next += 1
          id = prefix + String(next).padStart(width, '0')
        } while (used.has(id))
        used.add(id)
        rows[at] = { id, text: texts[at] }
      }
      return rows
    }

    /** True when two criterion lists do not name the same set of ids. */
    function criterionIdsChanged(before, after) {
      const left = new Set(before.map((criterion) => String(criterion.id)))
      const right = new Set(after.map((criterion) => String(criterion.id)))
      if (left.size !== right.size) return true
      for (const id of left) if (!right.has(id)) return true
      return false
    }

    /**
     * The change one owner action sends for a requirement, and the warning the owner must see.
     * A criteria edit returns the requirement to unverified by the store's own rule; the card
     * warns before the save, and the rule stays in the writer, not in the panel.
     */
    function requirementEditChanges(row, edit) {
      const raw = row?.raw ?? {}
      const kind = String(edit?.kind ?? '')
      const source = raw.source !== null && typeof raw.source === 'object' ? raw.source : undefined
      if (kind === 'text') {
        const text = String(edit.text ?? '').trim()
        if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
        return { ok: true, changes: { text } }
      }
      if (kind === 'combined') {
        // ONE SAVE FOR THE THREE FIELDS THE INLINE ROW EDITS. The criteria branch is reused so
        // stable ids and the unverified warning stay in one place; text and tier travel in the
        // same patch, so the caller makes one /analysis upsert.
        const text = String(edit.text ?? '').trim()
        if (text === '') return { ok: false, code: 'text_required', message: 'the requirement text cannot be empty' }
        const tier = String(edit.tier ?? '')
        if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'weight must be one of: must, normal, backlog' }
        const changes = { text, tier }
        if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
        let warning = null
        if (edit.criteria !== undefined) {
          const criteriaChange = requirementEditChanges(row, { kind: 'criteria', criteria: edit.criteria })
          if (criteriaChange.ok !== true) return criteriaChange
          Object.assign(changes, criteriaChange.changes)
          warning = criteriaChange.warning ?? null
        }
        return { ok: true, changes, ...(warning === null ? {} : { warning }) }
      }
      if (kind === 'criteria') {
        const texts = (Array.isArray(edit.criteria) ? edit.criteria : []).map((entry) => String(entry)).map((entry) => entry.trim()).filter((entry) => entry !== '')
        if (texts.length === 0) return { ok: false, code: 'criteria_required', message: 'a requirement without acceptance criteria cannot be verified' }
        const before = (Array.isArray(row?.criteria) ? row.criteria : []).map((criterion) => ({ id: String(criterion.id), text: String(criterion.text ?? '') }))
        // The record keeps its own shape: explicit criteria travel with ids, a legacy acceptance
        // list travels as texts and the store numbers it by position.
        const explicit = Array.isArray(raw.criteria)
        const next = explicit
          ? criteriaWithStableIds(before, texts)
          : texts.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
        const warning = row.status === 'proven'
          ? 'Saving the criteria returns this requirement to unverified: the old proof covered the old set.'
          : criterionIdsChanged(before, next)
            ? 'Saving the criteria changes the criterion ids: the requirement returns to unverified and the old proof no longer covers the new set.'
            : null
        const changes = explicit ? { criteria: next, criteriaHash: undefined } : { acceptance: texts, criteriaHash: undefined }
        return { ok: true, changes, ...(warning === null ? {} : { warning }) }
      }
      if (kind === 'tier') {
        const tier = String(edit.tier ?? '')
        if (!['must', 'normal', 'backlog'].includes(tier)) return { ok: false, code: 'tier_invalid', message: 'the weight is one of must, normal, backlog' }
        const changes = { tier }
        if (row.tier === 'must' && tier === 'backlog') changes.source = { ...(source ?? {}), by: 'owner' }
        return { ok: true, changes }
      }
      if (kind === 'defer') {
        const reason = String(edit.reason ?? '').trim()
        const quote = String(edit.quote ?? '').trim()
        const date = String(edit.expiresAt ?? '').trim()
        if (reason === '') return { ok: false, code: 'deferral_reason_required', message: 'a deferral needs the reason it cannot be verified now' }
        if (quote === '') return { ok: false, code: 'deferral_owner_quote_required', message: "a deferral needs the owner's own words" }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) return { ok: false, code: 'deferral_expires_required', message: 'a deferral needs a date (UTC)' }
        return {
          ok: true,
          changes: {
            status: 'deferred',
            reason,
            expiresAt: date + 'T23:59:59.000Z',
            ownerQuote: quote,
            source: { ...(source ?? {}), by: 'owner', quote },
          },
        }
      }
      if (kind === 'withdraw') {
        const quote = String(edit.quote ?? '').trim()
        if (quote === '') return { ok: false, code: 'withdrawal_owner_only', message: "a withdrawal needs the owner's quote" }
        return { ok: true, changes: { status: 'withdrawn', ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
      }
      if (kind === 'supersede') {
        const quote = String(edit.quote ?? '').trim()
        const replacement = String(edit.replacement ?? '').trim()
        if (quote === '') return { ok: false, code: 'supersession_owner_required', message: "a replacement needs the owner's quote" }
        if (replacement === '' || replacement === row.id) return { ok: false, code: 'supersession_owner_required', message: 'a replacement must name the requirement that replaces this one' }
        const known = (Array.isArray(row.record?.requirements) ? row.record.requirements : []).some((entry) => String(entry?.id ?? '') === replacement)
        if (!known) return { ok: false, code: 'supersession_owner_required', message: 'the replacing requirement ' + replacement + ' is not in this record' }
        return { ok: true, changes: { status: 'superseded', by: replacement, ownerQuote: quote, source: { ...(source ?? {}), by: 'owner', quote } } }
      }
      return { ok: false, code: 'edit_unknown', message: 'the panel does not know this edit' }
    }
    /**
     * Elapsed time, not a wall clock: a board is read to see what is fresh, and
     * `2026-11-18 18:20` makes the reader do the subtraction. The full timestamp stays in the
     * cell's title, so nothing is lost. Russian units because the owner reads this UI.
     */
    function relativeLabel(value, nowMs = Date.now()) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return '—'
      const delta = nowMs - time
      const abs = Math.abs(delta)
      if (abs < 45_000) return 'now'
      if (abs < 3_600_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 60_000))} min ${delta < 0 ? '' : 'ago'}`.trim()
      if (abs < 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 3_600_000))} h ${delta < 0 ? '' : 'ago'}`.trim()
      if (abs < 30 * 86_400_000) return `${delta < 0 ? 'in ' : ''}${Math.max(1, Math.round(abs / 86_400_000))} d ${delta < 0 ? '' : 'ago'}`.trim()
      try {
        return new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short' }).format(new Date(time))
      } catch {
        return new Date(time).toISOString().slice(0, 10)
      }
    }

    /**
     * HOW LONG A RUN HAS BEEN GOING, as a duration: "12 min" is the answer to the owner's
     * question ("is it working, and how long?"), while "12 min ago" makes the reader subtract.
     */
    function durationLabel(value, nowMs = Date.now()) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return ''
      const abs = Math.max(0, nowMs - time)
      if (abs < 45_000) return '<1 min'
      if (abs < 3_600_000) return `${Math.max(1, Math.round(abs / 60_000))} min`
      if (abs < 86_400_000) return `${Math.max(1, Math.round(abs / 3_600_000))} h`
      return `${Math.max(1, Math.round(abs / 86_400_000))} d`
    }

    /** Kept for callers that want the wall clock; the list and the drawer use relativeLabel. */
    function updatedLabel(value) {
      const text = String(value ?? '')
      return text === '' ? '—' : text.replace('T', ' ').slice(0, 16)
    }

    /**
     * The sessions a TASK recorded, with the live state folded in. The register stores the
     * status at write time; the session snapshot knows whether the child runs NOW, so a
     * running child wins and a finished one keeps its recorded word. Read-only.
     */
    function taskSessions(frontmatter, sessionsById, runs = {}) {
      const rows = Array.isArray(frontmatter?.sessions) ? frontmatter.sessions : []
      const out = []
      const seen = new Set()
      for (const row of rows) {
        if (row === null || typeof row !== 'object' || typeof row.sessionId !== 'string' || row.sessionId === '') continue
        if (seen.has(row.sessionId)) continue
        seen.add(row.sessionId)
        const live = sessionsById?.[row.sessionId]
        // THE MODEL ROUTE COMES FROM THE SESSION, NOT FROM THE TASK. The ledger stores the role;
        // the session projection stores the provider and the model its steps actually use, so a
        // board can say which model a role runs on without asking the owner to open the drawer.
        // A session that has not made a step yet carries `next` only; lastUsed wins when present.
        const selection = live?.projectionValues?.modelSelection ?? null
        const chosen = selection?.lastUsed ?? selection?.next ?? null
        // A CLOSED TASK CANNOT BE WORKING. The session may still be listed (history) and may
        // even be running for a DIFFERENT task after a reuse; echoing `running` here would show
        // activity on review/done/cancelled rows. Only `active` owns live work now.
        const liveAllowed = frontmatter?.status === 'active'
        const running = liveAllowed && live?.running === true
        const recorded = typeof row.status === 'string' && row.status !== '' ? row.status : ''
        out.push({
          sessionId: row.sessionId,
          label: typeof row.label === 'string' && row.label !== '' ? row.label : (typeof live?.title === 'string' && live.title !== '' ? live.title : row.sessionId),
          role: typeof row.role === 'string' ? row.role : '',
          model: typeof chosen?.model === 'string' ? chosen.model : '',
          provider: typeof chosen?.provider === 'string' ? chosen.provider : '',
          // LIVE MEANS RUNNING OR NOT. The ledger writes `active` when a child is linked and
          // only settles it later, so echoing that status as "active" next to "running" made
          // two different states look alike. The recorded word stays as the tooltip history.
          status: running ? 'running' : 'idle',
          recorded,
          running,
          // THE RUN ON THIS TASK, keyed by session id (OV-4). It comes from the board, which
          // writes startedAt when the child LINKED here: a reused role session carries the start
          // of this run, not the age of the session. Absent when the board reports no run, so a
          // row without one carries exactly the fields it always did.
          ...(runs?.[row.sessionId] === undefined || runs?.[row.sessionId] === null ? {} : { run: runs[row.sessionId] }),
        })
      }
      return out
    }
    /** Trimmed non-empty strings from a frontmatter list; anything else yields `[]`. */
    function listOf(value) {
      return Array.isArray(value) ? value.map((item) => String(item).trim()).filter((item) => item !== '') : []
    }

    const CSS = `
.ps-root {
  /* The panel owns no palette of its own: every surface, label, border and state colour is
     a shell alias token, so the same rules follow the light and the dark theme. Entity
     accents (TYPE_COLOR: REQ/TASK/TEST/DEC) stay semantic and are deliberately not themed.
     State colours are mixed with the theme ink so a saturated token keeps a readable text
     contrast on both backgrounds instead of being used raw. */
  --ps-paper: var(--dsw-alias-bg-base);
  --ps-surface: var(--dsw-alias-bg-layer-1);
  --ps-surface-2: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base));
  --ps-surface-3: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, var(--dsw-alias-bg-base));
  --ps-open: #93C5FD;
  /* THE TWO SMALL-TEXT INKS. --ps-open and --ps-ok stay the accent colours for dots, borders and
     card edges, where no contrast minimum applies; as 10.5-11 px text they read at 1.8:1 and
     4.3:1 on the light theme (axe: color-contrast). Each ink is the same colour mixed with the
     theme ink, so it darkens on light and lightens on dark and keeps following the shell theme
     instead of pinning a hex. */
  --ps-open-ink: color-mix(in srgb, var(--ps-open) 50%, var(--ps-ink));
  --ps-violet-ink: color-mix(in srgb, var(--ps-violet) 50%, var(--ps-ink));
  --ps-ok-ink: color-mix(in srgb, var(--ps-ok) 85%, var(--ps-ink));
  --ps-violet: #C4B5FD;
  --ps-ink: var(--dsw-alias-label-primary);
  --ps-muted: var(--dsw-alias-label-secondary);
  /* THE TRACK IS A TOKEN, not a mix picked for one theme: 45 % ink on the light surface, 30 % on
     the dark one, so the 3:1 floor holds after a theme swap. */
  --ps-track: color-mix(in srgb, var(--ps-ink) 50%, var(--ps-surface));
  --ps-line: var(--dsw-alias-border-l1);
  --ps-line-strong: var(--dsw-alias-border-l2);
  --ps-accent: var(--dsw-alias-brand-primary);
  --ps-accent-hover: var(--dsw-alias-button-primary-hover);
  --ps-accent-ink: var(--dsw-alias-label-primary-inverted);
  --ps-ok: color-mix(in srgb, var(--dsw-alias-state-success-primary) 62%, var(--dsw-alias-label-primary));
  --ps-warn: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 50%, var(--dsw-alias-label-primary));
  --ps-bad: color-mix(in srgb, var(--dsw-alias-state-error-primary) 78%, var(--dsw-alias-label-primary));
  --ps-info: color-mix(in srgb, var(--dsw-alias-state-business-primary) 68%, var(--dsw-alias-label-primary));
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--ps-paper);
  color: var(--ps-ink);
  font: 13.5px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  container-type: inline-size;
}
.ps-root * { box-sizing: border-box; }
.ps-root :focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 4px; }
/* ONE ROW. The header used to wrap and push "Refresh views" onto a second line at 1000px;
   the title truncates instead and the buttons keep their place at the right. */
.ps-top { display: flex; align-items: center; gap: 10px; padding: 10px 14px; border-bottom: 1px solid var(--ps-line); flex: none; flex-wrap: nowrap; min-height: 48px; min-width: 0; }
.ps-title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-title { font-size: 16px; font-weight: 700; letter-spacing: -.01em; margin: 0; }
.ps-modebar { display: inline-flex; align-items: center; gap: 2px; padding: 2px; border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface-2); }
.ps-mode { border: 0; background: transparent; color: var(--ps-muted); border-radius: 6px; padding: 4px 9px; font: inherit; font-size: 12px; font-weight: 650; cursor: pointer; white-space: nowrap; }
.ps-mode[aria-selected="true"] { background: var(--ps-surface); color: var(--ps-ink); box-shadow: 0 0 0 1px var(--ps-line); }
.ps-mode:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-spacer { flex: 1; }
.ps-ro { display: inline-flex; align-items: center; gap: 5px; border: 1px solid color-mix(in srgb, var(--ps-ok) 38%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 8%, transparent); color: var(--ps-ok-ink); border-radius: 999px; padding: 2px 8px; font-size: 10.5px; font-weight: 700; white-space: nowrap; }
.ps-ro:before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ps-meta { color: var(--ps-muted); font-size: 11px; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ps-counts { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ps-count { display: inline-flex; align-items: center; gap: 4px; color: var(--ps-muted); font-size: 11px; white-space: nowrap; }
.ps-count b { color: var(--ps-ink); font-variant-numeric: tabular-nums; }
  .ps-count.debt { border: 0; background: transparent; padding: 0; font: inherit; color: var(--ps-muted); cursor: pointer; }
  .ps-count.debt b { color: var(--ps-ink); text-decoration: underline; text-decoration-style: dotted; text-underline-offset: 2px; }
  .ps-count.debt:hover b, .ps-count.debt:focus-visible b { text-decoration-style: solid; }
  .ps-debt { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; padding: 24px; background: rgba(0, 0, 0, .35); }
  .ps-debtcard { width: min(760px, 100%); max-height: min(80vh, 720px); overflow: auto; background: var(--ps-surface-1, var(--ps-surface-2)); border: 1px solid var(--ps-line); border-radius: 10px; padding: 16px 18px 22px; box-shadow: 0 18px 48px rgba(0, 0, 0, .3); }
  .ps-debtcard h2 { font-size: 16px; margin: 0 0 4px; }
  .ps-debtcard ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 10px; }
  .ps-debtcard li { border-top: 1px solid var(--ps-line); padding-top: 10px; }
  .ps-debtcard li:first-child { border-top: 0; padding-top: 0; }
  .ps-debtrow { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; }
  .ps-debttext { margin: 3px 0 0; color: var(--ps-muted); }
.ps-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.ps-btn { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 7px; padding: 4px 9px; font: inherit; font-size: 12px; font-weight: 650; cursor: pointer; white-space: nowrap; }
.ps-btn:hover { background: var(--ps-surface-3); }
.ps-btn:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-btn.small { min-height: 24px; padding: 3px 7px; font-size: 11px; font-weight: 600; }
.ps-btn.icon { min-width: 24px; min-height: 24px; padding: 3px 7px; font-size: 13px; line-height: 1.2; }
.ps-filterbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 7px 14px; border-bottom: 1px solid var(--ps-line); background: color-mix(in srgb, var(--ps-accent) 6%, var(--ps-surface)); flex: none; font-size: 11.5px; }
.ps-filterbar b { font-weight: 700; }
.ps-filterbar .ps-gap { margin-left: 0; }
.ps-body { flex: 1; min-height: 0; display: grid; grid-template-columns: minmax(0, 1fr); }
.ps-body.with-drawer { grid-template-columns: minmax(0, 1fr) 390px; }
.ps-main { min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; padding: 12px 14px 28px; scrollbar-width: thin; }
.ps-drawer { border-left: 1px solid var(--ps-line); background: var(--ps-surface-2); min-height: 0; overflow: auto; padding: 12px 14px 28px; scrollbar-width: thin; }
@container (max-width: 760px) {
  .ps-body.with-drawer { grid-template-columns: minmax(0, 1fr); }
  .ps-drawer { border-left: 0; border-top: 1px solid var(--ps-line); max-height: 55vh; }
  .ps-top { align-items: flex-start; }
}
.ps-kicker { font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; margin: 0 0 3px; }
.ps-h2 { font-size: 14px; line-height: 1.3; margin: 0 0 6px; overflow-wrap: anywhere; }
.ps-chip { display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-height: 24px; border: 1px solid color-mix(in srgb, var(--ps-type) 55%, var(--ps-line)); background: color-mix(in srgb, var(--ps-type) 15%, var(--ps-surface)); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px 3px 4px; font: 11px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 650; cursor: pointer; }
.ps-chip .mark { width: 7px; height: 7px; flex: none; background: var(--ps-type); }
.ps-chip code { font: inherit; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-chip.static { cursor: default; }
.ps-chip:hover { background: color-mix(in srgb, var(--ps-type) 24%, var(--ps-surface)); }
.ps-chip:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-chip.evidence { border-style: dashed; }
.ps-status { display: inline-flex; align-items: center; gap: 4px; border: 1px solid var(--ps-line); border-radius: 999px; padding: 1px 7px; font-size: 10.5px; font-weight: 650; color: var(--ps-muted); background: var(--ps-surface); white-space: nowrap; }
.ps-status.ok { color: var(--ps-ok); border-color: color-mix(in srgb, var(--ps-ok) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 8%, transparent); }
.ps-status.bad { color: var(--ps-bad); border-color: color-mix(in srgb, var(--ps-bad) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 8%, transparent); }
.ps-status.warn { color: var(--ps-warn); border-color: color-mix(in srgb, var(--ps-warn) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 8%, transparent); }
.ps-status.info { color: var(--ps-accent); border-color: color-mix(in srgb, var(--ps-accent) 35%, var(--ps-line)); background: color-mix(in srgb, var(--ps-accent) 8%, transparent); }
.ps-status.muted { color: var(--ps-muted); border-style: dashed; }
.ps-status.open { color: var(--ps-open-ink); border-color: color-mix(in srgb, var(--ps-open) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-open) 10%, transparent); }
.ps-status.proposed { color: var(--ps-violet-ink); border-color: color-mix(in srgb, var(--ps-violet) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-violet) 10%, transparent); }
.ps-status.unverified { color: var(--ps-open-ink); border-color: color-mix(in srgb, var(--ps-open) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-open) 10%, transparent); }
.ps-status.active, .ps-status.running { color: var(--ps-accent); border-color: color-mix(in srgb, var(--ps-accent) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-accent) 12%, transparent); }
.ps-status.review, .ps-status.stale { color: var(--ps-warn); border-color: color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); }
.ps-status.blocked, .ps-status.failing, .ps-status.rejected { color: var(--ps-bad); border-color: color-mix(in srgb, var(--ps-bad) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); }
.ps-status.done, .ps-status.verified, .ps-status.accepted { color: var(--ps-ok-ink); border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-status.cancelled, .ps-status.superseded, .ps-status.dropped { color: var(--ps-muted); border-style: dashed; }
.ps-gap { display: inline-flex; align-items: center; gap: 4px; min-height: 24px; border: 1px dashed color-mix(in srgb, var(--ps-warn) 55%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 6%, transparent); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px; font: 11px/1.55 inherit; font-weight: 600; cursor: pointer; }
.ps-gap:before { content: "△"; color: var(--ps-warn); font-size: 10px; }
.ps-gap:hover { background: color-mix(in srgb, var(--ps-warn) 12%, transparent); }
.ps-gap.static { cursor: default; }
/* THE REQUIREMENT CARD, from the approved prototype: title and id, the status/tier/debt chips
   with the meta line, and what the owner needs. Requirements and the Plan groups share it. */
.ps-reqlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.ps-reqrow { display: block; width: 100%; box-sizing: border-box; text-align: left; border: 1px solid var(--ps-line); background: var(--ps-surface-2); border-radius: 10px; padding: 10px 12px; color: inherit; font: inherit; cursor: pointer; }
.ps-reqrow:hover { border-color: var(--ps-line-strong); }
.ps-reqrow:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-reqrow.sel { border-color: var(--ps-accent); box-shadow: inset 3px 0 0 var(--ps-accent); }
.ps-reqline1 { display: flex; gap: 10px; align-items: baseline; flex-wrap: wrap; }
.ps-reqtitle { font-weight: 600; font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }
.ps-reqid { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; color: var(--ps-muted); }
.ps-reqline2 { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; margin-top: 6px; font-size: 12px; color: var(--ps-muted); }
.ps-reqsep { color: var(--ps-line-strong); }
.ps-reqneed { display: block; margin-top: 7px; font-size: 13px; line-height: 1.4; color: var(--ps-ink); }
.ps-reqneed b { font-weight: 600; }
.ps-criteria { margin: 6px 0 0; padding: 0 0 0 18px; color: var(--ps-muted); font-size: 12px; }
/* The basis and the case's limit are read in place: the owner's own words as a quote, and the
   document/section as a definition list, like every other fact on the card. */
.ps-quote { margin: 8px 0 0; padding: 6px 10px; border-left: 3px solid var(--ps-line-strong); color: var(--ps-muted); font-size: 12.5px; line-height: 1.45; overflow-wrap: anywhere; }
.ps-basis dd, .ps-caselimit dd { overflow-wrap: anywhere; }
.ps-caselimit { margin-top: 10px; }
.ps-caselimit h4 { margin: 0 0 4px; font-size: 12px; color: var(--ps-muted); }
.ps-whyunverified { border: 1px solid color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); border-radius: 8px; padding: 6px 9px; white-space: normal; overflow-wrap: anywhere; }
.ps-criteria li { margin: 1px 0; }
.ps-rowmeta { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; margin-top: 5px; }
/* THE BOARD WRAPS INSTEAD OF SCROLLING SIDEWAYS. Six fixed 186px columns only fit a wide
   window, so a narrower panel cut the last ones off. A grid of at least 210px columns fills the
   width it is given and puts the rest on the next row. */
.ps-board { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; align-items: start; }
.ps-col { min-width: 0; border: 1px solid var(--ps-line); border-radius: 10px; background: var(--ps-surface-2); padding: 8px; min-height: 120px; }
.ps-col h3 { display: flex; align-items: center; gap: 6px; margin: 0 0 7px; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; }
.ps-col h3:before { content: ""; width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--ps-line-strong); }
.ps-col[data-status="open"] h3:before { background: var(--ps-open); }
.ps-col[data-status="active"] h3:before { background: var(--ps-accent); }
.ps-col[data-status="review"] h3:before { background: var(--ps-warn); }
.ps-col[data-status="blocked"] h3:before { background: var(--ps-bad); }
.ps-col[data-status="done"] h3:before { background: var(--ps-ok); }
.ps-col h3 .n { margin-left: auto; color: var(--ps-muted); font-weight: 500; letter-spacing: 0; font-variant-numeric: tabular-nums; }
.ps-card { display: block; width: 100%; text-align: left; border: 1px solid var(--ps-line); border-left: 3px solid var(--ps-line); background: var(--ps-surface); border-radius: 8px; padding: 7px 8px; margin: 0 0 6px; font: inherit; color: inherit; cursor: pointer; }
.ps-card[data-status="open"] { border-left-color: var(--ps-open); }
.ps-card[data-status="active"] { border-left-color: var(--ps-accent); }
.ps-card[data-status="review"] { border-left-color: var(--ps-warn); }
.ps-card[data-status="blocked"] { border-left-color: var(--ps-bad); }
.ps-card[data-status="done"] { border-left-color: var(--ps-ok); }
.ps-card[data-status="cancelled"] { border-left-color: var(--ps-muted); }
.ps-card:hover { background: var(--ps-surface-3); }
.ps-card .ps-cardopen { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 0; cursor: pointer; }
.ps-card .ps-cardopen:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 4px; }
.ps-cardfoot { display: flex; align-items: center; margin-top: 5px; }
/* THE BADGE IS THE SELECT: a native dropdown wearing the status chip, with a CSS caret. */
.ps-statuswrap { position: relative; display: inline-flex; align-items: center; }
.ps-statuswrap::after { content: "▾"; position: absolute; right: 5px; pointer-events: none; font-size: 9px; line-height: 1; color: var(--ps-muted); }
.ps-status.ps-statusselect { display: inline-block; appearance: none; -webkit-appearance: none; padding: 1px 16px 1px 7px; line-height: 1.6; cursor: pointer; font-family: inherit; /* THE STATUS CHIP IS A NATIVE SELECT, and its popup is drawn by the browser: a translucent
   chip background left the option list on the default WHITE sheet while the option text
   inherited the status colour (amber/green), which is the unreadable white-on-yellow the
   owner reported. An opaque surface plus explicit option colours keep the list inside the
   theme; the status colour stays in the chip's own text and border. */
  background: var(--ps-surface); }
.ps-status.ps-statusselect:disabled { cursor: progress; opacity: .7; }
.ps-status.ps-statusselect option { background-color: var(--ps-surface); color: var(--ps-ink); }
.ps-statuscontrol { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ps-input { border: 1px solid var(--ps-line); background: var(--ps-surface); color: var(--ps-ink); border-radius: 6px; padding: 3px 6px; font: inherit; font-size: 12px; width: 100%; }
.ps-input:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-reason { width: 170px; font-size: 11px; padding: 2px 6px; }
.ps-notice { border: 1px solid var(--ps-line); border-radius: 8px; padding: 6px 9px; margin-bottom: 10px; font-size: 12px; line-height: 1.4; }
.ps-notice.ok { border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); color: var(--ps-ok-ink); }
.ps-notice.bad { border-color: color-mix(in srgb, var(--ps-bad) 45%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); color: var(--ps-bad); }
.ps-notice code { font-weight: 700; }
/* A RESULT IS ANNOUNCED OVER THE PAGE, NOT INSERTED INTO IT. The status notice used to be
   laid out in the header stack: every row of the board moved down while the panel was
   answering, which the owner read as the list jumping. It is a fixed-position toast now, so
   the rows keep their place. A read in flight draws no line of its own: that line is gone by
   the owner's word, and the rows must not move while the panel answers. */
.ps-toast { position: fixed; right: 16px; bottom: 16px; z-index: 30; max-width: min(520px, calc(100vw - 340px)); margin: 0; box-shadow: 0 8px 24px color-mix(in srgb, var(--ps-ink) 18%, transparent); }
.ps-card .t { font-size: 12.4px; font-weight: 650; line-height: 1.3; overflow-wrap: anywhere; }
.ps-card .m { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; margin-top: 5px; }
.ps-card .none { color: var(--ps-muted); font-size: 11px; }
.ps-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
.ps-table th { white-space: nowrap; overflow-wrap: normal; text-align: left; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); font-weight: 700; padding: 6px 8px; border-bottom: 1px solid var(--ps-line); }
.ps-table td { padding: 7px 8px; border-bottom: 1px solid var(--ps-line); vertical-align: top; font-size: 12px; overflow-wrap: anywhere; }
.ps-table tbody tr { cursor: pointer; }
.ps-table tbody tr:hover { background: var(--ps-surface-2); }
.ps-table tbody tr:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: -2px; }
.ps-table .nowrap { white-space: nowrap; }
.ps-table th:nth-child(1), .ps-table td:nth-child(1) { width: 37%; }
.ps-table th:nth-child(2), .ps-table td:nth-child(2) { width: 25%; }
.ps-table th:nth-child(3), .ps-table td:nth-child(3) { width: 16%; }
.ps-table th:nth-child(4), .ps-table td:nth-child(4) { width: 22%; }
.ps-tablewrap { overflow-x: auto; max-width: 100%; width: 100%; overscroll-behavior-x: contain; }
.ps-tablewrap:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; }
/* The coverage matrix is wide by nature: the scroll is on its own wrapper and the table keeps
   eight readable columns. The fingerprint is a full 64-hex string, wrapped rather than cut. */
.ps-table.ps-coverage-table { table-layout: auto; min-width: 1040px; }
.ps-table.ps-coverage-table th:nth-child(n), .ps-table.ps-coverage-table td:nth-child(n) { width: auto; }
.ps-table.ps-coverage-table td[data-field="fingerprint"] { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10px; overflow-wrap: anywhere; }
.ps-table.ps-coverage-table tbody tr, .ps-table.ps-unresolved-table tbody tr { cursor: default; }
/* THE TESTS TABLE: five fixed columns, a button in every sortable header (W3C APG sortable
   table), and the edit action in its own narrow column. The two secondary columns drop out by
   container width, so the table never needs a horizontal scroll. */
.ps-table.ps-tests { table-layout: fixed; width: 100%; }
.ps-table.ps-tests th:nth-child(1), .ps-table.ps-tests td:nth-child(1) { width: auto; }
.ps-table.ps-tests th:nth-child(2), .ps-table.ps-tests td:nth-child(2) { width: 136px; }
.ps-table.ps-tests th:nth-child(3), .ps-table.ps-tests td:nth-child(3) { width: 104px; }
.ps-table.ps-tests th:nth-child(4), .ps-table.ps-tests td:nth-child(4) { width: 92px; }
.ps-table.ps-tests th:nth-child(5), .ps-table.ps-tests td:nth-child(5) { width: 62px; }
.ps-sorthead { display: inline-flex; align-items: center; gap: 4px; border: 0; background: transparent; color: inherit; font: inherit; letter-spacing: inherit; text-transform: inherit; padding: 0; cursor: pointer; }
.ps-sorthead:hover, .ps-sorthead.on { color: var(--ps-ink); }
.ps-sorthead:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 2px; border-radius: 3px; }
.ps-sortmark { opacity: .55; font-size: 10px; }
.ps-sorthead.on .ps-sortmark { opacity: 1; }
.ps-table.ps-tests .ps-rowaction { text-align: right; white-space: nowrap; }
.ps-table .ps-gap { font-size: 10.5px; padding: 2px 5px; white-space: nowrap; }
.ps-table.ps-tests .ps-command code { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
@container (max-width: 620px) {
  .ps-table.ps-tests .ps-col-updated { display: none; }
  .ps-table.ps-tests th:nth-child(2), .ps-table.ps-tests td:nth-child(2) { width: 120px; }
}
.ps-table.ps-unresolved-table { table-layout: auto; min-width: 360px; }
.ps-table.ps-unresolved-table th:nth-child(n), .ps-table.ps-unresolved-table td:nth-child(n) { width: auto; }
.ps-coverage-region + .ps-coverage-region { margin-top: 18px; }
.ps-sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.ps-planh { margin: 2px 0 6px; font-size: 16px; line-height: 1.3; }
.ps-plansec { margin: 16px 0 0; }
.ps-plansec h3 { margin: 0 0 6px; }
.ps-planlist { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ps-planlist li { border-bottom: 1px solid var(--ps-line); padding-bottom: 6px; }
/* THE PLAN READS AS THREE LEVELS: a card (initiative), a row (requirement), a monospace line
   (case). Rhythm is 8 px; metadata is smaller and dimmer than the title it sits under. */
.ps-plan { display: grid; gap: 8px; align-content: start; }
.ps-planlead { margin: 0 0 8px; }
.ps-igrid { display: grid; gap: 8px; }
.ps-icard { border: 1px solid var(--ps-line); border-radius: 10px; background: var(--ps-surface); padding: 12px 12px 8px; display: grid; gap: 8px; }
.ps-ititle { margin: 0; font-size: 14px; line-height: 1.4; font-weight: 650; white-space: normal; overflow-wrap: anywhere; }
.ps-imetro { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ps-iid { font-size: 10.5px; color: var(--ps-muted); }
.ps-iprog { display: flex; align-items: center; gap: 8px; }
.ps-iprog-n { font-size: 15px; font-variant-numeric: tabular-nums; letter-spacing: -.01em; }
.ps-bar { flex: 1; max-width: 220px; height: 6px; border-radius: 999px; background: var(--ps-surface-3); overflow: hidden; }
.ps-bar i { display: block; height: 100%; background: var(--ps-accent); border-radius: 999px; }
.ps-ibtn { justify-self: start; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 8px; padding: 4px 10px; min-height: 28px; font: inherit; font-size: 11.5px; cursor: pointer; }
.ps-ibtn:hover { background: var(--ps-surface-3); }
.ps-ibody { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--ps-line); }
.ps-rrow { border-bottom: 1px solid var(--ps-line); }
.ps-rbtn { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 8px 4px; cursor: pointer; border-radius: 6px; }
.ps-rbtn:hover { background: var(--ps-surface-2); }
.ps-rtitle { display: block; font-size: 12.5px; line-height: 1.45; white-space: normal; overflow-wrap: anywhere; }
.ps-rmeta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; margin-top: 5px; }
.ps-rid { font-size: 10.5px; color: var(--ps-muted); }
.ps-countchip { border: 1px solid var(--ps-line); border-radius: 999px; padding: 0 6px; font-size: 10.5px; line-height: 1.5; color: var(--ps-muted); }
.ps-noproof { font-size: 10.5px; font-weight: 650; color: var(--ps-bad); }

/* THE TWO PANES: a table of contents that scrolls on its own and one initiative to read. */
.ps-crumbs { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 8px; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); }
.ps-crumb { border: 0; background: transparent; color: var(--ps-ink); font: inherit; font-size: 11.5px; padding: 2px 4px; border-radius: 6px; cursor: pointer; text-align: left; white-space: normal; }
.ps-crumb:hover { background: var(--ps-surface-2); }
.ps-crumb-current { font-size: 11.5px; color: var(--ps-ink); }
/* BALANCE: the table of contents takes at least 45 % of the frame; the content gets the rest
   with a floor wide enough to wrap text, never to clip it. */
.ps-navframe { display: grid; grid-template-columns: minmax(220px, 47fr) minmax(320px, 53fr); gap: 12px; height: min(72vh, 760px); min-height: 320px; min-width: 0; }
.ps-navpane { min-width: 0; min-height: 0; display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 4px; }
.ps-sortbar { display: flex; flex-wrap: wrap; gap: 2px 4px; align-items: center; }
.ps-sortbtn { border: 1px solid transparent; background: transparent; color: var(--ps-muted); font: inherit; font-size: 10.5px; padding: 2px 6px; border-radius: 999px; cursor: pointer; }
.ps-sortbtn:hover { background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-sortbtn.on { border-color: var(--ps-line-strong); background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-navlist { overflow: auto; display: block; border: 1px solid var(--ps-line); border-radius: 10px; padding: 6px; background: var(--ps-surface); }
.ps-navgroupwrap { display: block; }
.ps-navgrouprows { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: min-content; align-content: start; gap: 2px 6px; }
.ps-navitem { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(2.7em, auto) auto; gap: 2px; width: 100%; border: 0; background: transparent; color: inherit; font: inherit; padding: 8px; border-radius: 8px; cursor: pointer; text-align: left; }
.ps-navtitle { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13.5px; font-weight: 500; line-height: 1.35; white-space: normal; overflow-wrap: anywhere; }
/* ONE METADATA LINE: the stage word gives way with an ellipsis, N/M and the track keep their
   length, so every row has the same rhythm. */
.ps-navmeta { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; font-size: 11.5px; min-width: 0; }
.ps-navstage { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11.5px; color: var(--ps-muted); }
.ps-navmeta { display: flex; align-items: center; gap: 8px; font-size: 11.5px; }
/* THE TRACK IS VISIBLE AT ZERO TOO: 4 px, a solid rule colour, the same width in every row; the
   fill is the accent. N/M sits right before the track, so the pair reads as one value. */
.ps-navbar { flex: 0 0 64px; width: 64px; height: 4px; border-radius: 999px; background: var(--ps-track); overflow: hidden; }
.ps-navbar i { display: block; height: 100%; background: var(--ps-accent); border-radius: 999px; }
.ps-navmeta .ps-navcount { margin-left: auto; font-variant-numeric: tabular-nums; color: var(--ps-muted); }
.ps-navgroup { position: sticky; top: -6px; z-index: 2; margin: 8px 0 2px; padding: 3px 4px; font-size: 10.5px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); background: var(--ps-surface); }
.ps-navitem > .ps-navmeta .ps-navcount { color: var(--ps-muted); }
.ps-navitem:hover { background: var(--ps-surface-2); }
/* THE RING IS PAINTED INSIDE THE ROW: the browser outline drew a heavy frame that escaped the
   row's edges on the screenshot, so it is removed and 2 px of inset shadow replace it. */
.ps-navitem:focus, .ps-navitem:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--ps-accent); }
.ps-navitem.sel:focus, .ps-navitem.sel:focus-visible { box-shadow: inset 0 0 0 2px var(--ps-accent), inset 0 0 0 1px var(--ps-line-strong); }
.ps-navitem.sel { background: color-mix(in srgb, var(--ps-accent) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ps-accent) 40%, transparent); }
.ps-navcount { flex: 0 0 auto; font-variant-numeric: tabular-nums; color: var(--ps-muted); font-size: 10px; }
.ps-navitem.sel .ps-navcount, .ps-navitem.sel .ps-navstage { color: var(--ps-ink); }
/* DARK THEME: the track keeps its 3:1 floor and the chip keeps its 4.5:1 floor on the dark
   surface, both by token rather than by eye. Measured in .tmp/plan-balance (chip 5.16,
   metadata 15.03, track 4.18 with these values). */
body[data-ds-dark-theme] .ps-root { --ps-track: color-mix(in srgb, var(--ps-ink) 50%, var(--ps-surface)); }
.ps-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--ps-muted); display: inline-block; }
.ps-dot-broken { background: var(--ps-bad); }
.ps-dot-in-work { background: var(--ps-accent); }
.ps-dot-waiting { background: var(--ps-warn); }
.ps-dot-verified { background: var(--ps-ok); }
.ps-dot-proposed { background: var(--ps-violet); }
.ps-dot-none { background: var(--ps-line-strong); }
.ps-planbody { overflow-y: auto; overflow-x: hidden; min-width: 0; max-width: 100%; border: 1px solid var(--ps-line); border-radius: 10px; padding: 12px; background: var(--ps-surface); }
.ps-planbody-h { margin: 0 0 6px; font-size: 15px; line-height: 1.35; overflow-wrap: anywhere; }
.ps-bodyhead { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 0 0 8px; min-width: 0; }
.ps-rrow, .ps-rbtn, .ps-rtitle, .ps-rmeta, .ps-planlist li { max-width: 100%; min-width: 0; overflow-wrap: anywhere; }
.ps-rbody { overflow-wrap: anywhere; }
/* AN EMPTY STATE INSIDE A REQUIREMENT BODY IS A LINE OR TWO: .ps-empty pads 26 px for a
   full-pane placeholder, which left ~52 px of dead height between the heading and the text. */
.ps-rbody .ps-empty { padding: 0 4px; margin: 0; }
/* 8 px rhythm inside the body: the default h5 margin left 19 px between a heading and its text. */
.ps-rbody h5 { margin: 12px 0 4px; }
.ps-rbody h5:first-child { margin-top: 0; }
.ps-rbody .ps-empty + .ps-empty { margin-top: 4px; }
/* THE RETURNED-PROOF LINE WRAPS: it inherits .ps-meta's nowrap and a case id is a long token, so
   the line used to run past the pane's right edge. */
/* THE PANEL BODY WRAPS ITS METADATA. .ps-meta is nowrap by default (short labels in a
   row), and a case note inside a requirement body inherited it: the paragraph's min-content
   width became the row's floor (554 px), so the row could not shrink and the pane scrolled.
   Inside the plan body every meta paragraph wraps, and long identifiers break. */
.ps-planbody .ps-meta { white-space: normal; overflow-wrap: anywhere; }
.ps-planbody .ps-meta code { white-space: normal; overflow-wrap: anywhere; text-overflow: clip; overflow: visible; }
.ps-returned { white-space: normal; overflow-wrap: anywhere; }
.ps-returned code { white-space: normal; overflow-wrap: anywhere; text-overflow: clip; overflow: visible; }
.ps-planbody .ps-meta, .ps-planbody p { overflow-wrap: anywhere; }
.ps-bodyhead .ps-iprog-n { font-size: 14px; font-variant-numeric: tabular-nums; }
.ps-fold { border-top: 1px solid var(--ps-line); padding: 6px 0 0; margin: 8px 0 0; }
.ps-fold summary { cursor: pointer; font-size: 11.5px; color: var(--ps-muted); }
.ps-stagecount-quiet { color: var(--ps-muted); }
.ps-stagecount-quiet b { font-size: 15px; font-weight: 500; color: var(--ps-muted); }
.ps-stagecount-quiet { color: color-mix(in srgb, var(--ps-muted) 80%, var(--ps-ink)); }
.ps-stagecount.on { border-radius: 8px; background: var(--ps-surface-2); box-shadow: inset 0 0 0 1px var(--ps-line-strong); }
.ps-stagecount { border: 1px solid transparent; background: transparent; font: inherit; padding: 2px 8px 2px 4px; border-radius: 8px; cursor: pointer; color: var(--ps-muted); font-size: 11.5px; max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
.ps-stagecount b { font-size: 18px; font-variant-numeric: tabular-nums; color: var(--ps-ink); margin-right: 4px; }
.ps-stages { display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 16px; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); min-width: 0; max-width: 100%; }
.ps-stagecount-broken b { color: var(--ps-bad); }
.ps-stagecount b { font-size: 18px; font-variant-numeric: tabular-nums; color: var(--ps-ink); margin-right: 4px; }
.ps-stagechip { display: inline-flex; align-items: center; gap: 4px; border-radius: 999px; padding: 0 7px; font-size: 10.5px; line-height: 1.6; font-weight: 650; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-stage-in-work { border-color: color-mix(in srgb, var(--ps-accent) 45%, var(--ps-line)); color: var(--ps-accent); background: color-mix(in srgb, var(--ps-accent) 10%, transparent); }
.ps-stage-not-started { color: var(--ps-muted); border-color: var(--ps-line-strong); background: transparent; }
.ps-stage-waiting { border-color: color-mix(in srgb, var(--ps-warn) 45%, var(--ps-line)); color: var(--ps-warn); background: color-mix(in srgb, var(--ps-warn) 10%, transparent); }
.ps-stage-broken { border-color: color-mix(in srgb, var(--ps-bad) 50%, var(--ps-line)); color: var(--ps-bad); background: color-mix(in srgb, var(--ps-bad) 10%, transparent); }
.ps-stage-verified { border-color: color-mix(in srgb, var(--ps-ok) 45%, var(--ps-line)); color: var(--ps-ok-ink); background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-stage-proposed { color: var(--ps-violet-ink); border-color: color-mix(in srgb, var(--ps-violet) 45%, var(--ps-line)); }
.ps-casetitle { display: block; }
.ps-casemeta { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 6px; margin-top: 4px; }
.ps-rbody { padding: 0 0 8px 8px; }
.ps-caselist { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; }
.ps-case { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 1.5; border-bottom: 1px solid var(--ps-line); padding-bottom: 4px; overflow-wrap: anywhere; }
.ps-plansec h5 { margin: 8px 0 4px; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; color: var(--ps-muted); }
.ps-root .ps-plansec .ps-meta, .ps-root .ps-icard .ps-meta { font-size: 10.5px; }
.ps-searchbar { display: flex; align-items: center; gap: 8px; margin: 10px 0 4px; }
.ps-searchbar .ps-input { flex: 1; min-width: 0; }
.ps-hrow { border-bottom: 1px solid var(--ps-line); }
.ps-hbtn { display: block; width: 100%; text-align: left; border: 0; background: transparent; color: inherit; font: inherit; padding: 7px 4px; cursor: pointer; border-radius: 6px; }
.ps-hbtn:hover { background: var(--ps-surface-2); }
.ps-hbtn[aria-expanded="true"] { background: var(--ps-surface-2); }
.ps-node { padding: 4px 4px 10px 16px; border-left: 2px solid var(--ps-line-strong); margin: 0 0 6px 4px; }
.ps-node h4, .ps-plansec h3 { margin: 12px 0 5px; }
.ps-node h4 { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--ps-muted); }
.ps-run { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 650; }
.ps-run.ok { color: var(--ps-ok-ink); }
.ps-run.bad { color: var(--ps-bad); }
.ps-linkbtn { border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); border-radius: 6px; font: inherit; font-size: 11px; padding: 0 5px; cursor: pointer; }
.ps-planinit th:nth-child(1), .ps-planinit td:nth-child(1) { width: 58%; }
.ps-planinit th:nth-child(2), .ps-planinit td:nth-child(2) { width: 14%; }
.ps-planinit th:nth-child(3), .ps-planinit td:nth-child(3) { width: 28%; }
/* The list must FIT the panel: fixed px widths for the narrow columns, the rest to Task. */
/* The list has SEVEN columns; 690 px left the Task column ~80 px and the 84 px status
   column narrower than the needs-rebrief select, so the select painted over the TASK id
   (the owner saw "ASK-008") and every cell wrapped into its neighbour. The status column now
   fits the longest status, the Task column gets the remaining width, and the cells align on
   their middle line. */
/* Seven columns fit the wider panel; when the panel is narrower than the table the wrap
   scrolls LOCALLY and the main area never scrolls horizontally, so the last column and its
   hint cannot leave the window. */
/* FIVE COLUMNS, NO MINIMUM WIDTH. The list used to demand 880px for seven columns, so any
   narrower panel scrolled sideways and the last columns were cut. The requirement moved into the
   Task cell, and the two secondary columns drop out by container width instead. */
.ps-table.ps-tasklist { table-layout: fixed; width: 100%; }
.ps-table.ps-tasklist th:nth-child(1), .ps-table.ps-tasklist td:nth-child(1) { width: 104px; }
.ps-table.ps-tasklist th:nth-child(2), .ps-table.ps-tasklist td:nth-child(2) { width: auto; }
.ps-table.ps-tasklist th:nth-child(3), .ps-table.ps-tasklist td:nth-child(3) { width: 148px; }
.ps-table.ps-tasklist th:nth-child(4), .ps-table.ps-tasklist td:nth-child(4) { width: 88px; }
/* THE RIGHT COLUMN CARRIES A SENTENCE, NOT A NUMBER: "awaiting acceptance · 59 min" is wider than
   any column can be at a narrow window, and a nowrap cell painted it past the table edge, cut by
   the container (owner, 2026-12-10: "awaiting accep..."). The cell wraps and its words break
   rather than travel outside the row. */
.ps-table.ps-tasklist th:nth-child(5), .ps-table.ps-tasklist td:nth-child(5) { width: 104px; }
.ps-table.ps-tasklist td:nth-child(5) { white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
.ps-table.ps-tasklist td { vertical-align: middle; }
.ps-table.ps-tasklist td:nth-child(1) { white-space: nowrap; }
.ps-statuswrap, .ps-status.ps-statusselect { max-width: 100%; box-sizing: border-box; }
.ps-rolecell { font-size: 11.5px; overflow-wrap: anywhere; min-width: 0; }
.ps-rolecell b { display: block; font-weight: 650; }
.ps-rolecell .ps-meta { display: block; }
/* THE MODEL IS A FACT ABOUT THE RUN, so it keeps the code face and its own line under the role. */
.ps-model { display: inline-block; max-width: 100%; margin-top: 2px; padding: 0 4px; border: 1px solid var(--ps-line); border-radius: 4px; background: var(--ps-surface-2); color: var(--ps-muted); font: 10.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; vertical-align: bottom; }
.ps-roleline { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; margin-top: 4px; font-size: 11.5px; }
.ps-roleline b { font-weight: 650; }
/* THE QUIET TAG: side work is named beside the title, not in the slot a requirement would
   fill, so a chore cannot read as a requirement. */
.ps-tag { display: inline-block; margin-left: 6px; padding: 0 5px; border-radius: 4px; background: var(--ps-surface-3); color: var(--ps-muted); font: 650 10px/1.6 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .03em; text-transform: uppercase; vertical-align: 1px; }
.ps-tasktitle { margin-top: 3px; font-weight: 600; }
.ps-reqline { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px; }
/* THE PROGRESS CELL IS ONE LINE: a measured step count, a dot, then the live agents. */
.ps-progress { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.ps-progress .ps-sep { color: var(--ps-line-strong); }
.ps-progress .ps-live { color: var(--ps-muted); font-size: 10.5px; }
.ps-progress .ps-live.on { color: var(--ps-ok); font-weight: 650; }
/* THE TABLE WRAP IS ITS OWN CONTAINER, so the columns answer the width the TABLE gets, not the
   width of the whole panel: a 1200px window with a 480px content column hid nothing before. */
.ps-tablewrap { container-type: inline-size; }
@container (max-width: 700px) {
  .ps-table.ps-tasklist .ps-col-progress { display: none; }
}
@container (max-width: 520px) {
  .ps-table.ps-tasklist .ps-col-updated { display: none; }
  .ps-table.ps-tasklist th:nth-child(1), .ps-table.ps-tasklist td:nth-child(1) { width: 96px; }
  /* 124px is the width where a 17-character model id such as deepseek-flash still fits the chip
     on one line; narrower truncates the one fact the model chip exists to show. */
  .ps-table.ps-tasklist th:nth-child(3), .ps-table.ps-tasklist td:nth-child(3) { width: 124px; }
}
.ps-table.ps-tasklist .ps-updated { white-space: nowrap; font-variant-numeric: tabular-nums; font-size: 11px; color: var(--ps-muted); }
/* THE ROW'S CURRENT RUN (OV-4): a working child is the live state, a finished one waits for
   acceptance; the plain updated time stays quiet beside them. */
.ps-table.ps-tasklist .ps-updated.ps-running { color: var(--ps-ok); font-weight: 600; }
.ps-run { color: var(--ps-warn); font-size: 10.5px; font-variant-numeric: tabular-nums; }
.ps-subbar .ps-count { color: var(--ps-muted); font-size: 11px; }
.ps-cellchips { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; }
.ps-subbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 8px; }
.ps-group { display: inline-flex; align-items: center; gap: 2px; border: 1px solid var(--ps-line); border-radius: 8px; padding: 2px; background: var(--ps-surface-2); }
.ps-group button { min-height: 24px; border: 0; border-radius: 6px; background: transparent; color: var(--ps-muted); padding: 3px 8px; font: inherit; font-size: 11.5px; font-weight: 650; cursor: pointer; }
.ps-group button.on { background: var(--ps-surface); color: var(--ps-ink); box-shadow: 0 0 0 1px var(--ps-line); }
.ps-group button:disabled { opacity: .55; cursor: default; }
.ps-empty { max-width: 64ch; padding: 26px 4px; color: var(--ps-muted); }
.ps-empty h2 { margin: 0 0 5px; font-size: 15px; color: var(--ps-ink); }
.ps-empty p { margin: 0 0 6px; }
.ps-empty code, .ps-code { font: 11.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--ps-surface-2); border: 1px solid var(--ps-line); border-radius: 5px; padding: 0 4px; overflow-wrap: anywhere; }
.ps-alert { border: 1px solid color-mix(in srgb, var(--ps-bad) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-bad) 8%, transparent); color: var(--ps-bad); border-radius: 8px; padding: 7px 9px; margin: 0 0 10px; font-size: 12px; overflow-wrap: anywhere; }
.ps-alert code { font: 11px/1.5 ui-monospace, monospace; }
.ps-warnline { border: 1px solid color-mix(in srgb, var(--ps-warn) 40%, var(--ps-line)); background: color-mix(in srgb, var(--ps-warn) 7%, transparent); color: var(--ps-ink); border-radius: 8px; padding: 6px 9px; margin: 0 0 10px; font-size: 11.5px; }
.ps-mapbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 0 0 8px; font-size: 11.5px; color: var(--ps-muted); }
.ps-mapstage { height: 100%; min-height: 0; border: 0; border-radius: 0; overflow: hidden; background: var(--ps-surface); }
.ps-mapstage > .dmv { height: 100%; }
/* The Design map is the one mode that is a canvas rather than a document: it takes the whole
   body (no 14px padding, no page scroll) so the editor fills the panel and grows with it. The
   620px ceiling the map used to have is what made the Excalidraw page a strip. */
.ps-main-map { display: flex; flex-direction: column; padding: 0; overflow: hidden; }
.ps-main-map .ps-mapstage { flex: 1 1 auto; }
.ps-maplist { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
.ps-maplist li { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 12px; }
.ps-nodebadge { position: absolute; min-width: 18px; height: 16px; padding: 0 4px; border-radius: 999px; border: 1px solid color-mix(in srgb, #FFB020 58%, var(--ps-line)); /* #FFB020 is TYPE_COLOR.req */ background: color-mix(in srgb, #FFB020 22%, var(--ps-surface)); color: var(--ps-ink); font: 9.5px/14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-weight: 700; text-align: center; white-space: nowrap; pointer-events: none; }
.ps-nodefacts { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 10px; margin: 0 0 12px; font-size: 12px; }
.ps-nodefacts dt { color: var(--ps-muted); }
.ps-nodefacts dd { margin: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11.5px; }
.ps-drawer .ps-drawerhead { display: flex; align-items: flex-start; gap: 8px; margin: 0 0 8px; }
.ps-drawer .ps-drawerhead .grow { flex: 1; min-width: 0; }
.ps-drawer .ps-drawerhead .ps-btn.close { flex: none; }
.ps-drawer h2 { font-size: 15px; line-height: 1.3; margin: 0 0 5px; overflow-wrap: anywhere; }
.ps-drawer h3 { font-size: 10px; letter-spacing: .1em; text-transform: uppercase; color: var(--ps-muted); margin: 0 0 4px; }
.ps-sec { margin: 0 0 14px; }
.ps-sec p { margin: 0 0 5px; font-size: 12.5px; overflow-wrap: anywhere; }
.ps-sec .muted { color: var(--ps-muted); font-size: 11.5px; }
.ps-defs { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 10px; margin: 0; font-size: 12px; }
.ps-defs dt { color: var(--ps-muted); }
.ps-defs dd { margin: 0; overflow-wrap: anywhere; }
.ps-pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 11.5px/1.55 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: var(--ps-surface); border: 1px solid var(--ps-line); border-radius: 8px; padding: 8px; max-height: 340px; overflow: auto; }
.ps-pre .red { color: var(--ps-bad); font-weight: 700; }
.ps-pre .green { color: var(--ps-ok); font-weight: 700; }
.ps-pre .dim { color: var(--ps-muted); }
.ps-chiplist { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.ps-visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.ps-loading { display: inline-flex; align-items: center; gap: 7px; color: var(--ps-muted); font-size: 12px; }
.ps-loading:before { content: ""; width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--ps-line); border-top-color: var(--ps-accent); animation: ps-spin .8s linear infinite; }
@keyframes ps-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ps-loading:before { animation: none; } }

/* ── Night desk shell: a navigation rail, the mode, and a persistent evidence rail ── */
.ps-top { background: var(--ps-surface); border-bottom-color: var(--ps-line); min-height: 52px; padding: 8px 16px; }
.ps-title { font-size: 18px; letter-spacing: -.015em; }
.ps-back { margin-right: 2px; }
.ps-windowgroup { display: inline-flex; align-items: center; gap: 2px; padding-left: 8px; border-left: 1px solid var(--ps-line); }
.ps-modebar { display: none; }
.ps-shell { flex: 1; min-height: 0; display: grid; grid-template-columns: 212px minmax(0, 1fr) 360px; }
.ps-shell.ps-no-rail { grid-template-columns: 212px minmax(0, 1fr); }
.ps-nav { min-width: 0; min-height: 0; overflow: auto; border-right: 1px solid var(--ps-line); background: var(--ps-paper); padding: 12px 10px; scrollbar-width: thin; }
.ps-navfilter { margin-top: 14px; }
.ps-nav .ps-kicker { margin: 0 0 7px; }
.ps-modes { display: flex; flex-direction: column; gap: 2px; }
.ps-mode { display: flex; align-items: center; width: 100%; min-height: 36px; border: 1px solid transparent; border-radius: 6px; background: transparent; color: var(--ps-muted); padding: 5px 8px; text-align: left; font: inherit; font-size: 12.5px; font-weight: 650; cursor: pointer; }
.ps-mode:hover { background: var(--ps-surface-2); color: var(--ps-ink); }
.ps-mode[aria-selected="true"] { background: var(--ps-surface-2); color: var(--ps-ink); border-color: var(--ps-line-strong); }
.ps-mode[aria-selected="true"]:before { content: ""; width: 2px; height: 16px; margin-right: 7px; background: var(--ps-type, var(--ps-accent)); }
.ps-navsec { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--ps-line); }
.ps-navsec .ps-muted, .ps-navsec p.muted { margin: 0; color: var(--ps-muted); font-size: 12px; line-height: 1.5; }
.ps-navfilter { border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface); padding: 8px; }
.ps-navfilter .t { font-size: 12.5px; font-weight: 650; line-height: 1.35; margin: 6px 0; overflow-wrap: anywhere; }
.ps-navfilter .ps-meta { white-space: normal; display: block; margin-top: 4px; }
.ps-navfoot { margin-top: 18px; color: var(--ps-muted); font-size: 11px; line-height: 1.5; }
.ps-mail { display: inline-flex; align-items: center; gap: 4px; color: var(--ps-muted); font-size: 11px; }
.ps-rail { min-width: 0; min-height: 0; overflow: auto; border-left: 1px solid var(--ps-line); background: var(--ps-surface); padding: 14px 14px 24px; scrollbar-width: thin; }
.ps-rail > .ps-drawer { border: 0; background: transparent; padding: 0; min-height: 0; overflow: visible; }
.ps-rail .ps-meta, .ps-railreq .ps-meta { white-space: normal; }
.ps-railhead { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; }
.ps-railhead .ps-kicker { margin: 0; }
.ps-railhead .ps-spacer { flex: 1; }
.ps-railreq { border-bottom: 1px solid var(--ps-line); padding-bottom: 10px; margin-bottom: 12px; }
.ps-railreq .t { font-size: 14px; font-weight: 650; line-height: 1.35; margin: 6px 0 0; overflow-wrap: anywhere; }
.ps-railsec { margin: 0 0 14px; }
.ps-railsec h3 { margin: 0 0 5px; font: 700 11px/1.4 var(--ps-sans, system-ui, sans-serif); letter-spacing: .1em; text-transform: uppercase; color: var(--ps-muted); }
.ps-evrow { display: flex; align-items: flex-start; gap: 6px; flex-wrap: wrap; padding: 6px 0; border-bottom: 1px solid var(--ps-line); }
.ps-evrow:last-child { border-bottom: 0; }
.ps-evrow .cmd { flex: 1 1 100%; min-width: 0; color: var(--ps-muted); font: 11px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ps-evsum { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 0 0 12px; }
.ps-evsum .cell { border: 1px solid var(--ps-line); border-radius: 6px; background: var(--ps-surface-2); padding: 7px 8px; }
.ps-evsum .n { display: block; color: var(--ps-ink); font: 700 18px/1.1 var(--ps-sans, system-ui, sans-serif); font-variant-numeric: tabular-nums; }
.ps-evsum .l { display: block; color: var(--ps-muted); font-size: 11px; margin-top: 2px; }
.ps-railnote { margin: 12px 0 0; color: var(--ps-muted); font-size: 11.5px; line-height: 1.5; }
.ps-root .dmv {
  --dmv-surface: var(--ps-paper);
  --dmv-surface-2: var(--ps-surface);
  --dmv-surface-3: var(--ps-surface-2);
  --dmv-ink: var(--ps-ink);
  --dmv-muted: var(--ps-muted);
  --dmv-line: var(--ps-line);
  --dmv-line-strong: var(--ps-line-strong);
  --dmv-accent: var(--ps-accent);
  --dmv-accent-ink: var(--ps-paper);
  --dmv-ok: var(--ps-ok);
  --dmv-warn: var(--ps-warn);
  --dmv-danger: var(--ps-bad);
}
.ps-root .ps-status.info { color: var(--ps-info); }
.ps-root .ps-kicker { font-size: 11px; letter-spacing: .1em; }
.ps-root .ps-status { font-size: 11px; }
.ps-root .ps-col h3, .ps-root .ps-table th, .ps-root .ps-drawer h3, .ps-root .ps-sec h3 { font-size: 11px; }
.ps-root .ps-meta { font-size: 11px; }
.ps-root .ps-btn { background: var(--ps-surface-2); border-color: var(--ps-line-strong); }
.ps-root .ps-btn:hover { background: var(--ps-surface-3); }
.ps-root .ps-btn.small { min-height: 24px; }
.ps-root .ps-ro { background: color-mix(in srgb, var(--ps-ok) 10%, transparent); }
.ps-root .ps-chip { background: color-mix(in srgb, var(--ps-type) 18%, var(--ps-surface-2)); }
.ps-root .ps-chip:hover { background: color-mix(in srgb, var(--ps-type) 28%, var(--ps-surface-2)); }
.ps-root .ps-reqrow { background: var(--ps-surface-2); }
.ps-root .ps-reqrow.sel { background: color-mix(in srgb, var(--ps-accent) 8%, var(--ps-surface-2)); }
.ps-root .ps-col, .ps-root .ps-card, .ps-root .ps-table tbody tr:hover { background: var(--ps-surface-2); }
.ps-root .ps-card { background: var(--ps-surface); }
.ps-root .ps-pre { background: var(--ps-paper); }
@container (max-width: 1000px) {
  /* BOTH SPELLINGS: .ps-shell.ps-no-rail (two classes) beats a query's single .ps-shell rule
     whatever the order, so the narrow layout used to lose to the desktop grid and the content
     column stayed 308px wide at a 520px panel. */
  .ps-shell, .ps-shell.ps-no-rail { grid-template-columns: 196px minmax(0, 1fr); }
  .ps-rail { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--ps-line); max-height: 46vh; }
}
@container (max-width: 760px) {
  .ps-shell, .ps-shell.ps-no-rail { grid-template-columns: minmax(0, 1fr); }
  .ps-nav { border-right: 0; border-bottom: 1px solid var(--ps-line); overflow: visible; }
  /* THE MODES WRAP, THEY DO NOT SCROLL OUT OF REACH. A horizontal strip hid "Plan" and
     "Documents" behind a scrollbar nobody saw; two short rows keep every mode visible. */
  .ps-modes { flex-direction: row; flex-wrap: wrap; overflow: visible; padding-bottom: 2px; }
  .ps-mode { flex: 0 0 auto; width: auto; }
  .ps-mode[aria-selected="true"]:before { display: none; }
  .ps-navsec, .ps-navfoot { display: none; }
  .ps-rail { max-height: 55vh; }
}
/* ── the owner's Edit mode ──────────────────────────────────────────────────────────────
   The form is the drawer's third tab. A field the owner has taken over keeps a badge and a
   release action on the same row, so "why did my text not move?" is answered where it happened. */
.ps-edit-form { display: grid; gap: 10px; margin: 0 0 12px; }
.ps-edit-field { display: grid; gap: 3px; }
.ps-edit-field > .ps-edit-label { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--ps-muted); }
.ps-edit-field input[type="text"], .ps-edit-field input[type="number"], .ps-edit-field textarea, .ps-edit-field select {
  width: 100%; box-sizing: border-box; padding: 6px 8px; border-radius: 8px;
  border: 1px solid var(--ps-line); background: var(--ps-surface); color: var(--ps-ink);
  font: 12.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ps-edit-field textarea { resize: vertical; min-height: 34px; }
.ps-edit-field input:focus-visible, .ps-edit-field textarea:focus-visible, .ps-edit-field select:focus-visible {
  outline: 2px solid var(--ps-accent); outline-offset: 1px;
}
.ps-edit-field .ps-edit-hint { color: var(--ps-muted); font-size: 11px; }
.ps-edit-field.manual > .ps-edit-label { color: var(--ps-ink); }
.ps-manual-badge { display: inline-flex; align-items: center; gap: 4px; padding: 0 6px; border-radius: 999px; font-size: 9.5px; letter-spacing: .04em; text-transform: none; border: 1px solid color-mix(in srgb, #FFB020 55%, var(--ps-line)); background: color-mix(in srgb, #FFB020 16%, transparent); color: var(--ps-ink); }
.ps-edit-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 0 0 10px; }
.ps-edit-actions .ps-btn.primary { background: var(--ps-accent); border-color: var(--ps-accent); color: var(--ps-accent-ink, #fff); }
.ps-edit-note { border-radius: 8px; padding: 7px 9px; font-size: 11.5px; margin: 0 0 10px; border: 1px solid var(--ps-line); background: var(--ps-surface); }
.ps-edit-note.bad { border-color: color-mix(in srgb, var(--ps-bad) 55%, var(--ps-line)); color: var(--ps-bad); }
.ps-edit-note.ok { border-color: color-mix(in srgb, var(--ps-ok) 55%, var(--ps-line)); }
.ps-edit-readonly { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 2px 10px; font-size: 11px; color: var(--ps-muted); margin: 0; }
.ps-edit-readonly dt { white-space: nowrap; }
.ps-edit-readonly dd { margin: 0; overflow-wrap: anywhere; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }

/* ── requirements from the analysis record ───────────────────────────────────────────────
   The row is a button; the editor opens in the list. Labels on the Requirements and Plan
   screens are Russian (the owner's language); the requirement's own words stay as written. */
.ps-filters { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin: 0 0 8px; }
.ps-field { display: grid; gap: 3px; font-size: 11px; color: var(--ps-muted); }
.ps-field > span { letter-spacing: .04em; text-transform: uppercase; }
.ps-field input[type="search"], .ps-field input[type="date"], .ps-field input[type="text"], .ps-field select, .ps-field textarea {
  padding: 5px 8px; border-radius: 8px; border: 1px solid var(--ps-line);
  background: var(--ps-surface); color: var(--ps-ink); font: 12.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.ps-field textarea { resize: vertical; width: 100%; box-sizing: border-box; }
.ps-check { grid-auto-flow: column; align-items: center; gap: 5px; }
.ps-check input { accent-color: var(--ps-accent); }
.ps-summary { color: var(--ps-muted); font-size: 11.5px; margin: 0 0 8px; }
.ps-legend { margin: 0 0 10px; font-size: 12px; }
.ps-legend summary { cursor: pointer; color: var(--ps-muted); }
.ps-legend ul { margin: 6px 0 4px; padding-left: 18px; }
.ps-legend li { margin: 2px 0; }

.ps-tier { display: inline-flex; align-items: center; padding: 0 6px; border-radius: 999px; font-size: 10px; letter-spacing: .03em; border: 1px solid var(--ps-line); color: var(--ps-ink); }
.ps-tier.must { border-color: color-mix(in srgb, #F97316 55%, var(--ps-line)); }
.ps-tier.backlog { opacity: .8; }
.ps-debtchip { display: inline-flex; align-items: center; padding: 0 6px; border-radius: 999px; font-size: 10px; border: 1px solid color-mix(in srgb, #EF4444 55%, var(--ps-line)); color: #EF4444; }
.ps-need { color: var(--ps-muted); font-size: 12px; }
.ps-need b { color: var(--ps-ink); font-weight: 600; }
.ps-status.proven { color: #22C55E; }
.ps-status.violated { color: #EF4444; }
.ps-status.deferred { color: #F59E0B; }
.ps-status.withdrawn { color: #94A3B8; }
.ps-status.superseded { color: #A78BFA; }
.ps-status.attention { color: #F97316; }
.ps-count.attention b { color: #F97316; }
.ps-count.drift b { color: #A78BFA; }
/* THE REQUIREMENT EDITOR IS IN THE LIST, NOT IN A DIALOG. The row keeps its place, the
   editor opens under it, and the page scrolls as one column; nothing is clipped by a viewport. */
.ps-reqitem { display: grid; min-width: 0; }
.ps-reqitem.open .ps-reqrow { border-radius: 10px 10px 0 0; border-bottom-color: transparent; }
.ps-reqeditor { border: 1px solid var(--ps-accent); border-top: 0; border-radius: 0 0 10px 10px; background: var(--ps-surface); padding: 12px 14px 14px; min-width: 0; max-height: calc(100vh - 270px); overflow: auto; overscroll-behavior: contain; }
.ps-reqeditor-head { display: flex; gap: 10px; align-items: flex-start; flex-wrap: wrap; }
.ps-reqeditor-head h2 { margin: 0; font-size: 16px; line-height: 1.35; overflow-wrap: anywhere; flex: 1 1 320px; }
.ps-reqeditor-head .ps-kicker { margin: 0; flex-basis: 100%; }
.ps-reqeditor-head .ps-btn { margin-left: auto; flex: 0 0 auto; }
.ps-reqeditor-meta { display: flex; flex-wrap: wrap; gap: 6px 10px; align-items: center; margin: 8px 0 0; }
.ps-reqeditor .ps-sec { margin: 12px 0 0; min-width: 0; }
.ps-reqeditor .ps-sec h3 { margin: 0 0 6px; font-size: 13px; }
.ps-reqeditor .ps-sec h4 { margin: 8px 0 4px; font-size: 12px; color: var(--ps-muted); }
/* THE OPEN REQUIREMENT WRAPS ITS METADATA, like the rail and the plan body before it. .ps-meta
   is nowrap by default for short labels; in this editor the same class carries whole sentences
   ("Why: …", "Text and weight …", "One save: …"). Nowrap gave the open row an 845px-wide
   min-content, so the list column could not shrink: on a narrower panel the card and its text
   ran past the right edge and .ps-main's overflow-x: hidden cut them with no scrollbar. */
.ps-reqeditor .ps-meta { white-space: normal; overflow-wrap: anywhere; }
.ps-autogrow { width: 100%; min-height: 72px; max-height: 320px; resize: vertical; overflow: auto; }
.ps-criteria-edit { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
.ps-criterion-edit { display: grid; grid-template-columns: max-content max-content minmax(0, 1fr) max-content; gap: 6px; align-items: center; min-width: 0; }
.ps-criterion-edit input { min-width: 0; width: 100%; padding: 5px 8px; border-radius: 8px; border: 1px solid var(--ps-line); background: var(--ps-surface-2); color: var(--ps-ink); font: 12.5px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.ps-criterion-edit .ps-cover { white-space: nowrap; justify-self: start; width: max-content; }
.ps-reqeditor-two { display: grid; grid-template-columns: minmax(160px, 240px) minmax(0, 1fr); gap: 12px; align-items: start; }
.ps-reqeditor-foot { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 14px; padding: 10px 0 4px; border-top: 1px solid var(--ps-line); position: sticky; bottom: 0; background: var(--ps-surface); z-index: 1; }
.ps-reqeditor-foot .ps-meta { margin-left: auto; }
.ps-reqchevron { margin-left: auto; color: var(--ps-muted); font-size: 12px; }
.ps-reqactions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 0 0 8px; }
.ps-intake { display: grid; gap: 8px; border: 1px solid var(--ps-line); border-radius: 10px; padding: 10px 12px; margin: 0 0 10px; background: var(--ps-surface-2); }
.ps-intake .ps-rowbtns { margin-top: 2px; }
.ps-history, .ps-startwork { margin-top: 14px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-history > summary, .ps-startwork > summary { cursor: pointer; font-weight: 600; }
.ps-history-list { margin: 6px 0 0; padding-left: 18px; display: grid; gap: 5px; font-size: 12px; }
.ps-history-list p { margin: 2px 0 0; }
.ps-startwork form { display: grid; gap: 8px; margin-top: 8px; }
.ps-draftchip { display: inline-flex; padding: 0 6px; border-radius: 999px; border: 1px dashed var(--ps-warn); color: var(--ps-warn); font-size: 11px; font-weight: 600; }
.ps-decision { margin-top: 14px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-decision > summary { cursor: pointer; font-weight: 600; }
.ps-answer { white-space: pre-wrap; }
.ps-defs { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 12px; margin: 4px 0 0; font-size: 12px; }
.ps-defs dt { color: var(--ps-muted); white-space: nowrap; }
.ps-defs dd { margin: 0; overflow-wrap: anywhere; }
.ps-ownbox { border-left: 3px solid var(--ps-accent); padding: 6px 10px; background: color-mix(in srgb, var(--ps-accent) 7%, transparent); border-radius: 6px; }
.ps-cid { font-size: 11px; color: var(--ps-muted); }
.ps-cover.yes { color: #22C55E; font-size: 11px; }
.ps-cover.no { color: var(--ps-muted); font-size: 11px; }
.ps-editgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 12px; margin-top: 6px; }
.ps-fieldblock { display: grid; gap: 6px; align-content: start; }
.ps-fieldblock.wide { grid-column: 1 / -1; }
.ps-editblock { margin-top: 8px; border-top: 1px solid var(--ps-line); padding-top: 8px; }
.ps-editblock summary { cursor: pointer; font-weight: 600; }
.ps-rowbtns { display: flex; flex-wrap: wrap; gap: 8px; align-items: end; }
.ps-plangroup { margin-top: 14px; }
.ps-plangroup h3 { font-size: 13px; margin: 0 0 6px; }
.ps-drift-head { display: flex; gap: 10px; align-items: baseline; margin: 4px 0; }
.ps-drift-num { font-size: 30px; font-weight: 700; line-height: 1; }
.ps-changes { margin: 0; padding-left: 18px; display: grid; gap: 4px; }
.ps-tag { display: inline-flex; padding: 0 6px; margin-right: 6px; border-radius: 999px; border: 1px solid var(--ps-line); font-size: 10px; color: var(--ps-muted); }
.ps-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 16px; }
@media (max-width: 720px) {
  .ps-criterion-edit { grid-template-columns: max-content minmax(0, 1fr); }
  .ps-criterion-edit .ps-cid { grid-column: 1; }
  .ps-criterion-edit .ps-cover { grid-column: 2; justify-self: start; }
  .ps-criterion-edit input { grid-column: 1 / -1; }
  .ps-criterion-edit .ps-criterion-remove { grid-column: 1 / -1; justify-self: start; }
  .ps-reqeditor-two { grid-template-columns: minmax(0, 1fr); }
  .ps-reqeditor-foot .ps-meta { margin-left: 0; }
  .ps-filters { gap: 6px 8px; }
  .ps-defs { grid-template-columns: minmax(0, 1fr); }
  .ps-defs dt { margin-top: 4px; }
}


/* ── the build line and the corner of B3-FIX ───────────────────────────────────────────── */
.ps-buildline { margin: 2px 0 0; font-size: 11.5px; color: var(--ps-muted); }
.ps-driftsec { margin: 4px 0 0; font-size: 11px; }
.ps-driftsec summary { cursor: pointer; color: var(--ps-muted); }
.ps-driftdl { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 3px 8px; margin: 5px 0 0; }
.ps-driftdl dt { color: var(--ps-muted); white-space: nowrap; }
.ps-driftdl dd { margin: 0; overflow-wrap: anywhere; }
.ps-driftchanges { margin: 0; padding-left: 14px; }
.ps-navcounts { margin: 4px 0 0; font-size: 11px; color: var(--ps-muted); }
.ps-count.build { color: var(--ps-muted); }


/* The Requirements and Plan screens keep the panel's pre-B3 rows (.ps-reqrow, .ps-plansec);
   only the shared toolbar and the plan action tag are new. */
/* ONE GRID AT THE TOP OF EVERY MODE (owner, 2026-12-10): the title on the left, the actions on
   the right, one baseline; the search takes the full width; the counter and the filters share
   the next line. The same paddings in Requirements, Plan and Tests. */
/* THE TITLE AND THE RIGHT CELL START AT THE SAME TOP, not at a shared baseline: the right cell
   is one line in Tests, two in Plan and a button row in Requirements, and a shared baseline pushed the
   title down by that difference (7 px in Tests, 13 in Plan). The two cells own their height. */
.ps-topline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: start; gap: 2px 12px; margin: 0 0 4px; }
.ps-topline .ps-kicker { margin: 0; }
.ps-topline .ps-rowbtns { align-items: center; gap: 6px; margin: 0; }
.ps-toolbar { margin: 6px 0 6px; }
.ps-toolbar .ps-field { width: 100%; }
.ps-toolbar input[type="search"] { width: 100%; }
.ps-filterline { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 6px 12px; margin: 0 0 8px; }
.ps-filterline .ps-summary { margin: 0; }
.ps-filterline .ps-rowbtns { align-items: center; gap: 6px; margin: 0; }
.ps-reqbar { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: end; margin: 0 0 8px; }
.ps-search input { width: 200px; }
.ps-planaction { font-size: 10.5px; color: var(--ps-muted); white-space: nowrap; }
.ps-docs { max-width: 1100px; }
.ps-doclist { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 6px; }
.ps-docrow { display: grid; grid-template-columns: minmax(0, 1fr) max-content max-content; gap: 10px; align-items: center; width: 100%; border: 1px solid var(--ps-line); border-radius: 9px; background: var(--ps-surface-2); color: var(--ps-ink); padding: 8px 10px; font: inherit; text-align: left; cursor: pointer; }
.ps-docrow:hover { border-color: var(--ps-line-strong); }
.ps-docrow:focus-visible { outline: 2px solid var(--ps-accent); outline-offset: 1px; }
.ps-docrow.sel { border-color: var(--ps-accent); box-shadow: inset 3px 0 0 var(--ps-accent); }
.ps-docpath { font-size: 12px; overflow-wrap: anywhere; }
.ps-docdate, .ps-docsize { font-size: 11px; color: var(--ps-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ps-docstale { justify-self: start; border: 1px dashed var(--ps-warn); color: var(--ps-warn); border-radius: 999px; padding: 0 6px; font-size: 10.5px; }
.ps-docview { margin-top: 14px; border: 1px solid var(--ps-line); border-radius: 10px; padding: 10px 12px; background: var(--ps-surface); }
.ps-docview-head { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.ps-docview-head h3 { margin: 0; font-size: 13px; overflow-wrap: anywhere; flex: 1 1 320px; }
.ps-docview-head .ps-btn { margin-left: auto; }
.ps-docpre { max-height: 60vh; overflow: auto; margin: 10px 0 0; padding: 10px; border: 1px solid var(--ps-line); border-radius: 8px; background: var(--ps-surface-2); color: var(--ps-ink); white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
@media (max-width: 760px) { .ps-docrow { grid-template-columns: minmax(0, 1fr) max-content; } .ps-docdate { grid-column: 1 / -1; } }


`

    /* ---------- read + parse helpers (read-only) ---------- */

    function isMissing(error) {
      const text = `${error?.code ?? ''} ${error?.message ?? ''}`.toLowerCase()
      return text.includes('not-found') || text.includes('not found') || text.includes('no such file') || text.includes('enoent') || text.includes('no entry at')
    }

    function errorText(error) {
      if (error === null || error === undefined) return 'unknown error'
      return String(error.message ?? error.code ?? error)
    }

    async function readText(remote, sessionId, path, signal) {
      if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.read !== 'function') {
        return { ok: false, code: 'workspace_files_unavailable', message: 'This build has no workspaceFiles read API.' }
      }
      let offset = 1
      let text = ''
      let complete = false
      for (let page = 0; page < 60; page += 1) {
        let result
        try {
          // 5000 is the gateway's maximum page; the index is kept under it so a read is one trip.
          result = await remote.workspaceFiles.read(sessionId, path, { offset, limit: 5000 }, signal)
        } catch (error) {
          return { ok: false, code: 'read_failed', message: errorText(error) }
        }
        if (result?.ok !== true) return { ok: false, code: result?.error?.code ?? 'read_failed', message: errorText(result?.error), missing: isMissing(result?.error) }
        const value = result.value
        if (value === null || value === undefined) return { ok: false, code: 'read_failed', message: `${path}: read returned no value` }
        text += value.text
        if (value.eof) {
          complete = true
          break
        }
        if (value.lines === 0) return { ok: false, code: 'read_too_large', message: `${path}: the read did not reach EOF` }
        offset = value.offset + value.lines
        text += '\n'
      }
      if (!complete) return { ok: false, code: 'read_too_large', message: `${path}: more than 60 pages` }
      return { ok: true, text }
    }

    async function readJson(remote, sessionId, path, signal) {
      const read = await readText(remote, sessionId, path, signal)
      if (read.ok !== true) return read
      if (read.text.trim() === '') return { ok: false, code: 'empty_file', message: `${path} is empty` }
      try {
        return { ok: true, value: JSON.parse(read.text), text: read.text }
      } catch (error) {
        return { ok: false, code: 'invalid_json', message: `${path}: ${errorText(error)}` }
      }
    }

    function unquoteScalar(text) {
      const trimmed = String(text ?? '').trim()
      if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
        try {
          return JSON.parse(trimmed)
        } catch {
          return trimmed.slice(1, -1)
        }
      }
      if (trimmed === 'true') return true
      if (trimmed === 'false') return false
      if (trimmed === 'null' || trimmed === '~') return null
      // The state writer emits a number unquoted and quotes a numeric STRING, so a bare
      // number here is a number (stepsDone, revision) and never a lost title.
      if (/^-?\d+$/.test(trimmed)) return Number(trimmed)
      if (/^-?\d+\.\d+$/.test(trimmed)) return Number(trimmed)
      return trimmed
    }

    /**
     * Split an inline list on commas OUTSIDE a JSON string. The state writer quotes an item
     * that would not read back as itself, so an item may contain a comma or a bracket; a
     * backslash escapes only inside a double-quoted string, and an apostrophe is literal.
     */
    function splitInlineList(value) {
      const out = []
      let current = ''
      let quoted = false
      let escaped = false
      for (const character of String(value)) {
        if (escaped) {
          current += character
          escaped = false
        } else if (quoted && character === '\\') {
          current += character
          escaped = true
        } else if (character === '"') {
          quoted = !quoted
          current += character
        } else if (character === ',' && !quoted) {
          out.push(current)
          current = ''
        } else {
          current += character
        }
      }
      if (current.trim() !== '') out.push(current)
      return out.map(unquoteScalar)
    }

    /** The state entity format is line-based (lib/format.mjs); this reads only its subset. */
    function parseEntityText(text) {
      const normalized = String(text ?? '').replace(/\r\n/g, '\n')
      const lines = normalized.split('\n')
      if (lines[0] !== '---') return { frontmatter: {}, body: normalized }
      const close = lines.indexOf('---', 1)
      if (close < 0) return { frontmatter: {}, body: normalized }
      const frontmatter = {}
      let currentList = null
      let currentMap = null
      for (let index = 1; index < close; index += 1) {
        const line = lines[index]
        if (line.trim() === '' || line.trim().startsWith('#')) continue
        const top = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
        if (top !== null) {
          const key = top[1]
          const value = top[2]
          currentList = null
          currentMap = null
          if (value.trim() === '') {
            let next = ''
            for (let probe = index + 1; probe < close; probe += 1) {
              if (lines[probe].trim() === '') continue
              next = lines[probe]
              break
            }
            if (/^\s{2}[A-Za-z][\w-]*:\s/.test(next)) {
              frontmatter[key] = {}
              currentMap = frontmatter[key]
            } else {
              frontmatter[key] = []
              currentList = frontmatter[key]
            }
            continue
          }
          if (value.trim().startsWith('[') && value.trim().endsWith(']')) {
            frontmatter[key] = splitInlineList(value.trim().slice(1, -1).trim())
            continue
          }
          frontmatter[key] = unquoteScalar(value)
          continue
        }
        const item = /^\s{2}-\s*(.*)$/.exec(line)
        if (item !== null && currentList !== null) {
          const pair = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(item[1])
          if (pair !== null) currentList.push({ [pair[1]]: unquoteScalar(pair[2]) })
          else currentList.push(unquoteScalar(item[1]))
          continue
        }
        const nested = /^\s{2,4}([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
        if (nested !== null && currentMap !== null) currentMap[nested[1]] = unquoteScalar(nested[2])
        // A LIST OF MAPS (acceptance `- text:` + `done:`, sessions `- sessionId:` + `role:`):
        // the later fields belong to the entry the `- ` line opened, not to the enclosing map.
        else if (nested !== null && currentList !== null && currentList.length > 0) {
          const last = currentList[currentList.length - 1]
          if (last !== null && typeof last === 'object' && !Array.isArray(last)) last[nested[1]] = unquoteScalar(nested[2])
        }
      }
      const body = lines.slice(close + 1).join('\n').replace(/^\n+/, '').replace(/\n+$/, '')
      return { frontmatter, body }
    }

    /* ---------- data loading ---------- */

    function validateIndex(index) {
      if (index === null || typeof index !== 'object' || Array.isArray(index)) return 'index.json is not an object'
      if (index.schemaVersion !== 1) return `unsupported index schemaVersion ${String(index.schemaVersion)}; this panel reads version 1`
      for (const key of ['reqs', 'tasks', 'tests', 'decisions']) {
        if (!Array.isArray(index[key])) return `index.json has no ${key} array`
      }
      if (index.reqs.some((row) => typeof row?.id !== 'string')) return 'index.json has a REQ row without an id'
      return null
    }

    /**
     * The counters projection the badge is willing to draw. A missing file is the OLD BUILD and
     * the caller falls back to one index read; a broken or older-schema file is "not measured",
     * never a zero.
     *
     * @returns {string|null} the first problem, or null when the projection is complete.
     */
    function validateCounters(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'counters.json is not an object'
      if (value.schemaVersion !== 1) return `unsupported counters schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
      if (value.tasks === null || typeof value.tasks !== 'object') return 'counters.json has no task counters'
      if (!Number.isInteger(value.tasks.unfinished) || !Number.isInteger(value.tasks.active)) return 'counters.json has no unfinished/active task count'
      if (value.requirements === null || typeof value.requirements !== 'object') return 'counters.json has no requirement counters'
      for (const key of ['unverified', 'proven', 'violated', 'deferred']) {
        if (!Number.isInteger(value.requirements[key])) return `counters.json has no ${key} requirement count`
      }
      if (!(value.debt === null || (typeof value.debt === 'object' && Number.isInteger(value.debt.count)))) return 'counters.json has no debt answer'
      if (!(value.drift === null || typeof value.drift === 'object')) return 'counters.json has no drift answer'
      if (!Number.isInteger(value.lastSeq)) return 'counters.json has no lastSeq'
      return null
    }

    /** The badge's numbers from the counters projection: one small file, no index read. */
    function badgeCountsOfCounters(value) {
      return {
        phase: 'ready',
        source: 'counters',
        unfinished: value.tasks.unfinished,
        active: value.tasks.active,
        debt: value.debt !== null && typeof value.debt === 'object' && Number.isInteger(value.debt.count) ? value.debt.count : null,
      }
    }

    /** The same numbers from a full index.json: the old build's ONE read, never a poll. */
    function badgeCountsOfIndex(index) {
      const next = taskCounts(index.tasks)
      return {
        phase: 'ready',
        source: 'index',
        unfinished: next.unfinished,
        active: next.active,
        debt: index.debt !== null && typeof index.debt === 'object' && Number.isInteger(index.debt.count) ? index.debt.count : null,
      }
    }

    /**
     * The coverage projection the panel is willing to draw. A missing, syntactically broken or
     * structurally incomplete document is UNAVAILABLE, never an empty matrix: the caller shows
     * that word instead of "no cases". The optional analysis records let the panel check that
     * every (initiative, requirementId) pair of the current records has its row.
     *
     * @returns {string|null} the first problem, or null when the projection is complete.
     */
    function validateCoverage(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'coverage.json is not an object'
      if (value.schemaVersion !== 1) return `unsupported coverage schemaVersion ${String(value.schemaVersion)}`
      if (value.complete !== true) return 'coverage.json is marked incomplete'
      if (value.inputs === null || typeof value.inputs !== 'object' || Array.isArray(value.inputs)) return 'coverage.json has no input digests'
      for (const key of ['analysis', 'cases', 'mirrors']) {
        if (typeof value.inputs[key] !== 'string' || value.inputs[key] === '') return `coverage.json input ${key} is empty`
      }
      for (const key of ['requirements', 'rows', 'unresolved']) {
        if (!Array.isArray(value[key])) return `coverage.json has no ${key} array`
      }
      const pairKey = (initiative, requirementId) => String(initiative) + '#' + String(requirementId)
      const declared = new Set()
      for (const row of value.requirements) {
        if (row === null || typeof row !== 'object' || typeof row.initiative !== 'string' || typeof row.requirementId !== 'string') return 'coverage.json has a requirement row without a pair'
        declared.add(pairKey(row.initiative, row.requirementId))
      }
      const covered = new Set()
      for (const row of value.rows) {
        if (row === null || typeof row !== 'object') return 'coverage.json has a row that is not an object'
        for (const field of ['initiative', 'requirementId', 'state']) {
          if (typeof row[field] !== 'string' || row[field] === '') return `coverage.json has a row without ${field}`
        }
        for (const field of ['case', 'run', 'runState', 'fingerprint', 'reason']) {
          if (typeof row[field] !== 'string') return `coverage.json has a row without ${field}`
        }
        covered.add(pairKey(row.initiative, row.requirementId))
      }
      for (const key of declared) if (!covered.has(key)) return `coverage.json is incomplete: no row for ${key}`
      for (const row of value.unresolved) {
        if (row === null || typeof row !== 'object' || typeof row.case !== 'string' || row.case === '' || typeof row.reason !== 'string' || row.reason === '') return 'coverage.json has an unresolved row without a case and a reason'
      }
      // Completeness is decided from the projection alone: every requirement the projection
      // declares must have its row. The panel does not reconstruct links or re-read the
      // analysis records here, so a concurrent analysis write cannot pin an old pair list and
      // turn a good matrix into a false "unavailable".
      return null
    }

    /**
     * The machine plan the panel is willing to draw. A missing, syntactically broken, older
     * schema or incomplete document is UNAVAILABLE, never an empty plan: the screen names the
     * reason and points at plan.md. The panel checks the shape the screen draws and the one rule
     * it must not silently accept - a requirement listed twice.
     *
     * @returns {string|null} the first problem, or null when the plan is complete.
     */
    function validatePlan(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'plan.json is not an object'
      if (value.schemaVersion !== 1) return `unsupported plan schemaVersion ${String(value.schemaVersion)}; this panel reads version 1`
      if (value.complete !== true) {
        const problems = Array.isArray(value.problems) ? value.problems.map(String).filter((problem) => problem !== '') : []
        return 'plan.json is marked incomplete' + (problems.length === 0 ? '' : ': ' + problems.join('; '))
      }
      if (value.counts === null || typeof value.counts !== 'object' || Array.isArray(value.counts)) return 'plan.json has no counters'
      if (!Array.isArray(value.initiatives)) return 'plan.json has no initiatives array'
      for (const key of ['openTasks', 'decisions', 'drafts', 'archived']) {
        if (!Array.isArray(value[key])) return `plan.json has no ${key} array`
      }
      for (const initiative of value.initiatives) {
        if (initiative === null || typeof initiative !== 'object' || typeof initiative.id !== 'string' || initiative.id === '') return 'plan.json has an initiative without an id'
        if (typeof initiative.title !== 'string') return `plan.json initiative ${initiative.id} has no title`
        if (!Array.isArray(initiative.groups)) return `plan.json initiative ${initiative.id} has no groups`
        const listed = new Set()
        for (const group of initiative.groups) {
          if (group === null || typeof group !== 'object' || typeof group.id !== 'string' || group.id === '') return `plan.json initiative ${initiative.id} has a group without an id`
          if (typeof group.label !== 'string' || group.label === '') return `plan.json initiative ${initiative.id} has a group without a label`
          if (!Array.isArray(group.requirements)) return `plan.json initiative ${initiative.id} group ${group.id} has no requirements`
          for (const requirement of group.requirements) {
            if (requirement === null || typeof requirement !== 'object' || typeof requirement.id !== 'string' || requirement.id === '') return `plan.json initiative ${initiative.id} has a requirement without an id`
            // ONE REQUIREMENT, ONE GROUP. A row listed twice is the duplicate the core's rule
            // removed; the panel refuses to draw such a file instead of showing it twice.
            if (listed.has(requirement.id)) return `plan.json initiative ${initiative.id} lists ${requirement.id} twice`
            listed.add(requirement.id)
            if (typeof requirement.title !== 'string' || typeof requirement.status !== 'string') return `plan.json requirement ${initiative.id}#${requirement.id} has no title or status`
            if (requirement.debt !== null && requirement.debt !== true && requirement.debt !== false) return `plan.json requirement ${initiative.id}#${requirement.id} has no debt answer`
          }
        }
        if (!Array.isArray(initiative.openTasks)) return `plan.json initiative ${initiative.id} has no openTasks array`
      }
      return null
    }

    async function loadAnalysis(remote, sessionId, signal) {
      if (remote?.workspaceFiles === undefined || typeof remote.workspaceFiles.list !== 'function') {
        return { records: [], error: 'The workspaceFiles listing API is unavailable.' }
      }
      let listing
      try {
        listing = await remote.workspaceFiles.list(sessionId, ANALYSIS_DIR, signal)
      } catch (error) {
        return { records: [], error: errorText(error) }
      }
      if (listing?.ok !== true) {
        if (isMissing(listing?.error)) return { records: [], error: null, note: 'no docs/analysis directory' }
        return { records: [], error: errorText(listing?.error) }
      }
      const entries = Array.isArray(listing.value?.entries) ? listing.value.entries : []
      const files = entries.filter((entry) => entry.type === 'file' && String(entry.name).endsWith('.json')).slice(0, 40)
      // ONE BATCH, NOT ONE FILE AT A TIME. Each record is a separate read of the workspace
      // files API; awaited in a loop, the requirements screen waited for the sum of the record
      // count's round trips. They are independent reads, so they run together and the screen
      // waits for one round trip; the order of the records is the listing order, as before.
      const reads = await Promise.all(files.map((file) => readJson(remote, sessionId, `${ANALYSIS_DIR}/${file.name}`, signal)))
      const records = reads
        .filter((read) => read.ok === true && read.value !== null && typeof read.value === 'object' && !Array.isArray(read.value))
        .map((read) => read.value)
      return { records, error: null, truncated: listing.value?.truncated === true, count: files.length }
    }

    /**
     * Keep the entity files already read when the workspace object is replaced (the cached
     * paint, the fresh read, a reload after a save). The drawer for an open entity would
     * otherwise lose its frontmatter and body, blanking the Edit form exactly when the owner is
     * looking at it. An entity is an immutable snapshot per read, so keeping the loaded one is
     * safe; re-opening the card re-reads it.
     */
    function withLoadedEntities(previous, next) {
      if (next?.phase !== 'ready' && next?.phase !== 'refreshing' && next?.phase !== 'loading') return next
      const merged = { ...next }
      // THE ANALYSIS RECORDS START WITH THE INDEX, so the index result must not drop the
      // records that finished first. They are the same records, from the same files.
      if (previous?.analysisLoaded === true && previous.analysisSession === next?.sessionId) {
        merged.analysis = Array.isArray(previous.analysis) ? previous.analysis : []
        merged.analysisLoaded = true
        merged.analysisError = previous.analysisError ?? null
        merged.analysisSession = previous.analysisSession
      }
      if (previous?.entities instanceof Map && previous.entities.size > 0) {
        merged.entities = new Map([...previous.entities, ...(next.entities ?? new Map())])
      }
      return merged
    }

    async function loadWorkspace(remote, sessionId, signal) {
      const indexRead = await readJson(remote, sessionId, INDEX_PATH, signal)
      if (indexRead.ok !== true) {
        if (indexRead.missing === true) return { phase: 'empty', reason: 'missing-index' }
        return { phase: 'error', code: indexRead.code ?? 'index_unreadable', message: indexRead.message ?? 'index.json could not be read' }
      }
      const invalid = validateIndex(indexRead.value)
      if (invalid !== null) return { phase: 'error', code: 'projections_invalid', message: invalid }
      const index = indexRead.value
      const { workspace, legacy } = workspaceFromIndex(index)
      // A LEGACY index (written before the rows carried titles) still has to read as text:
      // the rows without a title are filled from their entity files, and only those. A current
      // index never enters this branch, so the fast path keeps its single read.
      // AN ALL-LEGACY INDEX IS NOT PATCHED BY READING 400+ FILES: that is the old several-second
      // open the owner complained about, and the titles come back the moment the state core
      // regenerates the projection. It is named instead, so the wait is one read, not 449.
      const rowCount = index.reqs.length + index.tasks.length + index.tests.length + index.decisions.length
      if (legacy.length > 0 && legacy.length < rowCount) {
        await Promise.all(legacy.map(async ({ kind, id }) => {
          const path = `state/${KIND_DIR[kind]}/${id}.md`
          const read = await readText(remote, sessionId, path, signal)
          if (read.ok !== true) return
          const parsed = parseEntityText(read.text)
          workspace.entities.set(id, { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body })
        }))
      } else if (legacy.length > 0) {
        workspace.issues.push('index.json carries no titles (old projection); regenerate state/views to restore titles')
      }
      // THE ROW'S RUN COMES FROM THE BOARD (OV-4). state/views carries no child start, and a
      // session's own age is the wrong fact for a reused role: the taskboard writes startedAt
      // when the child LINKED to this task. One small read, taken on load and on Refresh only -
      // the window stays static, and a failed read leaves the row on its updated time.
      const runs = {}
      const boardRuns = await runTaskboard(remote, sessionId, { op: 'runs' })
      if (boardRuns.ok === true) {
        const rows = boardRuns.payload?.runs
        for (const [sessionId, run] of Object.entries(rows !== null && typeof rows === 'object' ? rows : {})) {
          if (run === null || typeof run !== 'object') continue
          if (run.state !== 'working' && run.state !== 'waiting') continue
          runs[sessionId] = run
        }
      }
      return { ...workspace, runs, sessionId }
    }

    /**
     * The panel state of one index: the list fields are drawn from the rows, and the entity
     * map is a lookup over those same rows. Building it from a CACHED index lets the next open
     * paint before the network answers (stale-while-revalidate).
     */
    function workspaceFromIndex(index) {
      const entities = new Map()
      const legacy = []
      const track = (kind, row) => {
        if (row === null || typeof row !== 'object' || typeof row.id !== 'string') return
        entities.set(row.id, {
          kind,
          id: row.id,
          path: `state/${KIND_DIR[kind]}/${row.id}.md`,
          frontmatter: { ...row, id: row.id, kind, title: typeof row.title === 'string' && row.title !== '' ? row.title : row.id },
          body: undefined,
        })
        if (typeof row.title !== 'string' || row.title === '') legacy.push({ kind, id: row.id })
      }
      for (const row of index.reqs) track('req', row)
      for (const row of index.tasks) track('task', row)
      for (const row of index.tests) track('test', row)
      for (const row of index.decisions) track('decision', row)
      return { workspace: { phase: 'ready', index, entities, analysis: [], analysisLoaded: false, issues: [], runs: {} }, legacy }
    }

    const INDEX_CACHE_PREFIX = 'dsh:project-state-panel:index:'
    function readCachedIndex(sessionId) {
      try {
        const text = sessionStorage.getItem(INDEX_CACHE_PREFIX + sessionId)
        if (typeof text !== 'string' || text === '') return null
        const index = JSON.parse(text)
        return validateIndex(index) === null ? index : null
      } catch {
        return null
      }
    }
    function writeCachedIndex(sessionId, index) {
      try {
        sessionStorage.setItem(INDEX_CACHE_PREFIX + sessionId, JSON.stringify(index))
      } catch {
        /* private mode or quota: the cache is an optimisation, never a requirement */
      }
    }

    /** Fetch one entity file for the drawer body; the index already drew its card. */
    async function loadEntity(remote, sessionId, id, kind, signal) {
      const path = `state/${KIND_DIR[kind]}/${id}.md`
      const read = await readText(remote, sessionId, path, signal)
      if (read.ok !== true) return { error: read.message ?? read.code ?? 'unreadable' }
      const parsed = parseEntityText(read.text)
      return { kind, id, path, frontmatter: parsed.frontmatter, body: parsed.body }
    }


    /* ---------- cross-links ---------- */

    function kindOfId(id) {
      const text = String(id ?? '')
      if (text.startsWith('REQ-')) return 'req'
      if (text.startsWith('TASK-')) return 'task'
      if (text.startsWith('TEST-')) return 'test'
      if (text.startsWith('DEC-')) return 'decision'
      return 'evidence'
    }

    function buildAnalysisLinks(analysis, entities) {
      const reqByAnalysisKey = new Map()
      for (const entity of entities.values()) {
        if (entity.kind !== 'req') continue
        const ref = entity.frontmatter?.analysisRef
        if (ref === null || typeof ref !== 'object') continue
        reqByAnalysisKey.set(`${String(ref.initiative ?? '')}#${String(ref.requirementId ?? '')}`, entity.id)
      }
      const componentReqs = new Map()
      for (const record of analysis?.records ?? []) {
        const recordId = String(record?.id ?? '')
        const trace = Array.isArray(record?.trace) ? record.trace : []
        for (const row of trace) {
          if (row === null || typeof row !== 'object') continue
          const componentId = String(row.componentId ?? '')
          if (componentId === '') continue
          const reqId = reqByAnalysisKey.get(`${recordId}#${String(row.requirementId ?? '')}`)
          if (reqId === undefined) continue
          if (!componentReqs.has(componentId)) componentReqs.set(componentId, new Set())
          componentReqs.get(componentId).add(reqId)
        }
      }
      return { componentReqs, reqByAnalysisKey }
    }

    function requirementsForNode(node, links) {
      if (node === null || node === undefined || links === null || links === undefined) return []
      const ids = new Set()
      const nodeId = String(node.id ?? '')
      const suffix = nodeId.includes('.') ? nodeId.slice(nodeId.lastIndexOf('.') + 1) : nodeId
      for (const componentId of [nodeId, suffix]) {
        const set = links.componentReqs.get(componentId)
        if (set !== undefined) for (const id of set) ids.add(id)
      }
      for (const [componentId, set] of links.componentReqs) {
        if (nodeId.endsWith(`.${componentId}`)) for (const id of set) ids.add(id)
      }
      return [...ids].sort()
    }



    /* ---------- the analysis record as the requirement model (DEC-PANEL-1) ---------- */

    /**
     * The requirement statuses the Analysis Record owns, and the words the owner reads. The
     * record's identifiers are English; the panel does not translate them into a second
     * vocabulary (the owner's decision on labels), it capitalises the one name.
     */
    const REQUIREMENT_STATUSES = ['unverified', 'proven', 'violated', 'deferred', 'withdrawn', 'superseded']
    const REQUIREMENT_STATUS_WORD = {
      unverified: 'Unverified', planned: 'Unverified', proven: 'Proven', violated: 'Violated',
      deferred: 'Deferred', withdrawn: 'Withdrawn', superseded: 'Superseded', rejected: 'Rejected',
    }
    const REQUIREMENT_TIER_WORD = { must: 'Must', normal: 'Normal', backlog: 'Backlog' }
    // THE OWNER READS RUSSIAN. The record keeps the English identifiers; only the words the
    // Requirements and Plan screens draw are translated here, so the other modes keep their own
    // vocabulary until their own task translates them.
    const REQUIREMENT_STATUS_RU = {
      unverified: 'unverified', planned: 'unverified', proven: 'proven', violated: 'violated',
      deferred: 'deferred', withdrawn: 'withdrawn', superseded: 'superseded', rejected: 'rejected',
    }
    const REQUIREMENT_TIER_RU = { must: 'must', normal: 'normal', backlog: 'backlog' }
    const REQUIREMENT_LEGEND = [
      { status: 'unverified', meaning: 'No accepted proof yet. In debt unless it is backlog.' },
      { status: 'proven', meaning: 'One accepted run covers every criterion. Not debt.' },
      { status: 'violated', meaning: 'A measured run failed a live criterion. In debt.' },
      { status: 'deferred', meaning: 'The owner parked it until a UTC date with a quote. In debt only after that date.' },
      { status: 'withdrawn', meaning: 'The owner withdrew it with a quote. Not debt.' },
      { status: 'superseded', meaning: 'Another requirement replaced it. Not debt.' },
    ]

    function requirementStatusOf(raw) {
      const status = String(raw?.status ?? 'unverified')
      return status === 'planned' ? 'unverified' : status
    }

    function requirementStatusWord(status) {
      const key = String(status ?? '')
      if (key === '') return 'Unknown'
      return REQUIREMENT_STATUS_WORD[key] ?? key
    }

    function requirementTierWord(tier) {
      const key = String(tier ?? '') === '' ? 'normal' : String(tier)
      return REQUIREMENT_TIER_WORD[key] ?? key
    }

    function requirementStatusRu(status) {
      const key = String(status ?? '')
      return REQUIREMENT_STATUS_RU[key] ?? (key === '' ? 'unknown' : key)
    }

    function requirementTierRu(tier) {
      const key = String(tier ?? '') === '' ? 'normal' : String(tier)
      return REQUIREMENT_TIER_RU[key] ?? key
    }

    /** Dates on the two owner screens: English month names, identifiers untouched. */
    function dateRu(value) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return 'date not recorded'
      try {
        return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(time))
      } catch {
        return new Date(time).toISOString().slice(0, 10)
      }
    }

    /** The same date with the time, for the last run and the recorded evidence. */
    function dateTimeRu(value) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return 'time not recorded'
      try {
        return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(time))
      } catch {
        return new Date(time).toISOString().slice(0, 16).replace('T', ' ')
      }
    }

    /** The criteria with stable ids: explicit entries win, otherwise acceptance by position. */
    function requirementCriteriaOf(raw) {
      const explicit = (Array.isArray(raw?.criteria) ? raw.criteria : [])
        .filter((entry) => entry !== null && typeof entry === 'object' && typeof entry.text === 'string')
        .map((entry, at) => ({ id: String(entry.id ?? 'AC-' + (at + 1)), text: String(entry.text) }))
      if (explicit.length > 0) return explicit
      const acceptance = (Array.isArray(raw?.acceptance) ? raw.acceptance : [])
        .map((entry) => String(entry))
        .filter((entry) => entry.trim() !== '')
      return acceptance.map((text, at) => ({ id: 'AC-' + (at + 1), text }))
    }

    /** The latest evidence object the record's trace holds for one requirement, if any. */
    function requirementEvidenceOf(record, requirementId) {
      const entries = []
      for (const row of Array.isArray(record?.trace) ? record.trace : []) {
        if (row === null || typeof row !== 'object' || String(row.requirementId ?? '') !== String(requirementId)) continue
        for (const task of Array.isArray(row.tasks) ? row.tasks : []) {
          for (const entry of Array.isArray(task?.evidence) ? task.evidence : []) {
            if (entry !== null && typeof entry === 'object' && !Array.isArray(entry)) entries.push(entry)
          }
        }
      }
      entries.sort((left, right) => String(right.finishedAt ?? '').localeCompare(String(left.finishedAt ?? '')))
      return entries.length === 0 ? null : entries[0]
    }

    /**
     * THE HUMAN LAYER THE RECORD CARRIES, as the four strings the row renders. A requirement's own
     * layer wins; the record's layer is the fallback. Absent or all-empty reads undefined, so a row
     * without a human delta does not draw an empty band.
     */
    function analysisHumanOf(value) {
      if (value === null || typeof value !== 'object') return undefined
      const human = {
        what: String(value.what ?? ''),
        why: String(value.why ?? ''),
        status: String(value.status ?? ''),
        fromYou: String(value.fromYou ?? ''),
      }
      return human.what === '' && human.why === '' && human.status === '' && human.fromYou === '' ? undefined : human
    }

    /** A row title from the requirement text: the first sentence, clipped, never invented. */
    function requirementTitleOf(raw) {
      const text = String(raw?.text ?? '').trim()
      if (text === '') return String(raw?.id ?? '')
      const first = text.split(/(?<=[.!?])\s/)[0] || text
      return first.length > 120 ? first.slice(0, 117) + '…' : first
    }

    /**
     * THE REQUIREMENTS SCREEN READS THE ANALYSIS RECORD. A row carries what the record owns -
     * status, tier, source, criteria with ids, the evidence object, a deferral or a replacement -
     * and the mirror REQ id only as a link for the other modes. The debt flag comes from the
     * projection's list (index.debt.items), never from a second count in the panel.
     */
    function analysisRequirementRows(data) {
      const records = Array.isArray(data?.analysis) ? data.analysis : []
      const mirrorByKey = new Map()
      for (const entity of data?.entities instanceof Map ? data.entities.values() : []) {
        if (entity?.kind !== 'req') continue
        const ref = entity.frontmatter?.analysisRef
        if (ref !== null && typeof ref === 'object') mirrorByKey.set(String(ref.initiative ?? '') + '#' + String(ref.requirementId ?? ''), entity.id)
      }
      const rows = []
      for (const record of records) {
        if (record === null || typeof record !== 'object') continue
        const initiative = String(record.id ?? '')
        for (const [order, raw] of (Array.isArray(record.requirements) ? record.requirements : []).entries()) {
          if (raw === null || typeof raw !== 'object') continue
          const id = String(raw.id ?? '')
          if (id === '') continue
          const status = requirementStatusOf(raw)
          const criteria = requirementCriteriaOf(raw)
          const evidence = requirementEvidenceOf(record, id)
          const covered = evidence !== null && Array.isArray(evidence.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : []
          // THE BASIS IS A DOCUMENT AND A SECTION, not only a name: the record carries
          // source.document {path, sha256, section}, and the card names where the requirement was
          // stated. A record written before that field says so instead of inventing a section.
          const sourceDocument = raw.source !== null && typeof raw.source === 'object' && raw.source.document !== null && typeof raw.source.document === 'object'
            ? { path: String(raw.source.document.path ?? ''), section: String(raw.source.document.section ?? '') }
            : null
          const source = raw.source !== null && typeof raw.source === 'object'
            ? { by: String(raw.source.by ?? 'agent'), quote: String(raw.source.quote ?? ''), ...(sourceDocument === null ? {} : { document: sourceDocument }) }
            : { by: 'agent', quote: '' }
          const deferred = status === 'deferred' || raw.expiresAt !== undefined || raw.reason !== undefined
          rows.push({
            key: initiative + '#' + id,
            id,
            initiative,
            order,
            record,
            raw,
            reqId: mirrorByKey.get(initiative + '#' + id) ?? null,
            status,
            draft: raw.draft === true,
            archivedAt: raw.archivedAt === undefined ? '' : String(raw.archivedAt),
            archiveReason: String(raw.archiveReason ?? ''),
            tier: String(raw.tier ?? '') === '' ? 'normal' : String(raw.tier),
            ownerQuote: String(raw.ownerQuote ?? ''),
            source,
            text: String(raw.text ?? ''),
            title: requirementTitleOf(raw),
            human: analysisHumanOf(raw.human ?? record.human),
            capability: String(raw.capability ?? ''),
            criteria,
            covered,
            criteriaHash: String(raw.criteriaHash ?? ''),
            evidence,
            deferral: deferred
              ? { reason: String(raw.reason ?? ''), expiresAt: String(raw.expiresAt ?? ''), ownerQuote: String(raw.ownerQuote ?? raw.source?.quote ?? '') }
              : null,
            replacedBy: status === 'superseded' ? String(raw.by ?? '') : '',
            debt: false,
          })
        }
      }
      const items = Array.isArray(data?.index?.debt?.items) ? data.index.debt.items : []
      const debtKeys = new Set(items.map((item) => String(item?.initiative ?? '') + '#' + String(item?.requirementId ?? '')))
      for (const row of rows) row.debt = debtKeys.has(row.key)
      return rows
    }


    /**
     * THE STATUS A REQUIREMENT ROW SHOWS IS THE ANALYSIS RECORD'S, NEVER THE REQ MIRROR'S.
     * `state/req/*.md` carries `proposed`/`done` — the register's own vocabulary (CT-REQUIREMENT);
     * displaying it as the requirement status put a second, stale word on the panel. A REQ with
     * no loaded record returns null and the caller shows no status rather than the mirror word.
     */
    function analysisStatusOf(data, row) {
      const ref = row?.analysisRef !== null && typeof row?.analysisRef === 'object' ? row.analysisRef : row
      const initiative = String(ref?.initiative ?? '')
      const requirementId = String(ref?.requirementId ?? '')
      if (initiative === '' || requirementId === '') return null
      for (const record of Array.isArray(data?.analysis) ? data.analysis : []) {
        if (String(record?.id ?? '') !== initiative) continue
        for (const raw of Array.isArray(record.requirements) ? record.requirements : []) {
          if (String(raw?.id ?? '') === requirementId) return requirementStatusOf(raw)
        }
      }
      return null
    }
    /** True when a deferred row's deadline has passed (the row is in debt by CT-DEBT). */
    function deferralOverdue(row, nowMs = Date.now()) {
      if (row?.deferral === null || row?.deferral === undefined) return false
      const expires = Date.parse(String(row.deferral.expiresAt ?? ''))
      return Number.isFinite(expires) ? expires <= nowMs : row.status === 'deferred'
    }

    /** The one sentence the owner reads under every row: what the requirement needs from THEM. */
    function requirementOwnerNeed(row, nowMs = Date.now()) {
      if (row === null || row === undefined) return 'The requirement cannot be read; there is nothing to say about it.'
      if (row.tier === 'backlog') return 'Nothing now: this is backlog and it does not count as debt.'
      switch (row.status) {
        case 'proven': return 'Nothing. The proof holds until the criteria or the build change.'
        case 'unverified': return 'Proof needed: close a task with an accepted case run that covers every criterion.'
        case 'violated': return 'A decision is needed: fix and re-check, or defer with a reason, a date and your quote.'
        case 'deferred':
          if (!deferralOverdue(row, nowMs)) return 'Until ' + dateRu(row.deferral?.expiresAt) + ' — nothing. After that date the requirement returns to debt on its own.'
          return 'The deferral expired: give proof, or defer again with a new date and your quote.'
        case 'withdrawn': return 'Nothing. The requirement was withdrawn; the quote explains why.'
        case 'superseded': return 'Nothing. The requirement was replaced by ' + (row.replacedBy === '' ? 'another requirement' : row.replacedBy) + '.'
        default: return 'The status is not recognized; the panel does not guess what it means.'
      }
    }

    /** The short proof state a row shows: a run, a failure, a deferral date, or none. */
    function requirementProofState(row) {
      const evidence = row?.evidence
      if (evidence !== null && evidence !== undefined) {
        const ok = Number(evidence.exitCode) === 0
        // AN ACCEPTED RUN IS NOT A STANDING PROOF: while the requirement is unverified the run is
        // history, and the row must not read "Accepted run" beside "unverified".
        // THE WORD FOLLOWS THE RUN, NOT THE STATUS: a proven requirement whose last run failed
        // must not read "Accepted run" (found by the plan-groups test, 2026-12-06).
        const label = ok
          ? (row?.status === 'proven' ? 'Accepted run' : 'Last run accepted')
          : 'Last run refused'
        return label + ' · ' + dateTimeRu(evidence.finishedAt)
      }
      if (row?.status === 'deferred') return row.deferral?.expiresAt ? 'Deferred until ' + dateRu(row.deferral.expiresAt) : 'Deferred without a date'
      if (row?.status === 'withdrawn') return 'Withdrawn'
      if (row?.status === 'superseded') return 'Superseded'
      return 'No evidence'
    }

    function dateLabel(value) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return 'no date recorded'
      return new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
    }

    function dateTimeLabel(value) {
      const time = Date.parse(String(value ?? ''))
      if (!Number.isFinite(time)) return 'no time recorded'
      return new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    }

    function shortValue(value) {
      const text = String(value ?? '')
      if (text === '') return 'not recorded'
      const bare = text.startsWith('sha256:') ? text.slice(7) : text
      return (text.startsWith('sha256:') ? 'sha256:' : '') + bare.slice(0, 12) + '…'
    }

    /**
     * One class per status, not four shared tones: `active` and `review` used to be the same
     * colour, and `open` had none, so a board could not be read by colour. Unknown statuses
     * fall back to a neutral chip instead of looking like a completed one.
     */
    const STATUS_TONE = {
      proposed: 'proposed', open: 'open', active: 'active', running: 'running', idle: 'muted', review: 'review',
      blocked: 'blocked', failing: 'failing', rejected: 'rejected', done: 'done',
      verified: 'verified', accepted: 'accepted', cancelled: 'cancelled', superseded: 'superseded',
      dropped: 'dropped', stale: 'stale', unverified: 'unverified',
      proven: 'proven', violated: 'violated', deferred: 'deferred', withdrawn: 'withdrawn',
      'needs-rebrief': 'attention',
    }
    function statusTone(status) {
      return STATUS_TONE[String(status ?? '')] ?? 'muted'
    }

    function titleOf(entity, fallback) {
      const title = entity?.frontmatter?.title
      return typeof title === 'string' && title.trim() !== '' ? title : fallback ?? String(entity?.id ?? '')
    }

    function shortHash(value) {
      if (typeof value !== 'string' || value === '') return 'no hash recorded'
      const bare = value.startsWith('sha256:') ? value.slice(7) : value
      return `${value.startsWith('sha256:') ? 'sha256:' : ''}${bare.slice(0, 12)}…`
    }

    /* ---------- small shared components ---------- */

    function TypeChip({ kind, id, title, onClick, static: isStatic }) {
      const label = KIND_LABEL[kind] ?? KIND_LABEL.evidence
      const style = { '--ps-type': TYPE_COLOR[kind] ?? TYPE_COLOR.evidence }
      const className = `ps-chip ${isStatic === true || typeof onClick !== 'function' ? 'static' : ''} ${kind === 'evidence' ? 'evidence' : ''}`
      const content = [
        h('span', { className: 'mark', key: 'mark', 'aria-hidden': 'true' }),
        h('code', { key: 'id' }, String(id ?? '')),
      ]
      if (isStatic === true || typeof onClick !== 'function') {
        return h('span', { className, style, title: title ?? `${label} ${id}` }, ...content)
      }
      return h('button', { type: 'button', className, style, onClick, title: title ?? `${label} ${id}`, 'aria-label': title ?? `Open ${label} ${id}` }, ...content)
    }

    function Status({ status }) {
      return h('span', { className: `ps-status ${statusTone(status)}` }, String(status ?? 'unknown'))
    }

    function Gap({ children, onClick, title, static: isStatic }) {
      if (isStatic === true || typeof onClick !== 'function') return h('span', { className: 'ps-gap static' }, children)
      return h('button', { type: 'button', className: 'ps-gap', onClick, title: title ?? children }, children)
    }

    function Alert({ code, children }) {
      return h('div', { className: 'ps-alert', role: 'alert' }, code === undefined ? null : h('code', null, `${code}: `), children)
    }

    // THE SAVE CLOSES THE CARD, SO THE MESSAGE OUTLIVES IT: the same notice state is drawn at the
    // mode header while no card is open. A card that is open draws its own copy, so the owner
    // never reads the same sentence twice. The tone and the live region are the panel's existing
    // ones (ps-notice, role=status), not a second notification channel.
    function RequirementNotice({ notice, cardOpen }) {
      if (notice === null || notice === undefined || cardOpen === true) return null
      const ok = notice.code === null || notice.code === undefined
      return h('div', {
        className: `ps-notice ${ok ? 'ok' : 'bad'}`,
        role: ok ? 'status' : 'alert',
        'aria-live': ok ? 'polite' : 'assertive',
      },
        ok ? null : h('code', null, `${notice.code}: `),
        notice.message ?? notice.text,
      )
    }

    function Empty({ title, children, onReload }) {
      return h('div', { className: 'ps-empty' },
        h('h2', null, title),
        children,
        typeof onReload === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onReload, style: { marginTop: 8 } }, 'Reload') : null,
      )
    }

    /* ---------- requirements mode ---------- */

    /** The tone class of one requirement status; unknown statuses get a neutral chip. */
    function requirementTone(status) {
      const key = String(status ?? '')
      if (key === 'proven') return 'proven'
      if (key === 'violated') return 'violated'
      if (key === 'deferred') return 'deferred'
      if (key === 'withdrawn') return 'withdrawn'
      if (key === 'superseded') return 'superseded'
      if (key === 'unverified') return 'unverified'
      return 'muted'
    }

    const REQUIREMENT_SORTS = [
      { id: 'old', label: 'oldest first' },
      { id: 'must', label: 'must first' },
      { id: 'status', label: 'by status' },
    ]
    const REQUIREMENT_STATUS_RANK = { violated: 0, unverified: 1, deferred: 2, proven: 3, withdrawn: 4, superseded: 5 }
    const TIER_RANK = { must: 0, normal: 1, backlog: 2 }

    /** Filter and order the analysis rows; a copy, never the input. */
    function filterRequirementRows(rows, filters = {}) {
      const needle = String(filters.q ?? '').trim().toLowerCase()
      const status = String(filters.status ?? 'all')
      const tier = String(filters.tier ?? 'all')
      const debtOnly = filters.debt === true
      const sort = String(filters.sort ?? 'old')
      const out = (Array.isArray(rows) ? rows : []).filter((row) => {
        if (status !== 'all' && row.status !== status) return false
        if (tier !== 'all' && row.tier !== tier) return false
        if (debtOnly && row.debt !== true) return false
        if (needle !== '' && !(row.id + ' ' + row.text + ' ' + row.capability).toLowerCase().includes(needle)) return false
        return true
      })
      out.sort((left, right) => {
        if (sort === 'must') return (TIER_RANK[left.tier] ?? 9) - (TIER_RANK[right.tier] ?? 9) || (REQUIREMENT_STATUS_RANK[left.status] ?? 9) - (REQUIREMENT_STATUS_RANK[right.status] ?? 9) || left.order - right.order
        if (sort === 'status') return (REQUIREMENT_STATUS_RANK[left.status] ?? 9) - (REQUIREMENT_STATUS_RANK[right.status] ?? 9) || left.order - right.order
        return left.order - right.order || String(left.id).localeCompare(String(right.id))
      })
      return out
    }

    /**
     * ONE REQUIREMENT ROW, FROM THE ANALYSIS RECORD (DEC-PANEL-1). The row is a button that opens
     * the requirement card; the status, weight, source, criteria coverage, proof state and the
     * owner's next action are on the line, so the list answers the four questions without a card.
     */
    /**
     * ONE REQUIREMENT CARD, the approved prototype row: title and id on the first line, the
     * status/weight/debt chips and the meta line (criteria, covered, source, proof or deferral)
     * on the second, and what the owner needs underneath. The same card is used by the Plan
     * groups; the working task is an optional meta item there.
     */
    function RequirementRow({ row, selected, onToggle, editor, task }) {
      const covered = new Set(row.covered)
      // A LINE DRAWN FROM state/views/plan.json carries its own proof word and a criterion COUNT;
      // the record's row carries the criteria themselves. One row, two sources, no second truth.
      const proof = row.proofLabel ?? requirementProofState(row)
      const criteriaCount = Array.isArray(row.criteria) ? row.criteria.length : Number(row.criteria ?? 0)
      const buttonRef = useRef(null)
      const wasOpen = useRef(selected)
      useEffect(() => {
        // Esc or Cancel unmounts the editor; focus returns to the row that opened it.
        if (wasOpen.current === true && selected !== true && buttonRef.current !== null && typeof buttonRef.current.focus === 'function') buttonRef.current.focus()
        wasOpen.current = selected
      }, [selected])
      const meta = [
        h(Status, { key: 'status', status: row.status }),
        h('span', { key: 'tier', className: 'ps-tier ' + row.tier }, requirementTierRu(row.tier)),
        row.debt ? h('span', { key: 'debt', className: 'ps-debtchip' }, 'In debt') : null,
        h('span', { key: 'criteria' }, 'Criteria: ' + criteriaCount + (row.evidence === null ? '' : ', covered ' + covered.size)),
        row.source === undefined ? null : h('span', { key: 'source' }, 'Source: ' + (row.source.by === 'owner' ? 'owner' : 'agent')),
        h('span', { key: 'proof' }, proof),
        task === null || task === undefined ? null : h('span', { key: 'task' }, 'In progress: ' + String(task.id) + ' (' + String(task.status) + ')'),
      ].filter(Boolean)
      return h('li', { className: 'ps-reqitem' + (selected ? ' open' : '') },
        h('button', {
          ref: buttonRef,
          type: 'button',
          className: 'ps-reqrow' + (selected ? ' sel' : ''),
          'aria-expanded': selected ? 'true' : 'false',
          'aria-controls': 'ps-reqeditor-' + row.key,
          onClick: () => onToggle(row.key),
          title: selected ? 'Collapse the requirement' : 'Expand the requirement and edit it here',
        },
        h('span', { className: 'ps-reqline1' },
          h('span', { className: 'ps-reqtitle' }, row.title),
          h('code', { className: 'ps-reqid' }, row.reqId === null ? row.id : row.reqId),
          h('span', { className: 'ps-reqchevron', 'aria-hidden': 'true' }, selected ? '▾' : '▸'),
        ),
        h('span', { className: 'ps-reqline2' }, meta.flatMap((item, index) => index === 0 ? [item] : [h('span', { key: 'sep' + index, className: 'ps-reqsep', 'aria-hidden': 'true' }, '·'), item])),
        ),
        selected ? h('div', { id: 'ps-reqeditor-' + row.key, className: 'ps-reqeditor-slot' }, editor) : null,
      )
    }

    /* THE REQUIREMENTS SCREEN, version A: the kicker, the filter row and the same bordered rows
       with the type chip, the analysis status, criteria and the task/test counters. */
    const REQUIREMENT_STATUS_FILTERS = [
      { id: 'all', label: 'All statuses' },
      { id: 'unverified', label: 'Unverified' },
      { id: 'violated', label: 'Violated' },
      { id: 'proven', label: 'Proven' },
      { id: 'deferred', label: 'Deferred' },
      { id: 'withdrawn', label: 'Withdrawn' },
      { id: 'superseded', label: 'Superseded' },
    ]
    const REQUIREMENT_TIER_FILTERS = [
      { id: 'all', label: 'Any weight' },
      { id: 'must', label: 'Must' },
      { id: 'normal', label: 'Normal' },
      { id: 'backlog', label: 'Backlog' },
    ]

    function RequirementsMode({ rows, data, analysisState, selectedReqId, expandedKey, coverage, busy, notice, onToggle, onClose, onSave, onIntake, onStartWork, onConfirmDraft, onOpenRequirement, onFilter, remote, sessionId, onCreateRequirement, onCreateInitiative, onRetire, onAcceptRun, onCloseByDecision }) {
      // MANUAL CONTROL (MC-1, MC-3): the two forms live above the list, in the page, and never
      // cover a row. One form at a time, so the panel stays readable.
      const [form, setForm] = useState(null)
      const [formBusy, setFormBusy] = useState(false)
      const [formNotice, setFormNotice] = useState(null)
      const initiatives = Array.isArray(data?.analysis) ? data.analysis.map((record) => String(record?.id ?? '')).filter((id) => id !== '') : []
      const submitForm = (draft) => {
        const call = form === 'initiative' ? onCreateInitiative : onCreateRequirement
        if (typeof call !== 'function') { setFormNotice('this build has no writer for that form'); return }
        setFormBusy(true)
        setFormNotice(null)
        Promise.resolve(call(draft)).then((result) => {
          setFormBusy(false)
          if (result?.ok === true) { setForm(null); setFormNotice(null) }
          else setFormNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the change was refused'))
        }, (error) => { setFormBusy(false); setFormNotice(errorText(error)) })
      }
      const [query, setQuery] = useState('')
      const [status, setStatus] = useState('all')
      const [tier, setTier] = useState('all')
      const [debtOnly, setDebtOnly] = useState(false)
      const [sort, setSort] = useState('old')
      const [intakeOpen, setIntakeOpen] = useState(false)
      const [intakeInitiative, setIntakeInitiative] = useState('')
      const [intakeText, setIntakeText] = useState('')
      const [intakeQuote, setIntakeQuote] = useState('')
      const [intakeBusy, setIntakeBusy] = useState(false)
      const [intakeNotice, setIntakeNotice] = useState(null)
      const records = Array.isArray(data?.analysis) ? data.analysis : []
      const intakeRecord = records.find((record) => String(record.id) === intakeInitiative) ?? records[0] ?? null
      const submitIntake = async (event) => {
        event.preventDefault()
        if (typeof onIntake !== 'function' || intakeRecord === null || intakeBusy) return
        setIntakeBusy(true)
        setIntakeNotice(null)
        const result = await onIntake(intakeDraftRequest({ initiative: String(intakeRecord.id), text: intakeText, quote: intakeQuote }))
        setIntakeBusy(false)
        if (result.ok === true) {
          setIntakeText('')
          setIntakeQuote('')
          setIntakeOpen(false)
          setIntakeNotice({ tone: 'ok', text: 'Draft created in ' + String(intakeRecord.id) + '. It stays a draft until the analysis service sees a checkable basis.' })
        } else {
          setIntakeNotice({ tone: 'bad', code: result.code, text: result.message })
        }
      }
      const filtered = filterRequirementRows(rows, { q: query, status, tier, debt: debtOnly, sort })
      const total = rows.length
      const hidden = total - filtered.length
      const summary = total === 0
        ? 'The analysis records name no requirement.'
        : (filtered.length === 0
           ? 'No requirement matches the filter. Clear it to see all ' + total + '.'
           : 'Showing ' + filtered.length + ' of ' + total + (hidden > 0 ? ', hidden ' + hidden : '') + '.')
      const reset = () => { setQuery(''); setStatus('all'); setTier('all'); setDebtOnly(false); setSort('old') }
      if (total === 0) {
        return h('div', null,
          h('p', { className: 'ps-kicker' }, 'Requirements'),
          analysisState !== null && analysisState !== undefined ? h(Alert, { code: analysisState.code }, analysisState.message) : null,
          h(Empty, { title: 'The analysis records have no requirements' }, h('p', null, 'The panel reads docs/analysis/*.json. Without a record there is nothing to show; the REQ register is only a mirror of that record, never a second source.'),
            analysisState !== null && analysisState !== undefined ? null : h('p', { className: 'ps-meta' }, 'Expected docs/analysis/<initiative>.json, written by the analysis service.')),
        )
      }
      return h('div', null,
        h('div', { className: 'ps-topline' },
          h('p', { className: 'ps-kicker' }, 'Requirements'),
          h('div', { className: 'ps-rowbtns' },
            // ONE ADD ACTION, ONE PLACE: the primary button opens the form; the owner's own words
            // are a way into the same form, not a second button under the counter.
            h('button', { type: 'button', className: 'ps-btn primary small', 'aria-expanded': form === 'requirement', disabled: typeof onCreateRequirement !== 'function', onClick: () => { setFormNotice(null); setIntakeOpen(false); setForm(form === 'requirement' ? null : 'requirement') } }, 'New requirement'),
            h('button', { type: 'button', className: 'ps-btn small', 'aria-expanded': form === 'initiative', disabled: typeof onCreateInitiative !== 'function', onClick: () => { setFormNotice(null); setIntakeOpen(false); setForm(form === 'initiative' ? null : 'initiative') } }, 'New initiative'),
          ),
        ),
        analysisState !== null && analysisState !== undefined ? h(Alert, { code: analysisState.code }, analysisState.message) : null,
        form === null ? null : h(RequirementForm, { mode: form, initiatives, busy: formBusy, notice: formNotice, onCancel: () => { setForm(null); setFormNotice(null) }, onSubmit: submitForm }),
        h('div', { className: 'ps-toolbar' },
          h('label', { className: 'ps-field ps-search' }, h('span', null, 'Search'),
            h('input', { type: 'search', value: query, placeholder: 'id, text, capability', onChange: (event) => setQuery(event.target.value) })),
        ),
        h('div', { className: 'ps-filterline' },
          h('p', { className: 'ps-summary', role: 'status', 'aria-live': 'polite' }, summary),
          h('div', { className: 'ps-rowbtns' },
          h('label', { className: 'ps-field' }, h('span', null, 'Status'),
            h('select', { value: status, onChange: (event) => setStatus(event.target.value) },
              REQUIREMENT_STATUS_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
          h('label', { className: 'ps-field' }, h('span', null, 'Weight'),
            h('select', { value: tier, onChange: (event) => setTier(event.target.value) },
              REQUIREMENT_TIER_FILTERS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
          h('label', { className: 'ps-field ps-check' }, h('input', { type: 'checkbox', checked: debtOnly, onChange: (event) => setDebtOnly(event.target.checked) }), h('span', null, 'Only debt')),
          h('label', { className: 'ps-field' }, h('span', null, 'Order'),
            h('select', { value: sort, onChange: (event) => setSort(event.target.value) },
              REQUIREMENT_SORTS.map((entry) => h('option', { key: entry.id, value: entry.id }, entry.label)))),
          h('button', { type: 'button', className: 'ps-btn small', onClick: reset }, 'Reset'),
          ),
        ),
        h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
        intakeNotice === null ? null : h(Alert, { code: intakeNotice.code ?? undefined }, intakeNotice.text),
        intakeOpen ? h('form', { className: 'ps-intake', onSubmit: submitIntake },
          h('label', { className: 'ps-field' }, h('span', null, 'Initiative'),
            h('select', { value: intakeRecord === null ? '' : String(intakeRecord.id), onChange: (event) => setIntakeInitiative(event.target.value), disabled: records.length === 0 },
              records.map((record) => h('option', { key: String(record.id), value: String(record.id) }, String(record.id) + ' — ' + String(record.title ?? ''))))),
          h('label', { className: 'ps-field' }, h('span', null, 'Requirement text'), h('textarea', { rows: 3, value: intakeText, onChange: (event) => setIntakeText(event.target.value), placeholder: 'what must be true' })),
          h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: intakeQuote, onChange: (event) => setIntakeQuote(event.target.value), placeholder: 'your words, verbatim' })),
          h('p', { className: 'ps-meta' }, 'The draft keeps your quote. The analysis service checks it on confirmation: a proposal without separate approval stays a draft.'),
          h('div', { className: 'ps-rowbtns' },
            h('button', { type: 'submit', className: 'ps-btn primary', disabled: intakeBusy || intakeRecord === null || intakeText.trim() === '' || intakeQuote.trim() === '' }, intakeBusy ? 'Creating…' : 'Create draft'),
            h('button', { type: 'button', className: 'ps-btn', onClick: () => setIntakeOpen(false) }, 'Cancel')),
        ) : null,
        h('details', { className: 'ps-legend' },
          h('summary', null, 'What the statuses and debt mean'),
          h('ul', null, REQUIREMENT_LEGEND.map((entry) => h('li', { key: entry.status }, h('b', null, requirementStatusRu(entry.status)), ': ' + entry.meaning))),
          h('p', { className: 'ps-meta' }, 'Debt is not a status: it is unverified and violated, plus a deferral whose date has passed, unless the weight is backlog.'),
        ),
        filtered.length === 0
          ? h(Empty, { title: 'No requirement matches' }, h('p', null, 'Clear the filter to see all ' + total + '.'))
          : h('ul', { className: 'ps-reqlist' }, filtered.map((row) => h(RequirementRow, {
              key: row.key,
              row,
              data,
              selected: expandedKey === row.key,
              onToggle,
              editor: expandedKey === row.key
                ? h(RequirementCard, {
                    row,
                    coverage,
                    busy,
                    notice,
                    remote,
                    sessionId,
                    onRetire,
                    onAcceptRun,
                    onCloseByDecision,
                    onClose: () => onClose(row.key),
                    onSave,
                    onIntake,
                    onStartWork,
                    onConfirmDraft,
                    onOpenRequirement,
                    onFilter,
                  })
                : null,
            }))),
        selectedReqId === null ? null : h('p', { className: 'ps-meta' }, h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(null) }, 'Clear the requirement filter')),
      )
    }

    /**
     * WHAT THE CARD SAYS ABOUT THE PROOF NOW. The projection carries one row per case, so one
     * requirement can have several rows (a verified case and a stale one); the card shows every
     * row instead of inventing an aggregate the matrix does not have. A missing, incomplete or
     * unread projection is NOT MEASURED: an empty evidence block would read as "no proof", which
     * the panel cannot know.
     */
    function requirementCoverageOf(coverage, row) {
      if (coverage === null || typeof coverage !== 'object') {
        return { measured: false, message: 'Not measured — the coverage projection is not read yet.' }
      }
      if (coverage.phase === 'unavailable') {
        return { measured: false, message: 'Not measured — the coverage projection is unavailable: ' + String(coverage.message ?? coverage.code ?? 'reason not recorded') }
      }
      if (coverage.phase !== 'ready' && coverage.phase !== 'refreshing') {
        return { measured: false, message: 'Reading the coverage projection…' }
      }
      const value = coverage.value
      if (value === null || typeof value !== 'object' || value.complete !== true || !Array.isArray(value.rows)) {
        return { measured: false, message: 'Not measured — the coverage projection is incomplete.' }
      }
      const rows = value.rows.filter((entry) => entry !== null && typeof entry === 'object'
        && String(entry.initiative) === String(row?.initiative)
        && String(entry.requirementId) === String(row?.id))
      if (rows.length === 0) {
        return { measured: false, message: 'Not measured — the coverage projection has no row for ' + String(row?.initiative) + '#' + String(row?.id) + '.' }
      }
      return { measured: true, rows }
    }

    /** The record's evidence entry for one run id, when the trace still carries that run. */
    function evidenceEntryOfRun(record, requirementId, runId) {
      if (runId === '') return null
      for (const row of Array.isArray(record?.trace) ? record.trace : []) {
        if (row === null || typeof row !== 'object' || String(row.requirementId ?? '') !== String(requirementId)) continue
        for (const task of Array.isArray(row.tasks) ? row.tasks : []) {
          for (const entry of Array.isArray(task?.evidence) ? task.evidence : []) {
            if (entry !== null && typeof entry === 'object' && !Array.isArray(entry) && String(entry.runId ?? '') === runId) return entry
          }
        }
      }
      return null
    }

    /*
     * THE PROJECTION'S WORDS ARE CODES; THE OWNER READS RUSSIAN. `uncovered`, `not run` and
     * `no active case` come from state/views/coverage.json and stay the identifiers they are; the
     * card shows the meaning and keeps the code in the title, so a report can still quote it.
     */
    const COVERAGE_STATE_RU = { uncovered: 'not covered', verified: 'proven', stale: 'stale', failing: 'failing', flaky: 'flaky', superseded: 'superseded', retired: 'removed', unknown: 'unknown' }
    const COVERAGE_RUN_STATE_RU = { 'not run': 'not run', passed: 'passing', failed: 'failing', stale: 'stale' }
    const COVERAGE_REASON_RU = { 'no active case': 'no live case', 'criterion link': 'criterion link' }

    /** The row's own reason, or the project's meaning of stale when the projection gives none. */
    function coverageReasonOf(entry) {
      const reason = String(entry?.reason ?? '').trim()
      if (reason !== '') return COVERAGE_REASON_RU[reason] ?? reason
      if (String(entry?.state ?? '') === 'stale') return 'the checked files changed since the last run'
      return ''
    }

    /*
     * THE CASE'S OWN LIMIT, READ FROM THE CASE FILE. A case records what it does NOT cover
     * (failsWhen), how it is triggered and what it is compared against (oracle). The panel used to
     * retell none of it, so "proven" read as "proven for everything". One read per WORKSPACE and
     * case id per panel session: the same case id can exist in two workspaces with different bytes,
     * so a cache keyed by id alone would answer one workspace with another's file.
     */
    const CASE_RECORD_CACHE = new Map()
    const caseCacheKey = (sessionId, caseId) => String(sessionId ?? '') + '#' + String(caseId ?? '')
    function CaseLimit({ remote, sessionId, caseId }) {
      const key = caseCacheKey(sessionId, caseId)
      const cached = CASE_RECORD_CACHE.get(key)
      const [state, setState] = useState(() => (cached === undefined ? { phase: 'loading' } : { phase: 'ready', record: cached }))
      // MC-2: the same block edits and deletes the case through the library's own ops.
      const [editing, setEditing] = useState(false)
      const [caseBusy, setCaseBusy] = useState(false)
      const [caseNotice, setCaseNotice] = useState(null)
      const [revision, setRevision] = useState(0)
      const [deprecating, setDeprecating] = useState(false)
      const [deprecated, setDeprecated] = useState(false)
      const [deprecateReason, setDeprecateReason] = useState('')
      const [caseRevision, setCaseRevision] = useState(null)
      const runDeprecate = () => {
        setCaseBusy(true)
        setCaseNotice(null)
        Promise.resolve(runCaseCommand(remote, sessionId, { op: 'deprecate', id: caseId, expectedRevision: Number(state.record?.revision ?? state.record?.rev ?? 0), reason: deprecateReason.trim() })).then((result) => {
          setCaseBusy(false)
          if (result?.ok === true) {
            // THE REVISION THE SERVICE ANSWERED WITH, not the one we sent: deprecate bumps it, and
            // a remove carrying the old revision is refused as stale by the library.
            const next = Number(result?.payload?.revision ?? result?.payload?.case?.revision ?? result?.payload?.record?.revision)
            if (Number.isSafeInteger(next)) setCaseRevision(next)
            setDeprecated(true)
            setDeprecating(false)
            setCaseNotice('Deprecated with a reason. Remove it now?')
            setRevision((value) => value + 1)
          }
          else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not deprecated'))
        }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
      }
      const confirmRemove = () => {
        setCaseBusy(true)
        setCaseNotice(null)
        Promise.resolve(runCaseCommand(remote, sessionId, { op: 'remove', id: caseId, expectedRevision: Number(caseRevision ?? state.record?.revision ?? state.record?.rev ?? 0) })).then((result) => {
          setCaseBusy(false)
          if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setDeprecated(false); setCaseNotice('Removed. The case is no longer read.'); setRevision((value) => value + 1) }
          else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not removed'))
        }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
      }
      useEffect(() => {
        if (CASE_RECORD_CACHE.has(key)) {
          setState({ phase: 'ready', record: CASE_RECORD_CACHE.get(key) })
          return undefined
        }
        if (remote === null || remote === undefined || typeof remote.workspaceFiles?.read !== 'function') {
          setState({ phase: 'error', message: 'this build cannot read the case file' })
          return undefined
        }
        let cancelled = false
        readJson(remote, sessionId, 'docs/cases/' + caseId + '.json').then(
          (result) => {
            if (cancelled) return
            if (result.ok !== true) {
              setState({ phase: 'error', message: result.missing === true ? 'the case file is missing' : (result.message ?? result.code ?? 'the case could not be read') })
              return
            }
            CASE_RECORD_CACHE.set(key, result.value)
            setState({ phase: 'ready', record: result.value })
          },
          (error) => { if (!cancelled) setState({ phase: 'error', message: errorText(error) }) },
        )
        return () => { cancelled = true }
      }, [remote, sessionId, caseId, key, revision])
      // NO LINE WHILE THE CASE FILE IS IN FLIGHT. A "Reading the case…" line under the panel
      // moved the card and read as the list jumping; the panel draws nothing for a read in
      // progress, so this block draws nothing either. The heading comes back with the data, so
      // the block never shows an empty title.
      if (state.phase === 'loading') return null
      if (state.phase !== 'ready') return h('p', { className: 'ps-meta', role: 'status' }, 'The case record could not be read: ' + state.message)
      const record = state.record ?? {}
      const trigger = String(record.trigger ?? '').trim()
      const failsWhen = String(record.failsWhen ?? '').trim()
      const oracle = String(record.oracle ?? '').trim()
      if (trigger === '' && failsWhen === '' && oracle === '') return h('p', { className: 'ps-meta' }, 'The case records no limit, no trigger and no oracle.')
      const submitCase = (draft) => {
        setCaseBusy(true)
        setCaseNotice(null)
        const expectedRevision = Number(state.record?.revision ?? state.record?.rev ?? caseRevision)
        Promise.resolve(saveCase(remote, sessionId, { ...draft, id: caseId, expectedRevision, requirement: String(record.requirement ?? '') })).then((result) => {
          setCaseBusy(false)
          if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setEditing(false); setCaseNotice('Saved. The case is re-read.'); setRevision((value) => value + 1) }
          else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not saved'))
        }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
      }
      const deleteCase = () => {
        setCaseBusy(true)
        setCaseNotice(null)
        Promise.resolve(removeCase(remote, sessionId, caseId)).then((result) => {
          setCaseBusy(false)
          if (result?.ok === true) { CASE_RECORD_CACHE.delete(key); setEditing(false); setCaseNotice('Deleted. The case is no longer read.'); setRevision((value) => value + 1) }
          else setCaseNotice((result?.code ?? 'refused') + ': ' + (result?.message ?? 'the case was not deleted'))
        }, (error) => { setCaseBusy(false); setCaseNotice(errorText(error)) })
      }
      if (editing === true) {
        return h('div', null,
          h('h4', null, 'What the case does not cover'),
          h(CaseForm, { caseId, record, busy: caseBusy, notice: caseNotice, onCancel: () => setEditing(false), onSubmit: submitCase, onDelete: () => { setEditing(false); setDeprecating(true) } }),
        )
      }
      return h('div', null,
        // The heading arrives with the data, so an in-flight read leaves no titled empty block.
        h('h4', null, 'What the case does not cover'),
        h('div', { className: 'ps-rowbtns' },
          h('button', { type: 'button', className: 'ps-btn small', onClick: () => setEditing(true) }, 'Edit case'),
          // A CASE GOES IN TWO STEPS: the library refuses to remove a live case, so the first
          // step deprecates it with a reason and the removal only appears after that.
          deprecated !== true
            ? h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy, onClick: () => setDeprecating(true) }, 'Delete case')
            : h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy, onClick: () => confirmRemove() }, caseBusy ? 'Removing…' : 'Remove case'),
        ),
        deprecating === true
          ? h('div', { className: 'ps-confirm', role: 'group', 'aria-label': 'Confirm case deletion' },
              h('p', { className: 'ps-meta' }, 'Step 1: the case is marked deprecated with a reason. Removal is step 2.'),
              h('input', { type: 'text', value: deprecateReason, placeholder: 'reason', 'aria-label': 'Why the case is deleted', onChange: (event) => setDeprecateReason(event.target.value) }),
              h('button', { type: 'button', className: 'ps-btn small', disabled: caseBusy || deprecateReason.trim() === '', onClick: () => runDeprecate() }, caseBusy ? 'Marking…' : 'Mark deprecated'),
              h('button', { type: 'button', className: 'ps-btn small', onClick: () => setDeprecating(false) }, 'Cancel'),
            )
          : null,
        caseNotice === null ? null : h('p', { className: 'ps-meta', role: 'status' }, caseNotice),
        h('dl', { className: 'ps-defs' },
        h('dt', null, 'Case'), h('dd', null, h('code', null, caseId)),
        trigger === '' ? null : h('dt', null, 'Trigger'),
        trigger === '' ? null : h('dd', null, trigger),
        failsWhen === '' ? null : h('dt', null, 'Not covered'),
        failsWhen === '' ? null : h('dd', null, failsWhen),
        oracle === '' ? null : h('dt', null, 'Oracle'),
        oracle === '' ? null : h('dd', null, oracle),
        ),
      )
    }

    /** The coverage projection's evidence for one requirement: state, why, last run, run state, fingerprint. */
    function RequirementEvidence({ coverage, row }) {
      const result = requirementCoverageOf(coverage, row)
      if (result.measured !== true) return h('p', { className: 'ps-meta', role: 'status' }, result.message)
      return h('ul', { className: 'ps-evidence-list' }, result.rows.map((entry, at) => {
        const state = String(entry.state ?? 'unknown')
        const rawReason = String(entry.reason ?? '').trim()
        const reason = coverageReasonOf(entry)
        const run = String(entry.run ?? '')
        const fingerprint = String(entry.fingerprint ?? '')
        const caseId = String(entry.case ?? '')
        // THE MATERIAL BESIDE THE VERDICT (PV-AC-5): the accepted run's output file can be gone
        // while the run itself stays accepted. The card names the missing file; the verdict is
        // read from `state`/`runState` and is not rewritten by availability.
        const materialMissing = Array.isArray(entry.materialMissing) ? entry.materialMissing.map((path) => String(path)).filter((path) => path !== '') : []
        // The projection carries the run id and its state, not its finish time or exit code; the
        // record's trace carries those for the same run id, so the card can name them without
        // reading a case file or building a second coverage rule.
        const runEvidence = evidenceEntryOfRun(row?.record, row?.id, run)
        // THE BUILD OF THIS ROW'S RUN, not of some other run of the same requirement: the row
        // names a run id, and the build belongs to that id. The record's newest entry is a
        // different fact and is not substituted for it.
        const evidenceBuild = runEvidence?.build === undefined || runEvidence?.build === null
          ? null
          : { ...runEvidence.build, runId: run }
        const exit = runEvidence?.exitCode === undefined || runEvidence?.exitCode === null
          ? 'not recorded'
          : String(runEvidence.exitCode) + (Number(runEvidence.exitCode) === 0 ? ' — accepted run' : ' — measured refusal')
        const defs = []
        if (reason !== '') defs.push(h('dt', { key: 'why' }, 'Reason'), h('dd', { key: 'why-value', title: rawReason }, reason))
        defs.push(
          h('dt', { key: 'run' }, 'Last run'),
          h('dd', { key: 'run-value' }, run === '' ? 'not recorded' : h('code', null, run)),
          h('dt', { key: 'run-state' }, 'Run state'),
          h('dd', { key: 'run-state-value', title: String(entry.runState ?? '') }, COVERAGE_RUN_STATE_RU[String(entry.runState ?? '')] ?? String(entry.runState ?? 'not recorded')),
          runEvidence === null ? null : h('dt', { key: 'finished' }, 'Completed'),
          runEvidence === null ? null : h('dd', { key: 'finished-value' }, dateTimeRu(runEvidence.finishedAt)),
          runEvidence === null ? null : h('dt', { key: 'exit' }, 'Exit code'),
          runEvidence === null ? null : h('dd', { key: 'exit-value' }, exit),
          // THE BUILD OF THE RECORDED RUN SITS WITH THE VERDICT, not inside the folded block: the
          // owner reads "which build", and the fingerprint is a different fact — a hash of the
          // checked files, never a build name. Neither is derived from the other.
          h('dt', { key: 'build' }, 'Build'),
          h('dd', { key: 'build-value', title: evidenceBuild === null ? 'The last run recorded no build' : 'The recorded run of ' + String(evidenceBuild.runId ?? 'not recorded') }, evidenceBuild === null
            ? 'not recorded'
            : String(evidenceBuild.kind ?? 'unknown') + ', ' + (evidenceBuild.hash === undefined || evidenceBuild.hash === null ? 'not recorded' : shortValue(String(evidenceBuild.hash)))),
          h('dt', { key: 'fingerprint' }, 'Fingerprint'),
          h('dd', { key: 'fingerprint-value' }, fingerprint === '' || fingerprint === 'unknown' ? 'unknown — the projection recorded no build fingerprint' : shortHash(fingerprint)),
        )
        return h('li', { key: String(entry.case ?? '') + '|' + at },
          h('p', { className: 'ps-evidence-state' }, h('b', { title: state }, COVERAGE_STATE_RU[state] ?? state), caseId === '' ? null : h('span', { className: 'ps-meta' }, ' · case ' + caseId)),
          String(entry.material ?? '') === 'missing'
            ? h('p', { className: 'ps-meta ps-material-missing', role: 'status' }, 'material unavailable' + (materialMissing.length === 0 ? '' : ' — ' + materialMissing.join(', ')))
            : null,
          h('dl', { className: 'ps-defs' }, defs),
        )
      }))
    }

    /* THE OWNER'S FORMS (MC-1..MC-3), drawn IN THE PAGE: a section above the list, never a
       dialog. Nothing here covers the rows; the list keeps its height and place. */
    function RequirementForm({ mode, initiatives, busy, notice, onCancel, onSubmit, onIntake }) {
      const [draft, setDraft] = useState({ initiative: (initiatives ?? [])[0] ?? '', id: '', text: '', criteria: '', document: '', section: '', quote: '', title: '' })
      const set = (key) => (event) => setDraft({ ...draft, [key]: event.target.value })
      const text = String(draft.text ?? '').trim()
      return h('section', { className: 'ps-sec ps-form', 'aria-label': mode === 'initiative' ? 'New initiative' : 'New requirement' },
        h('h3', null, mode === 'initiative' ? 'New initiative' : 'New requirement'),
        mode === 'initiative'
          ? h('label', { className: 'ps-field' }, h('span', null, 'Initiative'), h('input', { type: 'text', value: draft.initiative, placeholder: 'lowercase-name', onChange: set('initiative') }))
          : h('label', { className: 'ps-field' }, h('span', null, 'Initiative'), h('select', { value: draft.initiative, onChange: set('initiative') }, (initiatives ?? []).map((id) => h('option', { key: id, value: id }, id)))),
        h('label', { className: 'ps-field' }, h('span', null, 'Id'), h('input', { type: 'text', value: draft.id, placeholder: 'R-3', onChange: set('id') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Text'), h('textarea', { rows: 3, value: draft.text, onChange: set('text') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Criteria, one per line'), h('textarea', { rows: 3, value: draft.criteria, onChange: set('criteria') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Basis document'), h('input', { type: 'text', value: draft.document, placeholder: 'docs/OWNER-BRIEF.md', onChange: set('document') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Section'), h('input', { type: 'text', value: draft.section, placeholder: 'the section it came from', onChange: set('section') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Quote'), h('input', { type: 'text', value: draft.quote, placeholder: 'the words it came from', onChange: set('quote') })),
        h('div', { className: 'ps-rowbtns' },
          h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || text === '', onClick: () => onSubmit(draft) }, busy ? 'Creating…' : 'Create'),
          h('button', { type: 'button', className: 'ps-btn', onClick: onCancel }, 'Cancel'),
          // THE OWNER'S OWN WORDS: a way into the same one add action, not a second button on the page.
          mode === 'initiative' || typeof onIntake !== 'function' ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: onIntake }, 'From your words'),
        ),
        notice === null || notice === undefined ? null : h('p', { className: 'ps-meta', role: 'status' }, notice),
      )
    }

    /* A CASE IS MANAGED WHERE IT IS SHOWN: the card that draws the limit also edits and
       removes it, through the case library's own update/remove ops. */
    function CaseForm({ caseId, record, busy, notice, onCancel, onSubmit, onDelete }) {
      const [draft, setDraft] = useState({
        title: String(record?.title ?? caseId ?? ''),
        steps: Array.isArray(record?.steps) ? record.steps.join('\n') : '',
        expected: String(record?.expected ?? ''),
        command: String(record?.runCommand ?? record?.testPath ?? ''),
        quote: '',
      })
      const [confirm, setConfirm] = useState(false)
      const set = (key) => (event) => setDraft({ ...draft, [key]: event.target.value })
      return h('section', { className: 'ps-sec ps-form', 'aria-label': 'Case ' + caseId },
        h('h4', null, 'Case ' + caseId),
        h('label', { className: 'ps-field' }, h('span', null, 'Title'), h('input', { type: 'text', value: draft.title, onChange: set('title') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Steps, one per line'), h('textarea', { rows: 3, value: draft.steps, onChange: set('steps') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Expected outcome'), h('textarea', { rows: 2, value: draft.expected, onChange: set('expected') })),
        h('label', { className: 'ps-field' }, h('span', null, 'Command'), h('input', { type: 'text', value: draft.command, placeholder: 'node check.mjs', onChange: set('command') })),
        h('div', { className: 'ps-rowbtns' },
          h('button', { type: 'button', className: 'ps-btn primary', disabled: busy || String(draft.title).trim() === '' || String(draft.expected).trim() === '', onClick: () => onSubmit(draft) }, busy ? 'Saving…' : 'Save case'),
          // ONE DELETE PATH, REACHED FROM BOTH PLACES: the button here hands over to the block's
          // confirmation, which asks for the reason and walks deprecate -> remove with revisions.
          typeof onDelete === 'function' ? h('button', { type: 'button', className: 'ps-btn small', onClick: onDelete }, 'Delete case') : null,
          h('button', { type: 'button', className: 'ps-btn', onClick: onCancel }, 'Cancel'),
        ),
        notice === null || notice === undefined ? null : h('p', { className: 'ps-meta', role: 'status' }, notice),
      )
    }

    function RequirementCard({ row, coverage, busy, notice, remote, sessionId, onClose, onSave, onIntake, onStartWork, onConfirmDraft, onOpenRequirement, onFilter, onRetire, onAcceptRun, onCloseByDecision }) {
      const rootRef = useRef(null)
      const textRef = useRef(null)
      const [draft, setDraft] = useState({
        text: row.text,
        tier: row.tier,
        criteria: row.criteria.map((criterion) => ({ id: String(criterion.id), text: String(criterion.text ?? '') })),
        reason: row.deferral?.reason ?? '',
        expires: row.deferral?.expiresAt ? String(row.deferral.expiresAt).slice(0, 10) : '',
        quote: row.deferral?.ownerQuote ?? row.ownerQuote ?? '',
        replacement: '',
      })
      const [localNotice, setLocalNotice] = useState(null)
      const [warning, setWarning] = useState(null)
      const [workOpen, setWorkOpen] = useState(false)
      const [workTitle, setWorkTitle] = useState(String(row.title ?? row.id ?? ''))
      const [workRole, setWorkRole] = useState('ORCHESTRATOR')
      const [workBusy, setWorkBusy] = useState(false)
      const [workNotice, setWorkNotice] = useState(null)
      const [draftBusy, setDraftBusy] = useState(false)
      const [draftNotice, setDraftNotice] = useState(null)
      // MANUAL CONTROL (MC-4): the runs the owner can accept, and the words that close the
      // requirement. Both are local to the card, so no overlay and no other row is touched.
      const [acceptBusy, setAcceptBusy] = useState(null)
      const [acceptNotice, setAcceptNotice] = useState(null)
      const [decisionReason, setDecisionReason] = useState('')
      const [decisionStatus, setDecisionStatus] = useState('deferred')
      const [decisionUntil, setDecisionUntil] = useState('')
      const [deleteOpen, setDeleteOpen] = useState(false)
      const [deleteReason, setDeleteReason] = useState('')
      const [retireBusy, setRetireBusy] = useState(false)
      const runs = Array.isArray(row.record?.trace)
        ? row.record.trace.filter((entry) => String(entry?.requirementId ?? '') === String(row.id))
            .flatMap((entry) => (Array.isArray(entry.tasks) ? entry.tasks : []).flatMap((task) => (Array.isArray(task?.evidence) ? task.evidence.map((evidence) => ({ ...evidence, taskId: task?.taskId })) : [])))
            .filter((entry) => entry !== null && typeof entry === 'object')
            .sort((left, right) => String(right.finishedAt ?? '').localeCompare(String(left.finishedAt ?? '')))
            .slice(0, 5)
        : []
      const submitWork = async (event) => {
        event.preventDefault()
        if (typeof onStartWork !== 'function' || workBusy) return
        setWorkBusy(true)
        setWorkNotice(null)
        const result = await onStartWork(row, { title: workTitle, role: workRole })
        setWorkBusy(false)
        if (result.ok === true) {
          setWorkOpen(false)
          setWorkNotice({ tone: 'ok', text: 'Task ' + String(result.payload?.task?.id ?? '') + ' created.' })
        } else {
          setWorkNotice({ tone: 'bad', code: result.code, text: result.message })
        }
      }
      const confirmDraft = async () => {
        if (typeof onConfirmDraft !== 'function' || draftBusy) return
        setDraftBusy(true)
        setDraftNotice(null)
        const result = await onConfirmDraft(row)
        setDraftBusy(false)
        setDraftNotice(result.ok === true ? { tone: 'ok', text: 'Draft confirmed.' } : { tone: 'bad', code: result.code, text: result.message })
      }
      // The editor is in the list, not in a modal: a long text grows with its content but
      // scrolls inside its own box after 320 px, so the footer never leaves the viewport.
      useEffect(() => {
        const element = textRef.current
        if (element === null) return
        element.style.height = 'auto'
        element.style.height = Math.min(element.scrollHeight, 320) + 'px'
      }, [draft.text])
      const change = (next) => {
        setDraft(next)
        setWarning(null)
      }
      const submit = (edit) => {
        const changes = requirementEditChanges(row, edit)
        if (changes.ok !== true) {
          setLocalNotice({ tone: 'bad', code: changes.code, text: changes.message })
          return
        }
        setLocalNotice(null)
        return onSave(row, changes.changes)
      }
      const criteriaTexts = () => draft.criteria.map((criterion) => criterion.text.trim()).filter((text) => text !== '')
      const criteriaChanged = () => {
        const before = row.criteria.map((criterion) => String(criterion.text ?? ''))
        const after = criteriaTexts()
        return before.length !== after.length || before.some((text, at) => text !== after[at])
      }
      const saveAll = () => {
        const edit = { kind: 'combined', text: draft.text, tier: draft.tier }
        if (criteriaChanged()) edit.criteria = criteriaTexts()
        const changes = requirementEditChanges(row, edit)
        if (changes.ok !== true) {
          setLocalNotice({ tone: 'bad', code: changes.code, text: changes.message })
          return
        }
        if (changes.warning !== undefined && changes.warning !== null && warning === null) {
          // The owner sees the consequence before the write: the next click saves.
          setWarning(changes.warning)
          return
        }
        setLocalNotice(null)
        return onSave(row, changes.changes)
      }
      const covered = new Set(row.covered)
      const evidence = row.evidence
      const closed = row.status === 'withdrawn' || row.status === 'superseded'
      const coveredOf = (criterion) => covered.has(criterion.id) && row.criteria.some((entry) => entry.id === criterion.id && entry.text === criterion.text)
      // THE ROW WITH THE RUN, NOT THE FIRST ROW THAT NAMES A CASE: a requirement can carry several
      // coverage rows (one per case), and the limit belongs to the case whose run is drawn.
      const coverageResult = requirementCoverageOf(coverage, row)
      const coverageRows = coverageResult.measured === true ? coverageResult.rows : []
      const acceptedCoverageRow = coverageRows.find((entry) => String(entry.run ?? '') !== '' && String(entry.runState ?? '') === 'passed')
        ?? coverageRows.find((entry) => String(entry.run ?? '') !== '')
        ?? coverageRows.find((entry) => String(entry.case ?? '') !== '')
        ?? null
      const coverageCaseId = acceptedCoverageRow === null ? '' : String(acceptedCoverageRow.case ?? '')
      // WHY UNVERIFIED WITH AN ACCEPTED RUN BESIDE IT, IN THE RUN'S OWN WORDS: the run covers a set
      // of criteria (`coveredCriterionIds`) and the requirement has criteria outside it. A partial
      // run is legitimate proof of what it measured; the card says which criteria it does not
      // cover. It does NOT claim the criteria changed: the projection carries no hash of the
      // criteria the run was measured against, so that sentence would be invented.
      // NO COVERAGE, NO VERDICT. When the coverage projection is unreadable or has no row for
      // this requirement, there is no set of covered criteria to compare against, and an empty
      // set would name every criterion "not covered" - a claim the data never made. The card
      // already says "Not measured - the coverage projection..." there; the reason stays silent.
      const acceptedRun = coverageResult.measured === true && evidence !== null && evidence !== undefined && Number(evidence.exitCode) === 0
      const runCovered = new Set(acceptedCoverageRow === null || !Array.isArray(acceptedCoverageRow.coveredCriterionIds) ? [] : acceptedCoverageRow.coveredCriterionIds.map(String))
      const notCoveredByRun = acceptedRun ? row.criteria.filter((criterion) => !runCovered.has(String(criterion.id))).map((criterion) => criterion.id) : []
      const staleProofReason = (row.status === 'unverified' || row.status === 'violated') && acceptedRun && notCoveredByRun.length > 0
        ? 'Unverified although this run passed: the run does not cover ' + notCoveredByRun.join(', ') + '. It proves the criteria it measured; the rest wait for their own run.'
        : null
      return h('div', {
        ref: rootRef,
        className: 'ps-reqeditor',
        id: 'ps-reqeditor-' + row.key,
        role: 'region',
        'aria-label': 'Requirement ' + row.id,
        onKeyDown: (event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            onClose()
          }
        },
      },
      h('div', { className: 'ps-reqeditor-head' },
        h('p', { className: 'ps-kicker' }, 'Requirement · ' + row.initiative),
        h('h2', null, row.id),
        h('button', { type: 'button', className: 'ps-btn small', onClick: () => onClose(), title: 'Close without saving (Esc)' }, 'Collapse'),
      ),
      h('div', { className: 'ps-reqeditor-meta' },
        h('span', { className: 'ps-status ' + requirementTone(row.status) }, requirementStatusRu(row.status)),
        h('span', { className: 'ps-tier ' + row.tier }, requirementTierRu(row.tier)),
        row.draft ? h('span', { className: 'ps-draftchip' }, 'draft') : null,
        row.debt ? h('span', { className: 'ps-debtchip' }, 'In debt') : null,
        row.draft && typeof onConfirmDraft === 'function'
          ? h('button', { type: 'button', className: 'ps-btn small', disabled: draftBusy, onClick: confirmDraft }, draftBusy ? 'Confirming…' : 'Confirm the draft')
          : null,
        row.reqId === null ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onFilter(row.reqId), title: 'Filter the other modes by this mirror' }, 'Filter by ' + row.reqId),
        row.replacedBy === '' ? null : h('button', { type: 'button', className: 'ps-btn small', onClick: () => onOpenRequirement(row.replacedBy), title: 'Open the replacement requirement' }, 'Replaced by ' + row.replacedBy),
      ),
      localNotice !== null ? h(Alert, { code: localNotice.code ?? undefined }, localNotice.text) : null,
      draftNotice !== null ? h(Alert, { code: draftNotice.code ?? undefined }, draftNotice.text) : null,
      notice !== null && notice !== undefined ? h(Alert, { code: notice.code ?? undefined }, notice.message ?? notice.text) : null,

      // THE BASIS, WHERE THE OWNER CAN READ IT WITHOUT THE CHAT: the document and the section the
      // record quotes, the author and the owner's own words. The old card kept only by/quote, so
      // "source: owner" pointed at nothing he could open.
      h('section', { className: 'ps-sec' },
        h('h3', null, 'Basis'),
        row.source.document === null || row.source.document === undefined
          ? h('p', { className: 'ps-meta' }, 'The record names no document: only the author is stored (' + row.source.by + ').')
          : h('dl', { className: 'ps-defs ps-basis' },
              h('dt', null, 'Document'), h('dd', null, h('code', null, row.source.document.path === '' ? 'not recorded' : row.source.document.path)),
              h('dt', null, 'Section'), h('dd', null, row.source.document.section === '' ? 'not recorded' : row.source.document.section),
              h('dt', null, 'Stated by'), h('dd', null, row.source.by === 'owner' ? 'the owner' : row.source.by),
            ),
        row.source.quote === '' ? null : h('blockquote', { className: 'ps-quote' }, '«' + row.source.quote + '»'),
      ),

      h('section', { className: 'ps-sec' },
        h('label', { className: 'ps-field' }, h('span', null, 'Requirement text'),
          h('textarea', {
            ref: textRef,
            className: 'ps-autogrow',
            rows: 3,
            value: draft.text,
            onChange: (event) => change({ ...draft, text: event.target.value }),
          })),
        row.capability === '' ? null : h('p', { className: 'ps-meta' }, 'Why: ' + row.capability),
      ),

      h('section', { className: 'ps-sec ps-reqeditor-two' },
        h('label', { className: 'ps-field' }, h('span', null, 'Weight'),
          h('select', { value: draft.tier, onChange: (event) => change({ ...draft, tier: event.target.value }) },
            h('option', { value: 'must' }, 'must'),
            h('option', { value: 'normal' }, 'normal'),
            h('option', { value: 'backlog' }, 'backlog'))),
        h('p', { className: 'ps-meta' }, 'Text and weight are saved with the criteria. Only the owner may defer a must requirement.'),
      ),

      h('section', { className: 'ps-sec' },
        h('h3', null, 'Criteria (' + row.criteria.length + ')'),
        draft.criteria.length === 0
          ? h('p', { className: 'ps-meta' }, 'No criteria. The analysis record refuses to close a requirement without them.')
          : h('ul', { className: 'ps-criteria-edit' }, draft.criteria.map((criterion, at) => h('li', { key: criterion.id + '|' + at, className: 'ps-criterion-edit' },
              h('code', { className: 'ps-cid' }, criterion.id === '' ? 'new' : criterion.id),
              h('span', { className: coveredOf(criterion) ? 'ps-cover yes' : 'ps-cover no' }, coveredOf(criterion) ? 'covered' : 'not covered'),
              h('input', {
                type: 'text',
                value: criterion.text,
                'aria-label': 'Criterion text ' + (criterion.id === '' ? 'new' : criterion.id),
                onChange: (event) => {
                  const next = draft.criteria.slice()
                  next[at] = { ...next[at], text: event.target.value }
                  change({ ...draft, criteria: next })
                },
              }),
              h('button', {
                type: 'button',
                className: 'ps-btn small ps-criterion-remove',
                disabled: draft.criteria.length <= 1,
                title: 'Remove criterion',
                'aria-label': 'Remove criterion ' + (criterion.id === '' ? 'new' : criterion.id),
                onClick: () => change({ ...draft, criteria: draft.criteria.filter((entry, index) => index !== at) }),
              }, 'Remove'),
            ))),
        h('button', {
          type: 'button',
          className: 'ps-btn small',
          onClick: () => change({ ...draft, criteria: [...draft.criteria, { id: '', text: '' }] }),
        }, 'Add criterion'),
      ),

      h('section', { className: 'ps-sec' },
        h('h3', null, 'Evidence'),
        h('h4', null, 'Now'),
        // A PROVEN RUN OF OLD CRITERIA IS NOT PROOF OF THE CURRENT ONES. When the record still
        // carries an accepted run but the requirement is unverified, the card says which criteria
        // moved after that run; the run stands for the wording it measured.
        staleProofReason === null ? null : h('p', { className: 'ps-meta ps-whyunverified', role: 'status' }, staleProofReason),
        h(RequirementEvidence, { coverage, row, remote, sessionId }),
        coverageCaseId === '' ? null : h('div', { className: 'ps-caselimit' },
          h(CaseLimit, { remote, sessionId, caseId: coverageCaseId }),
        ),
        h('details', { className: 'ps-fold' },
          h('summary', null, 'Recorded evidence'),
          evidence === null
            ? h('p', { className: 'ps-meta' }, 'No run is recorded: an accepted case run covering every criterion provides it.')
            : h('dl', { className: 'ps-defs' },
                h('dt', null, 'Run'), h('dd', null, h('code', null, String(evidence.runId ?? 'not recorded'))),
                h('dt', null, 'Build'), h('dd', null, String(evidence.build?.kind ?? 'not recorded') + ', ' + (evidence.build?.hash ? shortValue(evidence.build.hash) : 'not recorded')),
                h('dt', null, 'Completed'), h('dd', null, dateTimeRu(evidence.finishedAt)),
                h('dt', null, 'Exit code'), h('dd', null, String(evidence.exitCode ?? 'not recorded') + (Number(evidence.exitCode) === 0 ? ' — accepted run' : ' — measured refusal')),
                h('dt', null, 'Case'), h('dd', null, evidence.caseId === undefined ? 'not recorded' : h('code', null, String(evidence.caseId))),
                h('dt', null, 'Covered'), h('dd', null, Array.isArray(evidence.coveredCriterionIds) && evidence.coveredCriterionIds.length > 0 ? evidence.coveredCriterionIds.map(String).join(', ') : 'no criteria'),
              ),
          row.deferral === null || row.deferral === undefined ? null : h('dl', { className: 'ps-defs' },
            h('dt', null, 'Deferral'), h('dd', null, (row.deferral.reason === '' ? 'reason not recorded' : row.deferral.reason) + ' · ' + dateRu(row.deferral.expiresAt) + (deferralOverdue(row) ? ' — the date has passed' : '')),
          ),
        ),
      ),

      /* ACCEPT (MC-4). The runs this requirement already has, each with its case and verdict,
         an Accept button per accepted run, a reason field that closes the requirement by a
         decision, and Delete with its own confirmation. Nothing here covers the panel: every
         control disables only itself, and the rows above keep their place. */
      h('section', { className: 'ps-sec ps-accept' },
        h('h3', null, 'Accept'),
        runs.length === 0
          ? h('p', { className: 'ps-meta' }, 'No run is recorded for this requirement. A case run supplies the proof; until then the requirement can only be closed by a decision.')
          : h('ul', { className: 'ps-runs' }, runs.map((entry, at) => {
              const runId = String(entry.runId ?? '')
              const accepted = Number(entry.exitCode) === 0
              return h('li', { key: runId === '' ? 'run-' + String(at) : runId },
                h('div', { className: 'ps-runhead' },
                  h('code', null, runId === '' ? 'run not recorded' : runId),
                  h('span', { className: 'ps-meta' }, ' · case ' + String(entry.caseId ?? 'not recorded') + ' · ' + (accepted ? 'accepted run' : 'measured refusal') + ' · ' + dateTimeRu(entry.finishedAt)),
                ),
                Array.isArray(entry.coveredCriterionIds) && entry.coveredCriterionIds.length > 0
                  ? h('p', { className: 'ps-meta' }, 'Covers ' + entry.coveredCriterionIds.map(String).join(', '))
                  : null,
                h('button', {
                  type: 'button',
                  className: 'ps-btn small',
                  disabled: accepted !== true || runId === '' || acceptBusy !== null || typeof onAcceptRun !== 'function',
                  title: accepted ? 'Take this run as the proof of the requirement' : 'A refusal is not proof',
                  onClick: () => {
                    if (typeof onAcceptRun !== 'function') return
                    setAcceptBusy(runId)
                    setAcceptNotice(null)
                    Promise.resolve(onAcceptRun(row, entry)).then((result) => {
                      setAcceptBusy(null)
                      setAcceptNotice(result?.ok === true ? { ok: true, text: 'Run ' + runId + ' accepted. The record is re-read.' } : { ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the run was not accepted') })
                    }, (error) => { setAcceptBusy(null); setAcceptNotice({ ok: false, text: errorText(error) }) })
                  },
                }, acceptBusy === runId ? 'Accepting…' : 'Accept run'),
              )
            })),
        /* CLOSE BY A DECISION (MC-4): the service's `decision` op, not an upsert. A deferral
           carries the date it lasts until; a rejection carries the reason alone. */
        h('div', { className: 'ps-acceptclose' },
          h('label', { className: 'ps-field' }, h('span', null, 'Close by decision'),
            h('select', { value: decisionStatus, onChange: (event) => setDecisionStatus(event.target.value) },
              h('option', { value: 'deferred' }, 'Defer'),
              h('option', { value: 'rejected' }, 'Reject'))),
          decisionStatus === 'deferred'
            ? h('label', { className: 'ps-field' }, h('span', null, 'Until'),
                h('input', { type: 'date', value: decisionUntil, onChange: (event) => setDecisionUntil(event.target.value) }))
            : null,
          h('label', { className: 'ps-field' }, h('span', null, 'Reason'),
            h('input', {
              type: 'text',
              value: decisionReason,
              placeholder: 'why the requirement is closed',
              onChange: (event) => setDecisionReason(event.target.value),
            })),
          h('button', {
            type: 'button',
            className: 'ps-btn small',
            disabled: decisionReason.trim() === '' || acceptBusy !== null || typeof onCloseByDecision !== 'function' || (decisionStatus === 'deferred' && decisionUntil === ''),
            title: decisionStatus === 'deferred' ? 'Defer the requirement until that date, with this reason' : 'Reject the requirement with this reason',
            onClick: () => {
              if (typeof onCloseByDecision !== 'function') return
              setAcceptBusy('close')
              setAcceptNotice(null)
              Promise.resolve(onCloseByDecision(row, { status: decisionStatus, reason: decisionReason, ownerQuote: decisionReason, expiresAt: decisionUntil })).then((result) => {
                setAcceptBusy(null)
                setAcceptNotice(result?.ok === true ? { ok: true, text: 'Decision recorded (' + decisionStatus + '). The record is re-read.' } : { ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the decision was not recorded') })
              }, (error) => { setAcceptBusy(null); setAcceptNotice({ ok: false, text: errorText(error) }) })
            },
          }, acceptBusy === 'close' ? 'Sending…' : (decisionStatus === 'deferred' ? 'Defer' : 'Reject')),
        ),
        acceptNotice === null ? null : h('p', { className: 'ps-meta ps-acceptnotice', role: 'status' }, acceptNotice.text),
      ),
      h('section', { className: 'ps-sec ps-delete' },
        h('h3', null, 'Delete'),
        deleteOpen !== true
          ? h('button', { type: 'button', className: 'ps-btn small', disabled: typeof onRetire !== 'function', onClick: () => setDeleteOpen(true) }, 'Delete requirement')
          : h('div', { className: 'ps-confirm', role: 'group', 'aria-label': 'Confirm deletion' },
              h('p', { className: 'ps-meta' }, 'The record keeps this requirement as withdrawn and the plan stops counting it. Say why.'),
              h('input', { type: 'text', value: deleteReason, placeholder: 'reason', 'aria-label': 'Why the requirement is deleted', onChange: (event) => setDeleteReason(event.target.value) }),
              h('button', {
                type: 'button',
                className: 'ps-btn small',
                disabled: deleteReason.trim() === '' || retireBusy,
                onClick: () => {
                  if (typeof onRetire !== 'function') return
                  setRetireBusy(true)
                  Promise.resolve(onRetire(row, deleteReason)).then((result) => {
                    setRetireBusy(false)
                    if (result?.ok === true) { setDeleteOpen(false); setDeleteReason('') }
                    else setAcceptNotice({ ok: false, text: (result?.code ?? 'refused') + ': ' + (result?.message ?? 'the requirement was not deleted') })
                  }, (error) => { setRetireBusy(false); setAcceptNotice({ ok: false, text: errorText(error) }) })
                },
              }, retireBusy ? 'Deleting…' : 'Delete'),
              h('button', { type: 'button', className: 'ps-btn small', onClick: () => { setDeleteOpen(false); setDeleteReason('') } }, 'Cancel'),
            ),
      ),
      h('section', { className: 'ps-sec' },
        h('h3', null, 'What the owner needs'),
        h('p', { className: 'ps-ownbox' }, requirementOwnerNeed(row)),
      ),

      h('details', { className: 'ps-history' },
        h('summary', null, 'Record history'),
        Array.isArray(row.record?.history) && row.record.history.length > 0
          ? h('ol', { className: 'ps-history-list' }, row.record.history.slice(-10).reverse().map((entry, at) => h('li', { key: String(entry.revision ?? at) + '|' + at },
              h('code', null, 'rev ' + String(entry.revision ?? '—')),
              h('span', { className: 'ps-meta' }, ' · ' + dateTimeRu(entry.at) + ' · ' + (String(entry.editedBy) === 'agent' ? 'agent' : String(entry.editedBy) === 'human' ? 'human' : String(entry.editedBy ?? '')) + ' · ' + String(entry.action ?? '')),
              String(entry.summary ?? '') === '' ? null : h('p', null, String(entry.summary)),
            )))
          : h('p', { className: 'ps-meta' }, 'The record has no history yet.'),
      ),

      typeof onStartWork === 'function' ? h('details', { className: 'ps-startwork' },
        h('summary', null, 'Start work'),
        row.reqId === null
          ? h('p', { className: 'ps-meta' }, 'The requirement has no REQ mirror, so a task cannot link to it.')
          : h('form', { onSubmit: submitWork },
              h('label', { className: 'ps-field' }, h('span', null, 'Task title'), h('input', { type: 'text', value: workTitle, onChange: (event) => setWorkTitle(event.target.value) })),
              h('label', { className: 'ps-field' }, h('span', null, 'Role'), h('select', { value: workRole, onChange: (event) => setWorkRole(event.target.value) },
                ['ORCHESTRATOR', 'BACKEND', 'UX/UI', 'TESTER', 'REVIEWER', 'RESEARCH', 'DEVOPS'].map((role) => h('option', { key: role, value: role }, role)))),
              h('p', { className: 'ps-meta' }, 'The task is created open, linked to ' + row.reqId + ' and record revision ' + String(row.initiative) + '@' + String(row.record?.rev ?? '—') + '.'),
              h('div', { className: 'ps-rowbtns' }, h('button', { type: 'submit', className: 'ps-btn primary', disabled: workBusy || workTitle.trim() === '' }, workBusy ? 'Creating…' : 'Create task')),
            ),
        workNotice === null ? null : h(Alert, { code: workNotice.code ?? undefined }, workNotice.text),
      ) : null,

      h('details', { className: 'ps-decision' },
        h('summary', null, 'Decision'),
        h('p', { className: 'ps-meta' }, 'Deferral, withdrawal and replacement are separate decisions: they write the requirement status, not its text, weight or criteria.'),
        closed ? h('p', { className: 'ps-meta' }, 'The requirement is already withdrawn or replaced.') : h('div', null,
          h('details', { className: 'ps-editblock' },
            h('summary', null, row.status === 'deferred' ? 'Change the deferral' : 'Defer'),
            h('div', { className: 'ps-fieldblock wide' },
              h('label', { className: 'ps-field' }, h('span', null, 'Reason'), h('textarea', { rows: 2, value: draft.reason, onChange: (event) => setDraft({ ...draft, reason: event.target.value }) })),
              h('label', { className: 'ps-field' }, h('span', null, 'Date (UTC)'), h('input', { type: 'date', value: draft.expires, onChange: (event) => setDraft({ ...draft, expires: event.target.value }) })),
              h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: draft.quote, onChange: (event) => setDraft({ ...draft, quote: event.target.value }) })),
              h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'defer', reason: draft.reason, expiresAt: draft.expires, quote: draft.quote }) }, 'Defer')),
          ),
          h('details', { className: 'ps-editblock' },
            h('summary', null, 'Withdraw or replace'),
            h('label', { className: 'ps-field' }, h('span', null, 'Owner quote'), h('textarea', { rows: 2, value: draft.quote, onChange: (event) => setDraft({ ...draft, quote: event.target.value }) })),
            h('div', { className: 'ps-rowbtns' },
              h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'withdraw', quote: draft.quote }) }, 'Withdraw'),
              h('label', { className: 'ps-field' }, h('span', null, 'Replacement requirement id'), h('input', { value: draft.replacement, onChange: (event) => setDraft({ ...draft, replacement: event.target.value }) })),
              h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => submit({ kind: 'supersede', replacement: draft.replacement, quote: draft.quote }) }, 'Replace')),
          ),
        ),
      ),

      warning === null ? null : h('p', { className: 'ps-warnline', role: 'status' }, warning),
      h('div', { className: 'ps-reqeditor-foot' },
        h('button', { type: 'button', className: 'ps-btn primary', disabled: busy, onClick: saveAll }, warning === null ? 'Save' : 'Save and reset the proof'),
        h('button', { type: 'button', className: 'ps-btn', disabled: busy, onClick: () => onClose() }, 'Cancel'),
        h('span', { className: 'ps-meta' }, 'One save: text, weight and criteria go to the analysis record in a single write.'),
      ),
      )
    }

    /** The one-sentence meaning of the status, not a repeat of the word. */
    function statusExplanation(row) {
      switch (row.status) {
        case 'proven': return 'An accepted run covers every live criterion.'
        case 'unverified': return 'No accepted run covers the live criteria.'
        case 'violated': return 'A measured run failed a live criterion on the checked build.'
        case 'deferred': return deferralOverdue(row) ? 'The owner deferred it until a date that has passed; it is back in debt.' : 'The owner deferred it until a date in the future.'
        case 'withdrawn': return 'The owner withdrew it; the quote records the decision.'
        case 'superseded': return 'Another requirement replaced it.'
        default: return 'The status is not recognized; the panel does not guess what it means.'
      }
    }

    /* ---------- board mode ---------- */

    /**
     * THE STATUS BADGE IS THE CONTROL. There is no second control repeating the state: the
     * tone-coloured badge itself is a native `<select>`, so clicking it opens the status list and
     * choosing one writes through the board. Native select keeps keyboard, screen-reader and
     * touch behaviour for free; the caret is CSS (`.ps-statuswrap::after`), not a second element
     * with its own text. Without a write path (no command transport) the plain read-only chip is
     * rendered instead, so a consumer of this component cannot offer a control that cannot work.
     */
    function StatusSelect({ taskId, status, onChange, busy }) {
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
    function TaskStatusBadge({ taskId, status, onChange, busy }) {
      const [reason, setReason] = useState('')
      return h('span', { className: 'ps-statuscontrol' },
        h(StatusSelect, { taskId, status, onChange: (id, next) => { onChange(id, next, reason); setReason('') }, busy }),
        h('input', {
          className: 'ps-input ps-reason',
          type: 'text',
          value: reason,
          maxLength: 200,
          disabled: busy === true,
          placeholder: 'why? (optional, goes to the journal)',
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
    function TaskCard({ task, data, onOpen, sessionsById = {}, onChangeStatus, busy }) {
      const entity = data.entities.get(task.id)
      const fm = entity?.frontmatter ?? {}
      const tests = data.index.tests.filter((test) => Array.isArray(test.evidenceRefs) && test.evidenceRefs.some((ref) => ref.kind === 'task' && ref.id === task.id))
      const runs = data.runs ?? {}
      const sessions = taskSessions(fm, sessionsById, runs)
      // THE CARD SAYS THE SAME THING THE LIST ROW SAYS (OV-4): working since the child linked, or
      // waiting for acceptance since it finished. One helper, so the two views cannot disagree.
      const run = runOfSessions(task.status ?? fm.status, sessions)
      const running = sessions.filter((session) => session.running).length
      const reqIds = requirementIdsOf(task, fm)
      const title = titleOf(entity, task.id)
      // The card is handed the projection row, not the merged taskRow, so the model route is read
      // from the sessions this card already has instead of a field the row would carry.
      const models = []
      for (const session of sessions) if (session.model !== '' && !models.includes(session.model)) models.push(session.model)
      const model = models[0] ?? ''
      const provider = sessions.find((session) => session.model !== '')?.provider ?? ''
      return h('div', { className: 'ps-card', 'data-status': task.status },
        h('button', {
          type: 'button',
          className: 'ps-cardopen',
          onClick: () => onOpen(task.id),
          'aria-label': `${task.id}: ${title}, ${task.status}${reqIds.length === 0 ? (task.chore === true ? ', chore' : ', no requirement') : `, requirement ${reqIds.join(', ')}`}${task.model === '' ? '' : `, model ${task.model}`}`,
        },
          h('div', { className: 't' }, title, task.chore === true ? h('span', { className: 'ps-tag', title: 'Side work: the board keeps chores next to the tasks that carry a requirement' }, 'chore') : null),
          // WHO RUNS IT, IN TWO LINES: the role the owner assigns, then the preset and the model
          // route the live session reports. The model is the fact the owner was missing.
          task.role === '' && model === ''
            ? null
            : h('div', { className: 'ps-roleline' },
                task.role === '' ? null : h('b', null, task.role),
                task.preset === '' ? null : h('span', { className: 'ps-meta' }, task.preset),
                // NO MODEL CHIP MEANS NO MEASURED ROUTE: the card does not print "not measured"
                // beside a role, because the absence of the chip is that fact and a wall of
                // historical cards would repeat it.
                model === ''
                  ? null
                  : h('code', { className: 'ps-model', title: `Model route: ${provider === '' ? 'provider not recorded' : provider} / ${model}` }, model, models.length > 1 ? ` +${models.length - 1}` : ''),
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
          sessions.length === 0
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
    /** The accessible name of the progress cell: the same facts the parts draw, in one sentence. */
    function progressLabelOf(row) {
      const parts = []
      if (row.steps > 0) parts.push(`${row.stepsDone} of ${row.steps} steps done`)
      if (row.sessions.length > 0) parts.push(row.running > 0 ? `${row.running} of ${row.sessions.length} subagent sessions running` : `${row.sessions.length} subagent session${row.sessions.length === 1 ? '' : 's'} idle`)
      return parts.length === 0 ? 'No steps and no subagent session are recorded on this task' : parts.join(', ')
    }

    function TaskListTable({ rows, onOpenTask, onChangeStatus, statusBusy }) {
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
          tabIndex: 0,
          onClick: () => onOpenTask(row.id),
          onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenTask(row.id) } },
          'aria-label': `${row.id}: ${row.title}, ${row.status}${row.role === '' ? '' : `, role ${row.role}`}${row.model === '' ? '' : `, model ${row.model}`}${row.reqIds.length === 0 ? '' : `, requirement ${row.reqIds.join(', ')}`}`,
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
          h('td', { className: 'ps-rolecell' }, row.inline
            ? h('span', { className: 'ps-meta' }, 'inline')
            : (row.role === ''
                ? h('span', { className: 'none' }, '—')
                : h('div', null,
                    h('b', null, row.role),
                    row.preset === '' ? null : h('span', { className: 'ps-meta' }, row.preset),
                    row.model === ''
                      ? null
                      : h('code', { className: 'ps-model', title: `Model route: ${row.provider === '' ? 'provider not recorded' : row.provider} / ${row.model}` }, row.model, row.modelCount > 1 ? ` +${row.modelCount - 1}` : '')))),
          // NO NATIVE TOOLTIP HERE. At the right edge the browser's title bubble hung outside
          // the window (owner, 1737 px). The cell keeps the compact 0/6 and the full sentence
          // is the cell's accessible name, so nothing can paint past the table.
          // ONE LINE, AND ONLY WHAT WAS MEASURED. The cell used to stack "—" for the step count
          // above "1 live", which read as two numbers that belonged together. Now the parts are
          // separated by a dot and a part that has nothing to say is not drawn at all.
          h('td', { className: 'ps-updated ps-col-progress', 'aria-label': progressLabelOf(row) },
            h('span', { className: 'ps-progress' },
              row.steps > 0 ? h('span', { className: 'ps-steps', title: `${row.stepsDone} of ${row.steps} steps done` }, `${row.stepsDone}/${row.steps}`) : null,
              row.steps > 0 && row.sessions.length > 0 ? h('span', { className: 'ps-sep', 'aria-hidden': 'true' }, '·') : null,
              row.sessions.length === 0
                ? null
                : h('span', { className: row.running > 0 ? 'ps-live on' : 'ps-live', title: `${row.running} of ${row.sessions.length} subagent sessions running now` },
                    row.running > 0 ? h('span', { className: 'ps-dot', 'aria-hidden': 'true' }) : null,
                    row.running > 0 ? `${row.running} live` : `${row.sessions.length} idle`),
              row.steps === 0 && row.sessions.length === 0 ? h('span', { className: 'none' }, '—') : null,
            )),
          h('td', { className: 'ps-updated ps-col-updated' + (row.run === null ? '' : ' ps-running'), title: runTitle(row) }, runLabel(row)),
        ))),
      )
    }
    function BoardMode({ data, filter, onOpenTask, onClearFilter, view, sort, onView, onSort, sessionsById = {}, onChangeStatus, statusBusy, statusPinned = null, hideChores, onHideChores }) {
      // The order of the previous paint, so a row whose status just changed can be kept in it.
      const orderRef = useRef(new Map())
      // A FILTER MATCHES EVERY LINKED REQUIREMENT, not just `reqId`: a batch task carries
      // `reqIds` and used to disappear from a board filtered by one of them.
      const scoped = data.index.tasks.filter((task) => filter === null || requirementIdsOf(task, data.entities.get(task.id)?.frontmatter).includes(filter))
      if (data.index.tasks.length === 0) return h(Empty, { title: 'No task on the board' }, h('p', null, 'The task board is a projection of state/task/. Tasks are created in the Tasks panel or by the orchestrator.'))
      if (filter !== null && scoped.length === 0) return h('div', null,
        h('p', { className: 'ps-kicker' }, 'Task board'),
        h('p', { className: 'ps-empty' }, `No task is linked to ${filter}. This is a traceability gap, not an empty board: `, h('button', { type: 'button', className: 'ps-gap', onClick: onClearFilter }, 'clear the filter'), ' to see every task.'),
      )
      // VIEW ONLY: the hidden rows stay in the projection and on the board; this filter decides
      // what is DRAWN, so hiding chores never touches state/ or .dsh/taskboard.json.
      const choreCount = scoped.filter((task) => isChoreTask(task, data.entities.get(task.id)?.frontmatter)).length
      const visible = hideChores === true ? scoped.filter((task) => !isChoreTask(task, data.entities.get(task.id)?.frontmatter)) : scoped
      const allHidden = hideChores === true && visible.length === 0 && scoped.length > 0
      const rows = pinOrder(sortTasks(visible.map((task) => taskRow(task, data.entities, sessionsById, data.runs ?? {})), sort), statusPinned, orderRef.current)
      orderRef.current = new Map(rows.map((row, index) => [row.id, index]))
      const kicker = view === 'list' ? 'Task list' : 'Task board'
      return h('div', null,
        h('p', { className: 'ps-kicker' }, filter === null ? kicker : `${kicker} · filtered by ${filter}`),
        h('div', { className: 'ps-subbar' },
          h('div', { className: 'ps-group', role: 'group', 'aria-label': 'Task view' },
            h('button', { type: 'button', className: view === 'board' ? 'on' : '', 'aria-pressed': view === 'board', title: 'Group tasks by status', onClick: () => onView('board') }, 'Board'),
            h('button', { type: 'button', className: view === 'list' ? 'on' : '', 'aria-pressed': view === 'list', title: 'Read tasks as a sortable table', onClick: () => onView('list') }, 'List'),
          ),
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
                ? 'No chore task in this view'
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
              : h('div', { className: 'ps-board', role: 'list' }, TASK_COLUMNS.map((column) => {
              const items = visible.filter((task) => column.statuses.includes(task.status))
              return h('div', { className: 'ps-col', key: column.id, role: 'group', 'aria-label': `${column.label} tasks`, 'data-status': column.statuses[0] },
                h('h3', null, column.label, h('span', { className: 'n' }, String(items.length))),
                items.length === 0
                  ? h('div', { className: 'ps-empty', style: { padding: '6px 2px', fontSize: 11 } }, '—')
                  : items.map((task) => h('div', { key: task.id, role: 'listitem' }, h(TaskCard, { task, data, onOpen: onOpenTask, sessionsById, onChangeStatus, busy: statusBusy === task.id }))),
              )
            }))),
      )
    }

    /* ---------- tests mode ---------- */

    /**
     * THE TESTS ARE THE EVIDENCE, SO THEY GET THE WHOLE MODE. The mode used to switch between a
     * Coverage matrix, a Tests table and a Trace matrix; the owner read two of the three as
     * noise and the third as a dead end. One table remains, sorted on its own headers the way a
     * data table sorts (WAI-ARIA APG sortable table: a button inside the <th>, aria-sort on the
     * column), and every row carries the one write the panel owns: Edit opens the edit form.
     */
    const TEST_STATUS_RANK = { violated: 0, failing: 0, flaky: 1, stale: 2, unverified: 3, planned: 3, verified: 4, passing: 4, superseded: 8, deprecated: 9 }

    /** One TEST row: the projection row merged with the handful of fields it does not carry. */
    function testRowsOf(data, filter) {
      const rows = data.index.tests.filter((test) => filter === null || test.reqId === filter)
      return rows.map((test) => {
        const entity = data.entities.get(test.id)
        const fm = entity?.frontmatter ?? {}
        return {
          id: test.id,
          title: titleOf(entity, test.id),
          reqId: typeof test.reqId === 'string' && test.reqId !== '' ? test.reqId : (typeof fm.reqId === 'string' ? fm.reqId : ''),
          status: typeof test.status === 'string' ? test.status : (typeof fm.status === 'string' ? fm.status : ''),
          author: typeof fm.authorRole === 'string' ? fm.authorRole : '',
          command: typeof fm.command === 'string' ? fm.command : '',
          testPath: typeof fm.testPath === 'string' ? fm.testPath : '',
          updatedAt: String(fm.updatedAt ?? test.updatedAt ?? ''),
        }
      })
    }

    /**
     * The order the mode opens in puts what needs a decision first: a violated or failing test,
     * then a flaky one, a stale one, an unverified one, and the passing ones last. Every other
     * column is plain text (or the timestamp), and the id breaks every tie so the order is
     * stable across reloads.
     */
    function sortTestRows(rows, sort, dir) {
      const sign = dir === 'desc' ? -1 : 1
      const text = (row) => (sort === 'test' ? row.id : sort === 'requirement' ? row.reqId : row.updatedAt)
      return rows.slice().sort((left, right) => {
        if (sort === 'status') {
          const cmp = (TEST_STATUS_RANK[String(left.status)] ?? 5) - (TEST_STATUS_RANK[String(right.status)] ?? 5)
          return cmp === 0 ? byIdAsc(left, right) : cmp * sign
        }
        const cmp = String(text(left)).localeCompare(String(text(right)))
        return cmp === 0 ? byIdAsc(left, right) : cmp * sign
      })
    }

    function TestsMode({ data, filter, onOpenTest, onSelectReq, onEditTest }) {
      const [sort, setSort] = useState({ id: 'status', dir: 'asc' })
      if (data.index.tests.length === 0) return h(Empty, { title: 'No test recorded' }, h('p', null, 'The TEST registry is empty. Tests are recorded by the case runner and the state core; this panel does not create them.'))
      const all = testRowsOf(data, filter)
      const rows = sortTestRows(all, sort.id, sort.dir)
      const attention = all.filter((row) => (TEST_STATUS_RANK[row.status] ?? 5) <= 1).length
      const toggle = (id) => setSort((previous) => previous.id === id
        ? { id, dir: previous.dir === 'asc' ? 'desc' : 'asc' }
        : { id, dir: id === 'updated' ? 'desc' : 'asc' })
      const head = (id, label) => h('th', {
        scope: 'col',
        className: 'ps-th-' + id + (id === 'updated' ? ' ps-col-updated' : ''),
        'aria-sort': sort.id === id ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none',
      }, h('button', {
        type: 'button',
        className: 'ps-sorthead' + (sort.id === id ? ' on' : ''),
        onClick: () => toggle(id),
        title: sort.id === id
          ? `Sorted by ${label.toLowerCase()}, ${sort.dir === 'asc' ? 'ascending' : 'descending'}; press to reverse`
          : `Sort by ${label.toLowerCase()}`,
      }, label, h('span', { className: 'ps-sortmark', 'aria-hidden': 'true' }, sort.id === id ? (sort.dir === 'asc' ? '↑' : '↓') : '↕')))
      const count = filter === null ? 'tests' : `tests linked to ${filter}`
      return h('div', null,
        h('div', { className: 'ps-topline' },
          h('p', { className: 'ps-kicker' }, 'Tests'),
          h('p', { className: 'ps-meta' }, `${all.length} ${count}`, attention > 0 ? h('b', { className: 'ps-attention', style: { marginLeft: 6, color: 'var(--ps-bad)' } }, `${attention} need attention`) : null),
        ),
        rows.length === 0
          ? h('p', { className: 'ps-empty' }, `No test is linked to ${String(filter)}. That is a traceability gap, not an empty registry: clear the filter to see every test.`)
          : h('div', { className: 'ps-tablewrap' }, h('table', { className: 'ps-table ps-tests' },
              h('thead', null, h('tr', null,
                head('test', 'Test'),
                head('requirement', 'Requirement'),
                head('status', 'Status'),
                head('updated', 'Updated'),
                h('th', { scope: 'col', className: 'ps-th-action' }, h('span', { className: 'ps-visually-hidden' }, 'Edit')),
              )),
              h('tbody', null, rows.map((row) => h('tr', {
                key: row.id,
                tabIndex: 0,
                onClick: () => onOpenTest(row.id),
                onKeyDown: (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenTest(row.id) } },
                'aria-label': `${row.id}: ${row.title}, ${row.status || 'status not recorded'}${row.reqId === '' ? '' : `, requirement ${row.reqId}`}`,
              },
                h('td', null,
                  h('div', { className: 'ps-cellchips' }, h(TypeChip, { kind: 'test', id: row.id, static: true })),
                  h('div', { style: { marginTop: 3, fontWeight: 600 } }, row.title),
                  row.command === '' ? null : h('div', { className: 'ps-meta ps-command', title: row.testPath }, h('code', null, row.command)),
                  row.author === '' ? null : h('div', { className: 'ps-meta' }, 'Author: ' + row.author),
                ),
                h('td', null, row.reqId === '' ? h(Gap, { static: true }, 'no requirement') : h(TypeChip, { kind: 'req', id: row.reqId, onClick: (event) => { event.stopPropagation(); onSelectReq(row.reqId) } })),
                h('td', null, h(Status, { status: row.status })),
                h('td', { className: 'ps-updated ps-col-updated', title: row.updatedAt === '' ? 'No updatedAt in the projection' : row.updatedAt }, relativeLabel(row.updatedAt)),
                h('td', { className: 'ps-rowaction' },
                  typeof onEditTest === 'function'
                    ? h('button', {
                        type: 'button',
                        className: 'ps-btn small',
                        onClick: (event) => { event.stopPropagation(); onEditTest(row.id) },
                        'aria-label': `Edit ${row.id}`,
                        title: 'Open this TEST in the edit form (writes through the state core)',
                      }, 'Edit')
                    : null,
                ),
              ))),
            )),
      )
    }
    /* ---------- map mode ---------- */

    /**
     * Design map = the page editor (v2 P2). The editor lives here because the state panel has a
     * control that opens it and the designmap package no longer registers a main slot. The page
     * file is the only store: the editor lists designmap/pages, opens one scene, and writes that
     * scene back through the designmap command (pages | page | save | tidy-page | render-page).
     */
    function MapMode({ remote, sessionId }) {
      const host = useMemo(
        () => (createDesignmapHost === undefined || typeof createDesignmapHost !== 'function'
          ? null
          : createDesignmapHost({ remote, sessionId })),
        [remote, sessionId],
      )
      if (PageEditor === undefined) {
        return h('div', null,
          h('p', { className: 'ps-kicker' }, 'Design map'),
          h(Empty, { title: 'The page editor is not available' },
            h('p', null, 'The installed @cc/dsh-designmap client does not export PageEditor. Update the designmap plugin to the v2 build.')),
        )
      }
      if (host === null) {
        return h('div', null,
          h('p', { className: 'ps-kicker' }, 'Design map'),
          h('p', { className: 'ps-empty' }, 'Open a conversation to load the design map.'),
        )
      }
      return h('div', { className: 'ps-mapstage', 'data-designmap-page-editor': 'true' }, h(PageEditor, { host }))
    }

    /**
     * The generated plan view (state/views/plan.md), read once per panel session.
     *
     * The view is written by regenerateViews() from docs/analysis/*.json and the journal; the
     * panel parses its tables and its bullet list and renders them. Nothing here writes, polls or
     * re-reads on a tab switch: the parsed object lives in the panel, so opening Plan again costs
     * no request (REQ-309).
     */
    /* ---------- plan: the machine plan the core emits, drawn and never rebuilt ---------- */

    /**
     * ONE PLAN LINE FROM THE PROJECTION ALONE: what the row draws when the analysis records are
     * not loaded. Evidence stays null - the projection's evidence names cases, not the last run -
     * and the proof word comes from the projection's own state, so the row never claims a run the
     * file did not measure.
     */
    function planRequirementRow(initiative, requirement) {
      const status = String(requirement?.status ?? 'unverified')
      const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
      return {
        key: String(initiative?.id ?? '') + '#' + String(requirement?.id ?? ''),
        id: String(requirement?.id ?? ''),
        initiative: String(initiative?.id ?? ''),
        title: String(requirement?.title ?? requirement?.id ?? ''),
        status,
        tier: String(requirement?.tier ?? '') === '' ? 'normal' : String(requirement.tier),
        // null IS "THE PLAN DOES NOT KNOW", not "no debt": the file says so itself.
        debt: requirement?.debt === true ? true : requirement?.debt === false ? false : null,
        reqId: typeof requirement?.reqId === 'string' && requirement.reqId !== '' ? requirement.reqId : null,
        criteria: Number.isInteger(requirement?.criteria) ? requirement.criteria : 0,
        covered: Array.isArray(evidence?.coveredCriterionIds) ? evidence.coveredCriterionIds.map(String) : [],
        evidence: null,
        // THE TASK THE CORE TRACED for this requirement, or null when none is open.
        workingTask: requirement?.workingTask !== null && typeof requirement?.workingTask === 'object' ? requirement.workingTask : null,
        // A deferred, withdrawn or superseded line keeps the word the status owns.
        proofLabel: status === 'deferred' || status === 'withdrawn' || status === 'superseded' ? undefined : planProofLabel(requirement),
        deferral: status === 'deferred' ? { reason: '', expiresAt: typeof requirement?.expiresAt === 'string' ? requirement.expiresAt : '', ownerQuote: '' } : null,
        source: undefined,
      }
    }

    /** The proof word of a projection line: the file's own evidence state, never an invented run. */
    function planProofLabel(requirement) {
      const evidence = requirement?.evidence !== null && typeof requirement?.evidence === 'object' ? requirement.evidence : null
      const state = String(evidence?.state ?? 'none')
      const failed = Array.isArray(evidence?.failed) ? evidence.failed.map((entry) => String(entry?.id ?? entry)) : []
      const verified = Array.isArray(evidence?.verified) ? evidence.verified.map(String) : []
      if (state === 'standing') return 'Evidence holds · cases: ' + verified.length
      if (state === 'failed') return 'Evidence lost: ' + (failed.length === 0 ? 'case not named' : failed.slice(0, 3).join(', ') + (failed.length > 3 ? ' +' + (failed.length - 3) : ''))
      return 'No evidence'
    }

    /**
     * The reference to the human plan. The panel has no file viewer of its own, so the link is a
     * fold that reads state/views/plan.md once, when the owner opens it: the screen that says
     * "not measured" must still lead to the plan the core did write.
     */
    function PlanMdLink({ remote, sessionId }) {
      const [read, setRead] = useState({ phase: 'idle' })
      const open = () => {
        if (read.phase !== 'idle') return
        setRead({ phase: 'loading' })
        readText(remote, sessionId, PLAN_MD_PATH).then(
          (result) => setRead(result.ok === true
            ? { phase: 'ready', text: result.text }
            : { phase: 'unavailable', message: String(result.message ?? result.code ?? 'plan.md was not read') }),
          (error) => setRead({ phase: 'unavailable', message: errorText(error) }),
        )
      }
      return h('details', { className: 'ps-fold ps-planmd', onToggle: (event) => { if (event?.currentTarget?.open === true) open() } },
        h('summary', null, PLAN_MD_PATH),
        read.phase === 'loading' ? h('p', { className: 'ps-empty' }, 'Reading ' + PLAN_MD_PATH + '…') : null,
        read.phase === 'unavailable' ? h('p', { className: 'ps-empty' }, String(read.message)) : null,
        read.phase === 'ready' ? h('pre', { className: 'ps-pre', tabIndex: 0 }, String(read.text)) : null,
      )
    }

    /**
     * THE PLAN SCREEN DRAWS `state/views/plan.json` (ARCH-PANEL-PLAN-1). The core owns the
     * derivation - initiatives in plan.md's order, the owner's groups with their labels, the
     * counters, the nearest deferral, the open tasks, the decisions, the drafts and the archive -
     * and this screen draws it. No group test lives here, so the two cannot disagree about which
     * requirement is a decision and which is left over.
     *
     * WHAT THE SCREEN STILL OWNS: the order of the initiative list, the group filter and the
     * requirement expansion. A line whose analysis record is loaded expands into that record's
     * editor; a line the projection carries alone draws its own fields and says so.
     */
    /**
     * THE SIX GROUPS THE CORE WRITES HAVE STABLE IDS, so the panel names them in its own
     * language (the owner's rule: the interface is English, the record's text is the record's).
     * Any other group keeps the projection's own label, so a group the core adds still appears
     * under the name it was given instead of vanishing or being re-christened here.
     */
    const PLAN_GROUP_WORD = {
      decision: 'Needs a decision',
      deferred: 'Deferred',
      proven: 'Proven',
      closed: 'Removed or replaced',
      backlog: 'Backlog',
      remaining: 'Remaining',
    }

    function planGroupWord(group) {
      const id = String(group?.id ?? '')
      return PLAN_GROUP_WORD[id] ?? String(group?.label ?? id)
    }

    function PlanMode({ plan, rows, data, expandedKey, coverage, busy, notice, remote, sessionId, onToggle, onClose, onSave, onIntake, onStartWork, onConfirmDraft, onOpenRequirement, onFilter }) {
      const [openInitiative, setOpenInitiative] = useState(null)
      const [sort, setSort] = useState('stage')
      const [groupFilter, setGroupFilter] = useState(null)
      // THE RECORD BEHIND A PLAN LINE, by the key the projection uses for the same pair.
      const recordRows = useMemo(() => new Map((Array.isArray(rows) ? rows : []).map((row) => [row.key, row])), [rows])
      if (plan.phase === 'idle' || plan.phase === 'loading') {
        return h('div', { className: 'ps-plan' },
          h('p', { className: 'ps-kicker' }, 'Plan'),
          h('p', { className: 'ps-loading' }, 'Reading ' + PLAN_PATH + '…'))
      }
      // NOT MEASURED IS A STATE OF ITS OWN. A missing, incomplete or older-schema plan is never
      // drawn as an empty plan and never rebuilt here: the screen names the reason and points at
      // the human plan the core did write.
      if (plan.phase !== 'ready' && plan.phase !== 'refreshing') {
        return h('div', { className: 'ps-plan' },
          h('p', { className: 'ps-kicker' }, 'Plan'),
          h('h2', { className: 'ps-planh' }, 'Plan not measured'),
          h('p', { className: 'ps-empty' }, 'Reason: ' + String(plan.message ?? plan.code ?? PLAN_PATH + ' was not read') + '.'),
          // THE HUMAN PLAN BESIDE IT: a fold that reads state/views/plan.md when opened. A block
          // element, so it stands on its own line and not inside a paragraph.
          h('p', { className: 'muted' }, 'Human plan:'),
          h(PlanMdLink, { remote, sessionId }),
          h('p', { className: 'muted' }, 'The panel does not build its own plan: the core computes the groups and the counters.'))
      }
      const value = plan.value
      const initiatives = Array.isArray(value.initiatives) ? value.initiatives : []
      const counts = value.counts !== null && typeof value.counts === 'object' ? value.counts : {}
      const decisions = Array.isArray(value.decisions) ? value.decisions : []
      const drafts = Array.isArray(value.drafts) ? value.drafts : []
      const archived = Array.isArray(value.archived) ? value.archived : []
      // A COUNTER THE FILE LEAVES NULL IS "NOT MEASURED". inDebt is null when the Analysis Record
      // is not mounted; printing 0 there would tell the owner that nothing owes proof.
      const numberWord = (number) => (typeof number === 'number' && Number.isFinite(number) ? String(number) : 'unknown')
      const requirementCount = (initiative) => Number(initiative?.counts?.requirements ?? 0)
      const confirmedCount = (initiative) => Number(initiative?.counts?.confirmed ?? 0)
      const progressOf = (initiative) => (requirementCount(initiative) === 0 ? 0 : confirmedCount(initiative) / requirementCount(initiative))
      const worstOf = (initiative) => {
        const own = initiative?.counts ?? {}
        if (Number(own.violated) > 0) return 0
        if (Number(own.unverified) > 0) return 1
        if (Number(own.deferred) > 0) return 2
        return 3
      }
      const ordered = [...initiatives].sort((left, right) => {
        if (sort === 'progress') return progressOf(left) - progressOf(right) || String(left.title).localeCompare(String(right.title))
        if (sort === 'title') return String(left.title).localeCompare(String(right.title))
        return worstOf(left) - worstOf(right) || progressOf(left) - progressOf(right) || String(left.title).localeCompare(String(right.title))
      })
      const selected = ordered.find((initiative) => String(initiative.id) === openInitiative) ?? ordered[0] ?? null
      // THE PLAN-WIDE GROUP COUNTS ARE TOTALS OF THE ROWS THE FILE LISTS, not a regrouping: the
      // file already put every requirement in exactly one group.
      const groupTotals = []
      for (const initiative of initiatives) {
        for (const group of Array.isArray(initiative?.groups) ? initiative.groups : []) {
          const id = String(group?.id ?? '')
          let entry = groupTotals.find((candidate) => candidate.id === id)
          if (entry === undefined) {
            entry = { id, label: planGroupWord(group), count: 0 }
            groupTotals.push(entry)
          }
          entry.count += Array.isArray(group?.requirements) ? group.requirements.length : 0
        }
      }
      const rowsIn = (group) => (Array.isArray(group?.requirements) ? group.requirements : [])
      const groups = selected === null ? [] : (Array.isArray(selected.groups) ? selected.groups : [])
      const shownGroups = groupFilter === null ? groups : groups.filter((group) => String(group.id) === groupFilter)
      const visibleRows = shownGroups.reduce((sum, group) => sum + rowsIn(group).length, 0)
      const decisionsOf = (initiative) => decisions.filter((decision) => String(decision?.initiative ?? '') === String(initiative.id))
      const nearest = counts.nearestDeferral !== null && typeof counts.nearestDeferral === 'object' ? counts.nearestDeferral : null
      const sortModes = [['stage', 'by stage'], ['progress', 'by progress'], ['title', 'by title']]
      return h('div', { className: 'ps-plan' },
        // THE SAME TOP LINE AS REQUIREMENTS AND TESTS: the title on the left, what the screen
        // measures on the right, one baseline and one set of paddings.
        h('div', { className: 'ps-topline' },
          h('p', { className: 'ps-kicker' }, 'Plan'),
          h('p', { className: 'ps-plancounts' },
            'Requirements: ' + numberWord(groupTotals.reduce((sum, group) => sum + group.count, 0)) +
            groupTotals.map((group) => ' · ' + String(group.count) + ' ' + planGroupWord(group)).join('')),
        ),
        h(RequirementNotice, { notice, cardOpen: expandedKey !== null }),
        drafts.length === 0 ? null : h('p', { className: 'muted' }, 'Drafts: ' + drafts.map((draft) => String(draft.id) + ' — ' + String(draft.text ?? '')).join('; ')),
        archived.length === 0 ? null : h('p', { className: 'muted' }, 'Auto-archive: ' + archived.map((entry) => String(entry.id) + ' — ' + (String(entry.reason ?? '') || String(entry.archivedAt ?? ''))).join('; ')),
        h('h2', { className: 'ps-planh' }, 'Work plan'),
        h('p', { className: 'muted' }, nearest === null
          ? 'Next deferral: none'
          : 'Next deferral: ' + dateRu(nearest.expiresAt) + ' · ' + String(nearest.initiative) + '#' + String(nearest.requirementId)),
        h('div', { className: 'ps-stages' },
          groupTotals.map((group) => h('button', {
            type: 'button',
            key: group.id,
            className: 'ps-stagecount' + (groupFilter === group.id ? ' on' : '') + (group.id === 'decision' ? ' ps-stagecount-broken' : ''),
            'aria-pressed': groupFilter === group.id,
            onClick: () => setGroupFilter(groupFilter === group.id ? null : group.id),
          // The label keeps its own case: "2 needs a decision" read as a fragment, not a count.
          }, h('b', null, String(group.count)), ' ' + planGroupWord(group))),
        ),
        h('div', { className: 'ps-crumbs' },
          h('button', { type: 'button', className: 'ps-btn small', onClick: () => setOpenInitiative(null), disabled: selected === null }, 'All initiatives (' + initiatives.length + ')'),
          selected === null ? null : h('span', { 'aria-hidden': 'true' }, '›'),
          selected === null ? null : h('span', { className: 'ps-crumb-current' }, String(selected.title ?? selected.id)),
        ),
        h('div', { className: 'ps-sortbar', role: 'group', 'aria-label': 'Initiative order' },
          sortModes.map(([id, label]) => h('button', {
            key: id,
            type: 'button',
            className: 'ps-sortbtn' + (sort === id ? ' on' : ''),
            'aria-pressed': sort === id,
            onClick: () => setSort(id),
          }, label)),
        ),
        initiatives.length === 0
          ? h(Empty, { title: 'The machine plan has no initiative' }, h('p', null, PLAN_PATH + ' names no initiative; the panel adds nothing of its own.'))
          : h('div', { className: 'ps-navframe' },
              h('div', { className: 'ps-navpane' },
                h('div', { className: 'ps-navlist' }, ordered.map((initiative) => h('button', {
                  key: String(initiative.id),
                  type: 'button',
                  className: 'ps-navitem' + (selected !== null && String(selected.id) === String(initiative.id) ? ' sel' : ''),
                  'aria-pressed': selected !== null && String(selected.id) === String(initiative.id),
                  onClick: () => { setOpenInitiative(String(initiative.id)); setGroupFilter(null) },
                },
                h('span', { className: 'ps-navtitle' }, String(initiative.title ?? initiative.id)),
                h('span', { className: 'ps-navmeta' },
                  h('span', { className: 'ps-navstage' }, String(initiative.id)),
                  h('span', { className: 'ps-navbar' }, h('i', { style: { width: Math.round(progressOf(initiative) * 100) + '%' } })),
                  h('span', { className: 'ps-navcount' }, confirmedCount(initiative) + '/' + requirementCount(initiative)),
                )))),
              ),
              h('div', { className: 'ps-planbody' },
                selected === null
                  ? h('p', { className: 'ps-empty' }, 'No initiative to show.')
                  : h('div', null,
                      h('h3', { className: 'ps-planbody-h' }, String(selected.title ?? selected.id)),
                      h('div', { className: 'ps-bodyhead' },
                        h('code', { className: 'ps-iid' }, String(selected.id)),
                        h('span', { className: 'ps-count' }, h('b', null, String(Array.isArray(selected.openTasks) ? selected.openTasks.length : 0)), ' open tasks'),
                        h('span', { className: 'ps-count' }, h('b', null, String(decisionsOf(selected).length)), ' decisions'),
                      ),
                      h('h4', null, 'Requirements (' + visibleRows + ')'),
                      visibleRows === 0
                        ? h('p', { className: 'ps-empty' }, requirementCount(selected) === 0 ? 'This initiative has no requirement yet.' : 'No requirement in this group.')
                        : shownGroups.filter((group) => rowsIn(group).length > 0).map((group) => h('section', { className: 'ps-plansec', key: String(group.id) },
                            h('h3', null, planGroupWord(group) + ' · ' + rowsIn(group).length),
                            h('ul', { className: 'ps-reqlist' }, rowsIn(group).map((requirement) => {
                              const key = String(selected.id) + '#' + String(requirement.id)
                              const recordRow = recordRows.get(key) ?? null
                              return h(RequirementRow, {
                                key,
                                row: recordRow === null ? planRequirementRow(selected, requirement) : recordRow,
                                data,
                                task: recordRow === null && requirement?.workingTask !== null && typeof requirement?.workingTask === 'object' ? requirement.workingTask : undefined,
                                selected: expandedKey === key,
                                onToggle,
                                editor: expandedKey !== key
                                  ? null
                                  : (recordRow === null
                                    ? h('p', { className: 'ps-empty' }, 'The analysis record is not loaded: expanding edits the record, while the row above is read from ' + PLAN_PATH + '.')
                                    : h(RequirementCard, {
                                        row: recordRow,
                                        coverage,
                                        busy,
                                        notice,
                                        remote,
                                        sessionId,
                                        onClose: () => onClose(key),
                                        onSave,
                                        onIntake,
                                        onStartWork,
                                        onConfirmDraft,
                                        onOpenRequirement,
                                        onFilter,
                                      })),
                              })
                            })),
                          )),
                      h('details', { className: 'ps-fold' },
                        h('summary', null, 'Open tasks (' + (Array.isArray(selected.openTasks) ? selected.openTasks.length : 0) + ')'),
                        Array.isArray(selected.openTasks) && selected.openTasks.length > 0
                          ? h('ul', { className: 'ps-planlist' }, selected.openTasks.map((task) => h('li', { key: String(task.id) },
                              h('code', null, String(task.id)), ' ', h('span', null, String(task.title ?? '')), ' ', h(Status, { status: task.status }))))
                          : h('p', { className: 'ps-empty' }, 'This initiative has no open task.'),
                      ),
                      h('details', { className: 'ps-fold' },
                        h('summary', null, 'Decisions (' + decisionsOf(selected).length + ')'),
                        decisionsOf(selected).length === 0
                          ? h('p', { className: 'ps-empty' }, 'No decision names this initiative.')
                          : h('ul', { className: 'ps-planlist' }, decisionsOf(selected).map((decision, index) => h('li', { key: String(decision?.id ?? index) },
                              h('code', null, String(decision?.id ?? '')), ' ', h('span', null, String(decision?.title ?? '')), h('span', { className: 'ps-meta' }, ' · ' + String(decision?.status ?? ''))))),
                      ),
                    ),
              ),
            ),
      )
    }

    const DRIFT_WORD = { 'in-sync': 'In sync', behind: 'Behind', unknown: 'Not measured' }

    function driftWordOf(drift) {
      const status = drift !== null && typeof drift === 'object' ? String(drift.status ?? 'unknown') : 'unknown'
      return DRIFT_WORD[status] ?? 'Not measured'
    }

    /** The drift count as a number, or null when the comparison was never measured (never 0). */
    function driftCountOf(drift) {
      if (drift === null || typeof drift !== 'object') return null
      if (drift.status !== 'in-sync' && drift.status !== 'behind') return null
      return Number.isInteger(drift.count) ? drift.count : null
    }

    /**
     * The build-drift SECTION in the left column: status, count, changes, running and installed,
     * read from index.drift and never recomputed. Missing data is "not measured" with count
     * null, not zero. The header keeps the one-word build state; this section is the detail.
     */
    /** Byte size of the text the workspace read returned; not a filesystem stat, so say so. */
    function docsSize(bytes) {
      if (!Number.isInteger(bytes) || bytes < 0) return 'size not measured'
      if (bytes < 1024) return bytes + ' B'
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
      return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    }

    /**
     * THE LIVE DOCUMENT REGISTRY, read-only. state/views/docs.json is the source; the panel
     * reads each document once for its size and content. A missing or incomplete registry is
     * "not measured", never an empty list that would read as "no documents".
     */
    /** One open document: read-only text, or the named reason the read was refused. */
    function DocsDocument({ row, onClose }) {
      return h('section', {
        className: 'ps-docview',
        'aria-label': 'Document ' + String(row.path ?? ''),
        tabIndex: -1,
        onKeyDown: (event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose() } },
      },
        h('div', { className: 'ps-docview-head' },
          h('h3', null, String(row.path ?? 'path not recorded')),
          h('button', { type: 'button', className: 'ps-btn small', onClick: onClose }, 'Close')),
        row.readError !== null && row.readError !== undefined
          ? h(Alert, { code: row.readError.code }, 'Document not opened: ' + String(row.readError.message ?? 'reason not recorded'))
          : row.content === null || row.content === undefined
            ? h('p', { className: 'ps-empty' }, 'The content was not read: no reason was recorded.')
            : h('pre', { className: 'ps-docpre' }, row.content),
      )
    }

    function DocsMode({ docs }) {
      const [selected, setSelected] = useState(null)
      const returnRef = useRef(null)
      const close = () => {
        const element = returnRef.current
        setSelected(null)
        if (element !== null && typeof element.focus === 'function') element.focus()
      }
      if (docs.phase === 'loading' || docs.phase === 'idle') {
        return h('div', { className: 'ps-docs' },
          h('p', { className: 'ps-kicker' }, 'Documents'),
          h('p', { className: 'ps-loading' }, 'Reading ' + DOCS_PATH + '…'))
      }
      if (docs.phase !== 'ready' && docs.phase !== 'refreshing') {
        return h('div', { className: 'ps-docs' },
          h('p', { className: 'ps-kicker' }, 'Documents'),
          h('h2', { className: 'ps-planh' }, 'Registry not measured'),
          h('p', { className: 'ps-empty', role: 'status' }, 'Not measured — ' + String(docs.message ?? docs.code ?? DOCS_PATH + ' was not read') + '.'),
          h('p', { className: 'ps-meta' }, 'The panel does not invent a list: until the registry is read there is no document to show.'))
      }
      const rows = Array.isArray(docs.rows) ? docs.rows : []
      return h('div', { className: 'ps-docs' },
        h('p', { className: 'ps-kicker' }, 'Documents'),
        h('h2', { className: 'ps-planh' }, 'Live documents'),
        h('p', { className: 'ps-meta' }, 'Registry ' + DOCS_PATH + (docs.generatedAt ? ' · ' + dateTimeRu(docs.generatedAt) : '') + ' · ' + rows.length + (rows.length === 1 ? ' document' : ' documents')),
        docs.problems !== undefined && Array.isArray(docs.problems) && docs.problems.length > 0
          ? h('p', { className: 'ps-warnline', role: 'status' }, 'Registry problems: ' + String(docs.problems.length))
          : null,
        rows.length === 0
          ? h('p', { className: 'ps-empty' }, 'The registry is read but names no document.')
          : h('ul', { className: 'ps-doclist' }, rows.map((row, at) => h('li', { key: String(row.path ?? at) + '|' + at },
              h('button', {
                type: 'button',
                className: 'ps-docrow' + (selected !== null && selected.path === row.path ? ' sel' : ''),
                'aria-expanded': selected !== null && selected.path === row.path ? 'true' : 'false',
                onClick: (event) => { returnRef.current = event.currentTarget; setSelected(row) },
              },
                h('code', { className: 'ps-docpath' }, String(row.path ?? 'path not recorded')),
                h('span', { className: 'ps-docdate' }, row.reviewed ? 'reviewed ' + dateRu(row.reviewed) : 'review date not recorded'),
                h('span', { className: 'ps-docsize' }, docsSize(row.size)),
                row.stale ? h('span', { className: 'ps-docstale', title: String(row.stale) }, 'stale') : null,
              )))),
        selected === null ? null : h(DocsDocument, { row: selected, onClose: close }))
    }

    function buildLineOf(drift) {
      const status = String(drift?.status ?? 'unknown')
      if (status === 'in-sync') return 'Build: in sync'
      if (status === 'behind') {
        const count = driftCountOf(drift)
        return 'Build: behind' + (count === null ? '' : ' (' + count + ')')
      }
      return 'Build: not measured'
    }

    /**
     * DOES THE BUILD LINE HAVE NEWS? A projection that measured the running server against what
     * is installed answers behind or in-sync; anything else was not measured. The header shows
     * the line only when it is measured AND not in sync, so a healthy install carries no badge.
     */
    function driftNeedsAttention(drift) {
      if (drift === null || drift === undefined || typeof drift !== 'object') return false
      const status = String(drift.status ?? '')
      return status !== '' && status !== 'in-sync'
    }
    function EvidenceBlock({ text }) {
      if (typeof text !== 'string' || text.trim() === '') return null
      const lines = text.split('\n')
      return h('pre', { className: 'ps-pre' }, lines.map((line, index) => {
        const trimmed = line.trimStart()
        const tone = /^RED\b/i.test(trimmed) ? 'red' : /^GREEN\b/i.test(trimmed) ? 'green' : /^(exit|evidence|run)\b/i.test(trimmed) ? 'dim' : null
        return h('span', { key: index, className: tone ?? undefined }, `${line}${index < lines.length - 1 ? '\n' : ''}`)
      }))
    }

    function EntityLinks({ kind, id, filter, data, analysisLinks, node, onOpenEntity, onOpenRequirement, onOpenMode, onCloseFilter }) {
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
    function TaskSpecifics({ fm, sessionsById = {}, onOpenSession }) {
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
    function EntityEditor({ entity, kind, busy, notice, onSave, onRelease }) {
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
            fm.analysisRef === undefined ? null : h('dd', null, `${String(fm.analysisRef.initiative ?? '')} / ${String(fm.analysisRef.requirementId ?? '')}`),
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

    function Drawer({ drawer, data, analysisLinks, filter, onClose, onOpenEntity, onOpenRequirement, onOpenRequirementCard, onOpenMode, onClearFilter, tab, setTab, sessionsById = {}, onOpenSession, onChangeStatus, statusBusy, onSaveEntity, onReleaseField, entityBusy, entityNotice }) {
      const closeRef = useRef(null)
      const isNode = drawer.kind === 'node'
      // A REQ IS NOT EDITED HERE ANY MORE. Its status, weight, criteria and evidence are owned
      // by the analysis record; the drawer opens the requirement card, which writes through the
      // analysis service (DEC-PANEL-1). TASK and TEST keep their state-core Edit tab.
      const editable = !isNode && (drawer.kind === 'task' || drawer.kind === 'test')
      const entity = isNode ? null : data.entities.get(drawer.id)
      const fm = entity?.frontmatter ?? {}
      const node = drawer.node ?? null
      const title = isNode ? (node?.label || node?.id || drawer.id) : titleOf(entity, drawer.id)
      // A REQ's status comes from the analysis record (via analysisRef); `fm.status` is the
      // register's proposed/done and must not be shown as the requirement's status.
      const status = isNode ? null : drawer.kind === 'req' ? analysisStatusOf(data, fm.analysisRef ?? fm) : (fm.status ?? null)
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
      const indexRow = isNode ? null : drawer.kind === 'task'
        ? data.index.tasks.find((row) => row.id === drawer.id)
        : drawer.kind === 'test'
          ? data.index.tests.find((row) => row.id === drawer.id)
          : drawer.kind === 'req'
            ? data.index.reqs.find((row) => row.id === drawer.id)
            : null
      // A TASK is linked through `reqId` OR `reqIds` (a batch); reading only the first made a
      // two-requirement task say "no requirement" here while the board showed both.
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
            ? h(EntityEditor, {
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
                      ? h(TaskSpecifics, { fm, sessionsById, onOpenSession })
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
                      ? h('p', { className: 'muted', style: { marginTop: 6 } }, `Analysis: ${String(fm.analysisRef.initiative ?? '')} / ${String(fm.analysisRef.requirementId ?? '')}`)
                      : null,
                    entity?.error !== undefined ? h('p', { className: 'muted' }, `The entity file could not be read (${entity.error}); the index row is shown.`) : null,
                  ),
                  entity !== null && typeof entity.body === 'string' && entity.body !== ''
                    ? h('div', { className: 'ps-sec' },
                        h('h3', null, drawer.kind === 'test' ? 'Recorded evidence' : (drawer.kind === 'task' ? 'Objective' : 'Body')),
                        drawer.kind === 'test'
                          ? h(EvidenceBlock, { text: entity.body })
                          : h('pre', { className: 'ps-pre' }, entity.body),
                      )
                    : drawer.kind === 'test'
                      ? h('div', { className: 'ps-sec' }, h('h3', null, 'Recorded evidence'), h('p', { className: 'muted' }, h(Gap, { static: true }, 'no red→green pair recorded'), ' A green result without a red run is not evidence; the state core refuses closure with `evidence_required`.'))
                      : null,
                  updatedAt !== null
                    ? h('p', { className: 'ps-meta', title: `updated ${updatedAt}${fm.createdAt === undefined ? '' : ` · created ${String(fm.createdAt)}`}` }, `Updated ${relativeLabel(updatedAt)}${fm.createdAt === undefined ? '' : ` · created ${relativeLabel(fm.createdAt)}`}`)
                    : null,
                ),
        ),
      )
    }

    /* ---------- page ---------- */

    function sessionsOfWorkspace(workspace) {
      return Array.isArray(workspace?.sessionIds) ? workspace.sessionIds.filter((id) => typeof id === 'string' && id !== '') : []
    }

    function pickSession(workspaces, sessionsById) {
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

    function BackIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M14.5 5.5 8 12l6.5 6.5', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      )
    }

    function SidebarToggleIcon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' },
        h('rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2, stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M9.5 4.5v15', stroke: 'currentColor', strokeWidth: 1.6 }),
        h('path', { d: 'M6 9.5h1.5M6 12h1.5M6 14.5h1.5', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
      )
    }

    function RightColumnIcon({ size = 16 }) {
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
    function applyTaskStatus(data, taskId, status, written = null) {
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
    function ProjectStatePage(props) {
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
          h('h1', { className: 'ps-title' }, 'Project state'),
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
    function PanelTrigger({ layout, sessionId, remote, useSessions }) {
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

    return {
      inject: ['slots', 'remote', 'remote.workspaceFiles', 'remote.commands', 'uiWorkspace', 'layout'],
      // The pure count/sort helpers, so the test can exercise what the UI calls instead of a copy.
      __test: {
        statusRank, sortTasks, taskCounts, activeSubagents, taskRow, chatRootOf, taskSessions, progressLabelOf, parseEntityText, TaskListTable, TaskCard,
        loadWorkspace, loadEntity, relativeLabel, durationLabel,
        // THE ROW'S CURRENT RUN (OV-4): the state, the duration label and the tooltip behind it.
        runOfSessions, runLabel, runTitle,
        requirementIdsOf, TASK_STATUS_CHOICES, taskStatusRequest, parseTaskboardReply, changeTaskStatus, runTaskboard,
        isChoreTask,
        // THE REQUIREMENT MODEL AND ITS ONE WRITE. A test proves the row the analysis record
        // produces, the owner's edit each control builds, and that the write is one /analysis
        // upsert with the record's revision - not a /state edit of the mirror.
        analysisRequirementRows, filterRequirementRows, requirementOwnerNeed, analysisStatusOf,
        RequirementsMode, RequirementRow, RequirementCard, PlanMode, buildLineOf,
        // THE PLAN IS READ, NOT DERIVED: the validator, the line the projection alone draws and
        // the human-plan reference. There is no group rule in this file to test.
        validatePlan, planRequirementRow, planProofLabel, PlanMdLink, PLAN_PATH, PLAN_MD_PATH,
        // THE BADGE'S PROJECTION: the validator, the two number maps and the file it polls.
        validateCounters, badgeCountsOfCounters, badgeCountsOfIndex, COUNTERS_PATH, PanelTrigger,
        REQUIREMENT_STATUS_FILTERS, REQUIREMENT_TIER_FILTERS, filterRequirementRows,
        requirementEditChanges, requirementsAfterEdit, editAnalysisRequirement, runAnalysisCommand, parseAnalysisReply,
        intakeDraftRequest, intakeConfirmRequest, taskStartRequest, startRequirementWork,
        DocsMode, DocsDocument, docsSize, DOCS_PATH,
        requirementCriteriaOf, requirementEvidenceOf, requirementCoverageOf, coverageReasonOf, RequirementEvidence,
        requirementStatusOf, requirementStatusWord, requirementTierWord, requirementProofState,
        driftWordOf, driftCountOf, deferralOverdue, shortValue,
        // The hand-edit surface of TASK and TEST: what the Edit tab builds and what it sends.
        EDIT_FIELDS, EDIT_STATUS_CHOICES, initialDraft, buildEditPatch, parseStateReply, editStateEntity, runStateCommand,
        applyTaskStatus, STATE_CHANGED_EVENT,
      },
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          inject: () => ({ remote: ctx.remote, layout: ctx.layout, uiWorkspace: ctx.uiWorkspace }),
        }, ProjectStatePage))
        ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
          name: 'conversation.session.header.actions',
          id: 'project-state',
          order: 15,
          inject: (sessionId) => ({ layout: ctx.layout, sessionId, remote: ctx.remote }),
        }, PanelTrigger))
      },
    }
  },
})
