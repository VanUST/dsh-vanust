/**
 * PURPOSE
 *   The two batching baseline metrics of PLAN 1.4, cut from the session corpus
 *   joined with the Analysis Record trace and the board ledger.
 * INPUTS
 *   sessions/structure from buildEarlySections; analysisPath (an Analysis Record);
 *   eventsPath (the board ledger JSONL). The corpus is the session corpus from extract-corpus.mjs.
 * OUTPUTS
 *   The batching section printed in analyse-corpus.mjs: the two 1.4 numbers, the wall-clock
 *   work duration per session and its total (PLAN 3.3) with its 1.4 comparability, the
 *   definitions they were computed by, the counts behind them and the corpus scope.
 * KEYWORDS
 *   batching baseline, completed requirement, tool calls, tool-result share, context,
 *   corpus analysis, join
 */
import { existsSync, readFileSync } from 'node:fs'

/**
 * The definitions, in one place. The report carries this same object, so a number
 * is read with the rule that produced it.
 */
export const BATCHING_DEFINITIONS = Object.freeze({
  completedRequirement:
    'A requirement is completed when the Analysis Record marks it status "proven" and its trace row is "proven" with at least one traced task carrying non-empty evidence.',
  toolCallsPerCompletedRequirement:
    'Sum of toolCalls over the unique corpus sessions linked to the board tasks of the completed requirements (session ids recorded in task rows: owner.sessionId, sessions[].sessionId, children[].sessionId, childSessionIds[]), divided by the number of completed requirements; a session shared by two requirements counts once.',
  toolResultShareOfContextChars:
    'For sessions whose recorded agentPreset is "orchestrator": sum of calls[].resultBytes (recorded tool-result characters) divided by that plus userMessageChars + assistant textChars + assistant reasoningChars + tool call argsBytes, all from extract-corpus.mjs. It is a character share of recorded message content, not a token count, and excludes the system prompt and tool definitions.',
  workDurationMs:
    'Per session: finishedAt minus startedAt, where startedAt is the earliest and finishedAt the latest event timestamp (epoch ms) among the session\'s own log records, carried into the corpus by extract-corpus.mjs as startedAt/finishedAt/durationMs. totalMs sums the sessions that have both timestamps. The span includes time between events, and sessions can overlap, so this is session wall-clock time, not elapsed calendar time.',
})

function readAnalysis(path) {
  try {
    if (!existsSync(path)) return null
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch {
    return null
  }
}

function readLedger(path) {
  const events = []
  if (!existsSync(path)) return events
  let text = ''
  try {
    text = readFileSync(path, 'utf8')
  } catch {
    return events
  }
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    try {
      events.push(JSON.parse(line))
    } catch {
      // one damaged ledger line does not hide the rest of the board
    }
  }
  return events
}

function addSessionIds(set, record) {
  if (typeof record?.owner?.sessionId === 'string' && record.owner.sessionId !== '') set.add(record.owner.sessionId)
  for (const entry of Array.isArray(record?.sessions) ? record.sessions : []) {
    if (typeof entry?.sessionId === 'string' && entry.sessionId !== '') set.add(entry.sessionId)
  }
  for (const entry of Array.isArray(record?.children) ? record.children : []) {
    if (typeof entry?.sessionId === 'string' && entry.sessionId !== '') set.add(entry.sessionId)
  }
  for (const id of Array.isArray(record?.childSessionIds) ? record.childSessionIds : []) {
    if (typeof id === 'string' && id !== '') set.add(id)
  }
}

export function buildBatching({ sessions, structure, analysisPath, eventsPath }) {
  const analysis = readAnalysis(analysisPath)
  const events = readLedger(eventsPath)
  const trace = Array.isArray(analysis?.trace) ? analysis.trace : []
  const requirements = Array.isArray(analysis?.requirements) ? analysis.requirements : []
  const completed = requirements
    .filter((requirement) => requirement?.status === 'proven')
    .map((requirement) => {
      const row = trace.find((entry) => entry?.requirementId === requirement.id)
      const proven = row?.status === 'proven'
        && Array.isArray(row.tasks)
        && row.tasks.some((task) => Array.isArray(task?.evidence) && task.evidence.length > 0)
      return proven ? { id: requirement.id, tasks: row.tasks } : null
    })
    .filter(Boolean)

  const sessionsByTask = new Map()
  for (const event of events) {
    const record = event?.record
    if (record === null || typeof record !== 'object' || record.kind !== 'task') continue
    const taskId = typeof record.boardId === 'string' ? record.boardId : ''
    if (taskId === '') continue
    const ids = sessionsByTask.get(taskId) ?? new Set()
    addSessionIds(ids, record)
    sessionsByTask.set(taskId, ids)
  }

  const taskIds = [...new Set(completed.flatMap((entry) => entry.tasks.map((task) => task?.taskId).filter((id) => typeof id === 'string' && id !== '')))]
  const linkedIds = [...new Set(taskIds.flatMap((id) => [...(sessionsByTask.get(id) ?? [])]))]
  const byId = new Map(sessions.map((session) => [session.id, session]))
  const linked = linkedIds.map((id) => byId.get(id)).filter(Boolean)
  const toolCalls = linked.reduce((total, session) => total + (session.toolCalls ?? 0), 0)
  const toolCallsPerCompletedRequirement = completed.length > 0 ? toolCalls / completed.length : null

  const orchestrator = sessions.filter((session) => session.agentPreset === 'orchestrator')
  let toolResultChars = 0
  let userMessageChars = 0
  let assistantTextChars = 0
  let assistantReasoningChars = 0
  let toolCallArgChars = 0
  for (const session of orchestrator) {
    toolResultChars += session.toolResultChars ?? 0
    userMessageChars += session.userMessageChars ?? 0
    assistantTextChars += session.textChars ?? 0
    assistantReasoningChars += session.reasoningChars ?? 0
    for (const call of session.calls ?? []) {
      toolCallArgChars += call.argsBytes ?? 0
      toolResultChars += call.resultBytes ?? 0
    }
  }
  const workChars = userMessageChars + assistantTextChars + assistantReasoningChars + toolCallArgChars
  const contextChars = toolResultChars + workChars
  const hasContextChars = orchestrator.some((session) => typeof session.userMessageChars === 'number')
  const toolResultShareOfContextChars = hasContextChars && contextChars > 0 ? toolResultChars / contextChars : null
  const steps = sessions.reduce((total, session) => total + (session.stepStarts ?? 0), 0)

  const durationSessions = sessions.map((session) => ({
    id: session.id,
    isSubagent: Boolean(session.isSubagent),
    startedAt: Number.isFinite(session.startedAt) ? session.startedAt : null,
    finishedAt: Number.isFinite(session.finishedAt) ? session.finishedAt : null,
    durationMs: Number.isFinite(session.durationMs) ? session.durationMs : null,
  }))
  const timed = durationSessions.filter((session) => typeof session.durationMs === 'number')
  const workDuration = {
    definition: BATCHING_DEFINITIONS.workDurationMs,
    sessions: durationSessions,
    sessionsWithDuration: timed.length,
    totalMs: timed.length > 0 ? timed.reduce((total, session) => total + session.durationMs, 0) : null,
    baseline1_4: {
      comparable: false,
      reason: 'PLAN 1.4 measured tool calls per completed requirement and tool-result share of context only and recorded no wall-clock duration, so there is no 1.4 duration to compare with; this report is the first that records one.',
    },
  }

  return {
    definitions: BATCHING_DEFINITIONS,
    toolCallsPerCompletedRequirement,
    toolResultShareOfContextChars,
    workDuration,
    completedRequirements: completed.length,
    completedRequirementIds: completed.map((entry) => entry.id),
    linkedTasks: taskIds.length,
    linkedSessions: linkedIds.length,
    linkedSessionsInCorpus: linked.length,
    toolCalls,
    orchestratorSessions: orchestrator.length,
    contextChars: {
      toolResultChars,
      userMessageChars,
      assistantTextChars,
      assistantReasoningChars,
      toolCallArgChars,
      workChars,
      totalChars: contextChars,
    },
    corpusScope: {
      sessions: structure.sessions,
      topLevel: structure.topLevel,
      subagent: structure.subagent,
      unreadable: structure.unreadable,
      steps,
      completedRequirements: completed.length,
      orchestratorSessions: orchestrator.length,
      orchestratorSteps: orchestrator.reduce((total, session) => total + (session.stepStarts ?? 0), 0),
    },
    inputs: {
      analysis: analysisPath,
      events: eventsPath,
      analysisRead: analysis !== null,
      eventsRead: events.length > 0,
    },
  }
}
