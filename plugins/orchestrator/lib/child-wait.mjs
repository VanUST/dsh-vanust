/*
PURPOSE
  One bounded call that waits for a delegated task to finish (ARCH-WAIT-1 / REQ-344 R-1). The
  orchestrator used to read the board over and over after `delegate_task`; every poll was a full
  model step, and polling does not make the child faster (measured: ~20 steps in 30 seconds).
  `waitForTask` returns the task state and, when the work is finished, the child's result with its
  evidence - and on timeout it returns the CURRENT state without throwing (INV-WAIT-1). The caller
  owns the wait: its signal ends THIS call without stopping the child (REQ-355 R-1), and
  `deliverWaitMessage` hands the working child one message before the wait goes on (REQ-356 R-2).

INPUTS
  get(taskId) -> task | undefined   the taskboard row, read fresh on every tick
  list() -> task[]                   optional: the rows of this chat's board, read fresh on every tick; a
                                     status transition or a result appearing on ANY of them ends the wait
                                     and is named in `changed` (which task, from/to status, result appeared)
  timeoutMs                          the hard ceiling of the call (default 120 000 ms)
  pollMs                             how often the ledger is re-read while the child runs
  signal                             optional AbortSignal: the wait ends with the current state, the child keeps working

OUTPUTS
  waitForTask/taskOutcome: { taskId, state, timedOut, interrupted?, task, result?, evidence, children, waitedMs, polls, changed? }
  waitValue(outcome): the tool answer - a field with no value is ABSENT, never undefined (lossless JSON)
  deliverWaitMessage: the message the wait carries to the working child, and the note in the task history
  state: 'done', 'running', 'paused', 'missing'.

WHY A LOOP INSIDE THE CALL IS NOT THE POLLING THIS REMOVES
  The loop costs nothing: it re-reads the local ledger between sleeps. What was expensive was one
  model step per read. The model makes ONE call and gets the outcome.
*/

const SETTLED_TASK = new Set(['done', 'review', 'cancelled', 'blocked', 'failed', 'closed'])
const RUNNING_CHILD = new Set(['active', 'paused'])

/** What the ledger says about a task's linked children: entries, running ones, unknown ones. */
export function childSnapshot(task) {
  const linked = Array.isArray(task?.childSessionIds) ? task.childSessionIds.filter((id) => typeof id === 'string' && id !== '') : []
  const children = Array.isArray(task?.children) ? task.children : []
  const entries = linked.map((id) => {
    const entry = children.find((value) => value?.sessionId === id)
    return entry === undefined ? { sessionId: id, status: 'unknown' } : { sessionId: id, status: typeof entry.status === 'string' ? entry.status : 'unknown' }
  })
  return {
    linked,
    entries,
    running: entries.filter((entry) => RUNNING_CHILD.has(entry.status)),
    unknown: entries.filter((entry) => entry.status === 'unknown'),
  }
}

/** The task's current outcome, for the row read at this tick. */
export function taskOutcome(task) {
  if (task === undefined || task === null) {
    return { state: 'missing', status: 'missing', evidence: [], children: childSnapshot(undefined) }
  }
  const status = typeof task.status === 'string' ? task.status : 'unknown'
  const children = childSnapshot(task)
  const result = typeof task.resultSummary === 'string' && task.resultSummary !== ''
    ? task.resultSummary
    : (typeof task?.result?.summary === 'string' ? task.result.summary : undefined)
  // THE BOARD WRITES task.result.evidence; an older row may still carry resultEvidence. Read both,
  // so task_wait returns the closed task's evidence (named_wait_evidence_count is not zero).
  const evidenceSource = Array.isArray(task.resultEvidence)
    ? task.resultEvidence
    : (Array.isArray(task?.result?.evidence) ? task.result.evidence : [])
  const evidence = evidenceSource.filter((value) => typeof value === 'string')
  // LOSSLESS BY CONSTRUCTION: a result that does not exist is ABSENT, not present-and-undefined.
  // The harness takes a tool result as lossless JSON and rejects an undefined property.
  const base = { status, evidence, children, ...(result === undefined ? {} : { result }) }
  if (SETTLED_TASK.has(status)) return { state: 'done', ...base }
  if (status === 'paused') return { state: 'paused', ...base }
  // No linked child at all is the root's own inline work: nothing to wait for.
  if (children.linked.length === 0) return { state: 'done', ...base }
  if (children.running.length === 0 && children.unknown.length === 0) return { state: 'done', ...base }
  return { state: 'running', ...base }
}

const isAborted = (signal) => signal !== undefined && signal !== null && signal.aborted === true

/**
 * Sleeps at most `ms`, or returns as soon as `signal` aborts - so the call is not held for the
 * rest of a poll interval. The timer is this function's own and is cleared on an abort, so an
 * interrupted wait leaves no timer behind; the injected `sleep` stays the clock a test controls
 * when there is no signal.
 */
function sleepOrAbort(ms, signal, sleep) {
  if (signal === undefined || signal === null || typeof signal.addEventListener !== 'function') return sleep(ms)
  if (signal.aborted === true) return Promise.resolve()
  return new Promise((resolve) => {
    let timer
    const finish = () => {
      if (timer !== undefined) clearTimeout(timer)
      signal.removeEventListener('abort', finish)
      resolve()
    }
    timer = setTimeout(finish, ms)
    signal.addEventListener('abort', finish, { once: true })
    if (signal.aborted === true) finish()
  })
}

/**
 * Waits until the task is done, the timeout expires, or `signal` aborts; each of the three is a
 * state, not an error.
 *
 * AN ABORTED WAIT IS NOT A STOPPED CHILD. The signal belongs to the caller's call, so the answer is
 * the CURRENT state labelled `interrupted: true` and the child keeps working; only `task_stop` and
 * `task_cancel` stop a child.
 */
/** One board row as change detection sees it: its identity, status and result text. */
function boardRowSignature(task) {
  if (task === undefined || task === null) return null
  return {
    id: typeof task.id === 'string' ? task.id : '',
    status: typeof task.status === 'string' ? task.status : 'unknown',
    result: typeof task.resultSummary === 'string' && task.resultSummary !== ''
      ? task.resultSummary
      : (typeof task?.result?.summary === 'string' ? task.result.summary : ''),
  }
}

/** The board as the wait first saw it: task id -> its status and result text. */
function boardSnapshot(rows) {
  const snapshot = new Map()
  for (const row of Array.isArray(rows) ? rows : []) {
    const signature = boardRowSignature(row)
    if (signature !== null && signature.id !== '') snapshot.set(signature.id, signature)
  }
  return snapshot
}

/** What changed on the board since the snapshot: a task appeared, its status moved, or its result arrived. */
function boardChanges(snapshot, rows) {
  const changed = []
  for (const row of Array.isArray(rows) ? rows : []) {
    const now = boardRowSignature(row)
    if (now === null || now.id === '') continue
    const before = snapshot.get(now.id)
    if (before === undefined) {
      changed.push({ taskId: now.id, status: now.status, appeared: true })
      continue
    }
    const statusMoved = before.status !== now.status
    const resultAppeared = before.result === '' && now.result !== ''
    const resultChanged = before.result !== '' && before.result !== now.result
    if (!statusMoved && !resultAppeared && !resultChanged) continue
    changed.push({
      taskId: now.id,
      status: now.status,
      ...(statusMoved ? { statusFrom: before.status } : {}),
      ...(resultAppeared ? { resultAppeared: true } : {}),
      ...(resultChanged ? { resultChanged: true } : {}),
    })
  }
  return changed
}

export async function waitForTask({ get, list, taskId, timeoutMs = 120000, pollMs = 1000, now = Date.now, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), signal, save }) {
  const started = now()
  let polls = 0
  let snapshot = null
  // B3: the last state the wait itself saved is the fallback when the row later loses its result
  // (a vanished child is reconciled to blocked with no result). The answer must not turn work
  // that was already seen into "unknown".
  let lastSaved = null
  for (;;) {
    polls += 1
    const task = get(taskId)
    const outcome = taskOutcome(task)
    const waitedMs = now() - started
    const board = typeof list === 'function' ? (list() ?? []) : []
    if (snapshot === null) snapshot = boardSnapshot(board)
    const changed = boardChanges(snapshot, board)
    const result = outcome.result === undefined ? lastSaved?.result : outcome.result
    const evidence = outcome.evidence.length > 0 ? outcome.evidence : (lastSaved?.evidence ?? [])
    const base = { taskId, status: outcome.status, task: task ?? null, evidence, children: outcome.children, waitedMs, polls, ...(result === undefined ? {} : { result }), ...(changed.length > 0 ? { changed } : {}) }
    if (typeof save === 'function') {
      const snapshotValue = { taskId, status: outcome.status, state: outcome.state, task: task ?? null, evidence, children: outcome.children, ...(result === undefined ? {} : { result }), waitedMs, polls }
      lastSaved = { ...snapshotValue }
      try {
        await save(snapshotValue)
      } catch {
        // Saving the last state is best effort; the wait answer still carries it.
      }
    }
    if (outcome.state !== 'running') return { ...base, state: outcome.state, timedOut: false }
    if (changed.length > 0) return { ...base, state: outcome.state, timedOut: false }
    if (waitedMs >= timeoutMs) return { ...base, state: 'running', timedOut: true }
    if (isAborted(signal)) return { ...base, state: 'running', timedOut: false, interrupted: true }
    const remaining = Math.max(0, timeoutMs - waitedMs)
    await sleepOrAbort(Math.min(pollMs, remaining), signal, sleep)
  }
}

/**
 * What the `task_wait` TOOL answers: the bounded wait's outcome, shaped for the harness.
 *
 * WHY IT IS A SEPARATE SHAPE. The harness takes a tool result as lossless JSON and refuses a
 * property whose value is `undefined` ("returned invalid output: value is not lossless JSON",
 * observed twice in seq 1898-1900 and 2029-2030). So a field that has no value is left OUT:
 * `result` exists only when the task has one, `note` only on a timeout, and `interrupted` only when
 * the caller's signal ended the wait. The child sessions are flattened to `{sessionId, status}`
 * here, where the outcome keeps them linked.
 */
export function waitValue(outcome) {
  const children = outcome?.children ?? childSnapshot(undefined)
  const evidence = Array.isArray(outcome?.evidence) ? outcome.evidence : []
  const value = {
    taskId: outcome?.taskId,
    state: outcome?.state,
    timedOut: outcome?.timedOut === true,
    ...(outcome?.interrupted === true ? { interrupted: true } : {}),
    status: outcome?.status,
    waitedMs: outcome?.waitedMs,
    polls: outcome?.polls,
    children: children.linked.map((id) => {
      const entry = children.entries.find((value) => value.sessionId === id)
      return { sessionId: id, status: entry?.status ?? 'unknown' }
    }),
    ...(outcome?.result === undefined ? {} : { result: outcome.result }),
    evidence,
    ...(Array.isArray(outcome?.changed) && outcome.changed.length > 0 ? { changed: outcome.changed } : {}),
    ...(outcome?.timedOut === true ? { note: 'the task is still running; wait again or end the turn and let the child report arrive as an event' } : {}),
  }
  // ONE GUARANTEE, NOT A LIST OF FIELD RULES: whatever this shape carries, no property is
  // present with the value undefined. The harness's lossless-JSON check is the reason.
  return Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined))
}

/**
 * Delivers one message to the child that is working a task, then lets the wait go on (REQ-356 R-2).
 *
 * WHY IT IS HERE AND NOT IN THE TOOL. This is the second thing `task_wait` does, and the rule is
 * the same for every caller: the message goes to the child the LEDGER says is working (active or
 * paused) and never starts a new one. An empty message and a task without a working child are
 * named refusals, and a refusal sends nothing. `send` is the runtime's
 * `ctx.subagents.sendMessage`; `note` is the taskboard's `note` service method - the same writer
 * `task_note` uses - so the history has ONE path and the message is a timeline event, never the
 * task's result.
 *
 * @returns {Promise<{ok: true, sessionId: string, text: string} | {ok: false, code: string, sessionId?: string, delivered?: boolean, detail?: string}>}
 */
export async function deliverWaitMessage({ task, message, send, note }) {
  const text = typeof message === 'string' ? message.trim() : ''
  if (text === '') return { ok: false, code: 'message_required' }
  const running = childSnapshot(task).running
  if (running.length === 0) return { ok: false, code: 'no_running_child' }
  const sessionId = running[0].sessionId
  try {
    await send(sessionId, text)
  } catch (error) {
    // The child may settle between the ledger read and the send. Say the message did not arrive
    // instead of letting the wait report a delivery that did not happen.
    return { ok: false, code: 'message_not_delivered', sessionId, detail: error instanceof Error ? error.message : String(error) }
  }
  let noted
  try {
    noted = await note(sessionId, text)
  } catch (error) {
    return { ok: false, code: 'history_refused', sessionId, delivered: true, detail: error instanceof Error ? error.message : String(error) }
  }
  // THE MESSAGE IS IN THE CHILD AND THE HISTORY DID NOT TAKE IT: report that, not a delivery.
  if (noted?.ok === false) {
    return { ok: false, code: typeof noted.code === 'string' && noted.code !== '' ? noted.code : 'history_refused', sessionId, delivered: true }
  }
  return { ok: true, sessionId, text }
}

/**
 * The check that can fall: a run of board reads that bring no new result. `steps` is the turn's
 * tool calls in order; each step is `{ tool, newResult }`. Returns null when the longest run stays
 * within `limit`, or the refusal text naming the run.
 */
export function pollSeriesRefusal(steps, limit = 2) {
  const list = Array.isArray(steps) ? steps : []
  let run = 0
  let longest = 0
  let longestStart = -1
  let currentStart = -1
  list.forEach((step, index) => {
    const isPoll = step?.tool === 'task_list' || step?.tool === 'task_get' || step?.tool === 'taskboard'
    if (!isPoll || step?.newResult === true) {
      run = 0
      return
    }
    if (run === 0) currentStart = index
    run += 1
    if (run > longest) {
      longest = run
      longestStart = currentStart
    }
  })
  if (longest <= limit) return null
  return `poll_series: ${longest} board read(s) in a row without a new result (steps ${longestStart + 1}-${longestStart + longest}); after delegate_task wait with task_wait or end the turn - the child report arrives as an event`
}
