// Acceptance driver: the wait on a delegated task can be interrupted, and a message reaches the
// child that is working.
//
// Oracle: docs/analysis/child-wait-control.json — R-1 (REQ-355) and R-2 (REQ-356), CW-AC-1..4 and
// the owner's report ("task_wait нельзя принудительно прервать или дослать сообщение"): an
// interrupted wait answers at once with the current state, the child keeps working and its result
// is read later, a non-empty message goes to the working child and into the task history, and an
// empty message or a task without a working child is refused by name. The thresholds below come
// from that contract, not from the module: 30 s ceiling for the wait, 1 s for an interrupted answer,
// 0 sleeps for an already-aborted signal.
//
// Public input: waitForTask / waitValue / deliverWaitMessage, imported from the product module;
// the taskboard, the child sender and the history note are stubs that record their calls. Nothing
// here starts a server, starts a child session or writes the live home.
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const MODULE = join(ROOT, 'plugins', 'orchestrator', 'lib', 'child-wait.mjs')
const TIMEOUT_MS = 30000
const INTERRUPT_LIMIT_MS = 1000
const ABORT_AT_MS = 100

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 900) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

// ── the ledger stubs: a row that keeps being read, a child sender, a history note ─────────────
function board(initial) {
  const state = { task: initial, reads: 0 }
  return {
    state,
    get: () => { state.reads += 1; return state.task },
    set: (task) => { state.task = task },
  }
}
function sender() {
  const sent = []
  return { sent, send: async (sessionId, text) => { sent.push({ sessionId, text }) } }
}
function historian() {
  const notes = []
  return { notes, note: async (sessionId, text) => { notes.push({ sessionId, text }); return { ok: true } } }
}

const noUndefined = (value, path = '$') => {
  if (value === undefined) return path
  if (value === null || typeof value !== 'object') return null
  if (Array.isArray(value)) {
    for (let at = 0; at < value.length; at += 1) {
      const found = noUndefined(value[at], `${path}[${at}]`)
      if (found !== null) return found
    }
    return null
  }
  for (const [key, entry] of Object.entries(value)) {
    if (entry === undefined) return `${path}.${key}`
    const found = noUndefined(entry, `${path}.${key}`)
    if (found !== null) return found
  }
  return null
}

let waitForTask = null
let waitValue = null
let deliverWaitMessage = null
try {
  ;({ waitForTask, waitValue, deliverWaitMessage } = await import(pathToFileURL(MODULE).href))
} catch (error) {
  check('module-loads', false, `the wait control module is not there: ${error?.code ?? error?.message}`)
}

if (waitForTask !== null && deliverWaitMessage !== null) {
  const runningTask = {
    id: 'T-1',
    status: 'active',
    childSessionIds: ['c-live'],
    children: [{ sessionId: 'c-live', status: 'active' }],
  }

  // ── CW-AC-1: an abort ends the wait with the current state, long before the 30 s ceiling ────
  const ac = new AbortController()
  const boardA = board(structuredClone(runningTask))
  const abortAt = setTimeout(() => ac.abort(), ABORT_AT_MS)
  const startedA = Date.now()
  const outcomeA = await waitForTask({ get: boardA.get, taskId: 'T-1', timeoutMs: TIMEOUT_MS, pollMs: 1000, signal: ac.signal })
  const elapsedA = Date.now() - startedA
  clearTimeout(abortAt)
  check('CW-AC-1-interrupted-answer-arrives-within-the-1s-limit', elapsedA < INTERRUPT_LIMIT_MS, `${elapsedA} ms with a ${TIMEOUT_MS} ms ceiling`)
  check('CW-AC-1-state-is-running', outcomeA?.state === 'running', JSON.stringify(outcomeA?.state))
  check('CW-AC-1-not-a-timeout', outcomeA?.timedOut === false, JSON.stringify(outcomeA?.timedOut))
  check('CW-AC-1-names-the-interruption', outcomeA?.interrupted === true, JSON.stringify(outcomeA?.interrupted))
  check('CW-AC-1-waited-ms-within-the-limit', typeof outcomeA?.waitedMs === 'number' && outcomeA.waitedMs < INTERRUPT_LIMIT_MS, JSON.stringify(outcomeA?.waitedMs))

  // ── CW-AC-2: the child was not stopped by the abort, and its result is read afterwards ─────
  check('CW-AC-2-task-row-unchanged', boardA.state.task.status === 'active' && boardA.state.task.childSessionIds.join(',') === 'c-live', JSON.stringify(boardA.state.task))
  check('CW-AC-2-child-still-running', (outcomeA?.children?.running ?? []).some((entry) => entry.sessionId === 'c-live'), JSON.stringify(outcomeA?.children))
  boardA.set({ ...runningTask, status: 'review', resultSummary: 'the child finished', resultEvidence: ['docs/cases/runs/x.json'] })
  const outcomeA2 = await waitForTask({ get: boardA.get, taskId: 'T-1', timeoutMs: TIMEOUT_MS, pollMs: 10 })
  check('CW-AC-2-result-readable-after-the-interruption', outcomeA2?.state === 'done' && outcomeA2?.result === 'the child finished', JSON.stringify({ state: outcomeA2?.state, result: outcomeA2?.result }))
  check('CW-AC-2-evidence-kept', (outcomeA2?.evidence ?? []).includes('docs/cases/runs/x.json'), JSON.stringify(outcomeA2?.evidence))
  const interruptedValue = waitValue(outcomeA)
  const undefinedPath = noUndefined(interruptedValue)
  check('CW-AC-1-answer-is-lossless', undefinedPath === null, undefinedPath === null ? 'no undefined property' : `undefined at ${undefinedPath}`)
  check('CW-AC-1-value-names-the-interruption', interruptedValue?.interrupted === true && interruptedValue?.timedOut === false, JSON.stringify(interruptedValue))

  // ── an already-aborted signal answers without sleeping at all ───────────────────────────────
  const pre = new AbortController()
  pre.abort()
  let ticks = 0
  const startedB = Date.now()
  const outcomeB = await waitForTask({
    get: () => structuredClone(runningTask),
    taskId: 'T-1',
    timeoutMs: TIMEOUT_MS,
    pollMs: 1000,
    signal: pre.signal,
    sleep: async () => { ticks += 1 },
  })
  check('already-aborted-signal-sleeps-zero-times', ticks === 0, `${ticks} sleep tick(s)`)
  check('already-aborted-signal-is-interrupted', outcomeB?.interrupted === true && outcomeB?.timedOut === false && outcomeB?.state === 'running', JSON.stringify({ state: outcomeB?.state, timedOut: outcomeB?.timedOut, interrupted: outcomeB?.interrupted }))
  check('already-aborted-signal-answer-is-fast', Date.now() - startedB < INTERRUPT_LIMIT_MS, `${Date.now() - startedB} ms`)
  check('already-aborted-signal-value-is-lossless', noUndefined(waitValue(outcomeB)) === null, noUndefined(waitValue(outcomeB)) ?? 'no undefined property')

  // ── CW-AC-3: the message goes to the child that is working, and the history takes a note ──
  const twoChildren = {
    id: 'T-2',
    status: 'active',
    childSessionIds: ['c-done', 'c-live'],
    children: [{ sessionId: 'c-done', status: 'done' }, { sessionId: 'c-live', status: 'active' }],
    resultSummary: 'the finished child said so',
  }
  const outbox = sender()
  const history = historian()
  const delivered = await deliverWaitMessage({ task: structuredClone(twoChildren), message: 'please check the second file', send: outbox.send, note: history.note })
  check('CW-AC-3-delivery-reported', delivered?.ok === true, JSON.stringify(delivered))
  check('CW-AC-3-message-goes-to-the-working-child', outbox.sent.length === 1 && outbox.sent[0]?.sessionId === 'c-live', JSON.stringify(outbox.sent))
  check('CW-AC-3-message-text-is-exact', outbox.sent[0]?.text === 'please check the second file', JSON.stringify(outbox.sent[0]?.text))
  check('CW-AC-3-history-note-about-the-working-child', history.notes.length === 1 && history.notes[0]?.sessionId === 'c-live' && history.notes[0]?.text === 'please check the second file', JSON.stringify(history.notes))
  check('CW-AC-3-message-is-not-the-task-result', delivered !== null && typeof delivered === 'object' && !('result' in delivered), JSON.stringify(delivered))
  const runningValue = waitValue({ taskId: 'T-2', state: 'running', status: 'active', timedOut: false, children: { linked: ['c-done', 'c-live'], entries: [], running: [], unknown: [] }, evidence: [], waitedMs: 5, polls: 1 })
  check('CW-AC-3-wait-answer-carries-no-message-as-result', !('result' in runningValue) && noUndefined(runningValue) === null, JSON.stringify(runningValue))

  // ── CW-AC-4: named refusals, and a refusal sends nothing ────────────────────────────────────
  for (const [label, message] of [['empty', ''], ['blank', '   ']]) {
    const outbox4 = sender()
    const history4 = historian()
    const refused = await deliverWaitMessage({ task: structuredClone(twoChildren), message, send: outbox4.send, note: history4.note })
    check(`CW-AC-4-${label}-message-refused-by-name`, refused?.ok === false && refused?.code === 'message_required', JSON.stringify(refused))
    check(`CW-AC-4-${label}-message-sends-nothing`, outbox4.sent.length === 0 && history4.notes.length === 0, `${outbox4.sent.length} send(s), ${history4.notes.length} note(s)`)
  }
  const settled = {
    id: 'T-3',
    status: 'review',
    childSessionIds: ['c-done'],
    children: [{ sessionId: 'c-done', status: 'done' }],
  }
  const outbox5 = sender()
  const history5 = historian()
  const noChild = await deliverWaitMessage({ task: structuredClone(settled), message: 'are you there', send: outbox5.send, note: history5.note })
  check('CW-AC-4-no-working-child-refused-by-name', noChild?.ok === false && noChild?.code === 'no_running_child', JSON.stringify(noChild))
  check('CW-AC-4-no-working-child-sends-nothing', outbox5.sent.length === 0 && history5.notes.length === 0, `${outbox5.sent.length} send(s), ${history5.notes.length} note(s)`)
  check('CW-AC-4-refusal-starts-no-child', settled.childSessionIds.length === 1 && settled.children.length === 1, JSON.stringify({ childSessionIds: settled.childSessionIds, children: settled.children }))
}

if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')

const failed = results.filter((entry) => !entry.pass)
const summary = {
  metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['CW-AC-1', 'CW-AC-2', 'CW-AC-3', 'CW-AC-4'],
  results: results.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
console.log(JSON.stringify({ root: ROOT, module: MODULE, results, failed: failed.map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { mkdirSync, writeFileSync } = await import('node:fs')
  const { dirname } = await import('node:path')
  mkdirSync(dirname(process.env.CASE_SUMMARY), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
