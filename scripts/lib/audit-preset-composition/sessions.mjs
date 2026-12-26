/**
 * PURPOSE
 *   Decode and analyse session logs into prefix-cache and context measurements, and aggregate
 *   them per preset.
 * INPUTS
 *   home, limit for scanSessions; text and file for analyseSession; sessions for aggregateSessions.
 * OUTPUTS
 *   allFiles, sessions, unreadable; per-preset measurement rows.
 * KEYWORDS
 *   audit-preset-composition, sessions, prefix cache, context overhead
 */
import { readFileSync, statSync } from 'node:fs'
import { PRESETS, sha1, utf8 } from './common.mjs'
import { decodeSession, sessionFiles } from '../../session/session-log.mjs'

// ── session store: one decode pass, no writes ────────────────────────────────
const REMINDER_KINDS = new Set(['agent-instructions', 'runtime-context', 'skill-catalog', 'time-context'])

const contentOf = (event) => (Array.isArray(event?.data?.message?.content) ? event.data.message.content
  : Array.isArray(event?.data?.content) ? event.data.content : [])
const textOf = (content) => {
  const parts = []
  for (const block of content) if (block !== null && typeof block === 'object' && typeof block.text === 'string') parts.push(block.text)
  return parts.join('')
}
const contentBytes = (content) => utf8(textOf(content))

/**
 * One session: its preset, its first request, its request-by-request prefix and its usage.
 *
 * A request is an assistant/message carrying usage. Its prefix is everything the provider
 * sees ahead of the new turn: every system/message appended so far, plus the tool list of the
 * most recent request/header. Two consecutive requests with a different prefix are one
 * invalidation. Where the change landed decides whether the provider cache could have been
 * reused: before the turn's first step/start it is a turn boundary, after it, mid-turn.
 */
function analyseSession(text, file) {
  const events = []
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    try { events.push(JSON.parse(line)) } catch { /* one damaged record hides no session */ }
  }
  const header = events.find((event) => event.type === 'session')
  if (header === undefined) return null

  let selected = null
  const firstStepOfTurn = new Map()
  const headers = []
  const requests = []
  const calls = {}
  const splicedTargets = {}
  const reminders = []
  const systems = []
  let steps = 0
  let sawAssistant = false
  let systemAcc = ''
  let toolAcc = ''
  let lastSystemSeq = -1
  let lastHeaderSeq = -1
  let lastSystemChange = { kind: null, source: null, seq: -1 }
  let lastHeaderChange = { kind: null, source: null, seq: -1 }

  for (const event of events) {
    const seq = event.seq ?? 0
    if (event.type === 'agent-preset/selected' && typeof event.data?.agentPreset === 'string' && event.data.agentPreset !== '') selected = event.data.agentPreset
    if (event.type === 'step/start') {
      steps += 1
      const turn = event.data?.turn
      if (turn !== undefined && event.data?.step === 1 && !firstStepOfTurn.has(turn)) firstStepOfTurn.set(turn, seq)
      if (turn !== undefined && !firstStepOfTurn.has(turn)) firstStepOfTurn.set(turn, seq)
    }
    if (event.type === 'system/message') {
      const body = textOf(contentOf(event))
      systems.push({ seq, bytes: utf8(body), source: event.data?.source?.kind ?? null, createdAt: event.time ?? null })
      systemAcc += '\u0000' + body
      lastSystemSeq = seq
      lastSystemChange = { kind: 'system/message', source: event.data?.source?.kind ?? 'unattributed', seq }
    }
    if (event.type === 'request/header') {
      const tools = Array.isArray(event.data?.header?.tools) ? event.data.header.tools : []
      const names = tools.map((tool) => tool?.name ?? '?')
      headers.push({ seq, reason: event.data?.reason ?? null, names, bytes: utf8(JSON.stringify(tools)), config: event.data?.header?.config ?? null })
      toolAcc = names.join(',')
      lastHeaderSeq = seq
      lastHeaderChange = { kind: 'request/header', source: event.data?.reason ?? 'unstated', seq }
    }
    if (event.type === 'agent/inbox/spliced') {
      const target = event.data?.target ?? '?'
      splicedTargets[target] = (splicedTargets[target] ?? 0) + 1
    }
    if (event.type === 'tool/call' || event.type === 'tool/ptc-dispatch') {
      const name = event.data?.name ?? '?'
      calls[name] = (calls[name] ?? 0) + 1
    }
    if (event.type === 'assistant/message') {
      sawAssistant = true
      const usage = event.data?.usage
      if (usage) {
        requests.push({
          seq,
          turn: event.data?.turn,
          step: event.data?.step,
          billed: usage.inputTokens ?? 0,
          cached: usage.cacheReadTokens ?? 0,
          signature: sha1(systemAcc + '\u0001' + toolAcc),
          toolsSig: sha1(toolAcc),
          systemSig: sha1(systemAcc),
          changeSeq: Math.max(lastSystemSeq, lastHeaderSeq),
          changeKind: lastHeaderChange.kind,
          changeSource: lastHeaderChange.source,
          systemKind: lastSystemChange.kind,
          systemSource: lastSystemChange.source,
        })
      }
    }
    if (event.type === 'user/message' && REMINDER_KINDS.has(event.data?.source?.kind) && !sawAssistant) {
      reminders.push({ seq, kind: event.data.source.kind, bytes: contentBytes(contentOf(event)) })
    }
  }

  const firstRequestSeq = requests.length > 0 ? requests[0].seq : Infinity
  const firstHeaders = headers.filter((row) => row.seq < firstRequestSeq)
  const firstHeader = firstHeaders.length > 0 ? firstHeaders[firstHeaders.length - 1] : (headers[0] ?? null)
  const firstSystems = systems.filter((row) => row.seq < firstRequestSeq)
  const first = {
    tools: firstHeader === null ? 0 : firstHeader.names.length,
    schemaBytes: firstHeader === null ? 0 : firstHeader.bytes,
    systemBytes: firstSystems.reduce((total, row) => total + row.bytes, 0),
    reminderBytes: reminders.reduce((total, row) => total + row.bytes, 0),
    reminderKinds: reminders.map((row) => row.kind),
    remindersByKind: reminders.reduce((total, row) => { total[row.kind] = (total[row.kind] ?? 0) + row.bytes; return total }, {}),
    systemParts: firstSystems.length,
    systemParts: firstSystems.length,
    model: firstHeader === null ? null : (firstHeader.config?.model ?? null),
    names: firstHeader === null ? [] : firstHeader.names,
    reason: firstHeader === null ? null : firstHeader.reason,
  }

  const distinct = new Set(requests.map((row) => row.signature))
  let invalidations = 0
  let toolsChanges = 0
  let systemChanges = 0
  let midTurn = 0
  let boundary = 0
  const mechanisms = []
  const afterTools = { cached: 0, billed: 0 }
  const afterSystem = { cached: 0, billed: 0 }
  const unchanged = { cached: 0, billed: 0 }
  let previous = null
  for (const row of requests) {
    if (previous !== null) {
      const toolsMoved = row.toolsSig !== previous.toolsSig
      const systemMoved = row.systemSig !== previous.systemSig
      if (toolsMoved || systemMoved) {
        invalidations += 1
        if (toolsMoved) toolsChanges += 1
        else systemChanges += 1
        const bucket = toolsMoved ? afterTools : afterSystem
        const insideTurn = row.turn === previous.turn
        if (insideTurn) midTurn += 1
        else boundary += 1
        if (toolsMoved || insideTurn) mechanisms.push({ session: header.id, turn: row.turn, step: row.step, kind: toolsMoved ? row.changeKind : row.systemKind, source: toolsMoved ? row.changeSource : row.systemSource, at: row.changeSeq, request: row.seq, toolsMoved, systemMoved, midTurn: insideTurn })
        bucket.cached += row.cached
        bucket.billed += row.billed
      } else {
        unchanged.cached += row.cached
        unchanged.billed += row.billed
      }
    }
    previous = row
  }

  const cached = requests.reduce((total, row) => total + row.cached, 0)
  const billed = requests.reduce((total, row) => total + row.billed, 0)
  return {
    file,
    id: header.id,
    preset: selected ?? header.agentPreset ?? '(none)',
    headerPreset: header.agentPreset ?? '(none)',
    depth: header.delegationDepth ?? 0,
    cwd: header.cwd ?? null,
    createdAt: header.createdAt ?? 0,
    bytes: statSync(file).size,
    turns: firstStepOfTurn.size,
    steps,
    requests: requests.length,
    headerEvents: headers.length,
    systems: systems.length,
    systemSeq: systems.map((row) => row.createdAt),
    distinctPrefixes: distinct.size,
    invalidations,
    toolsChanges,
    systemChanges,
    midTurn,
    boundary,
    mechanisms: mechanisms.slice(0, 12),
    midTurnMechanisms: mechanisms.reduce((total, row) => { const key = row.kind + ':' + row.source; total[key] = (total[key] ?? 0) + 1; return total }, {}),
    spliced: splicedTargets,
    first,
    cached,
    billed,
    afterTools,
    afterSystem,
    unchanged,
    calls,
  }
}

export function scanSessions(home, limit) {
const allFiles = sessionFiles(home)
const files = limit > 0 ? allFiles.slice(0, limit) : allFiles
const sessions = []
const unreadable = []
for (const file of files) {
  let text
  try { text = decodeSession(readFileSync(file)) } catch { unreadable.push({ file, reason: 'decode failed' }); continue }
  let row = null
  try { row = analyseSession(text, file) } catch (error) { unreadable.push({ file, reason: String(error && error.message) }); continue }
  if (row === null) { unreadable.push({ file, reason: 'no session record' }); continue }
  sessions.push(row)
}
  return { allFiles, sessions, unreadable }
}

/** Median of a numeric list; null for an empty list (never 0, which would read as a measurement). */
function median(values) {
  const clean = values.filter((value) => Number.isFinite(value)).sort((a, b) => a - b)
  if (clean.length === 0) return null
  const mid = Math.floor(clean.length / 2)
  return clean.length % 2 === 1 ? clean[mid] : Math.round((clean[mid - 1] + clean[mid]) / 2)
}
const share = (part, total) => (total > 0 ? part / total : null)

export function aggregateSessions(sessions) {
const perPreset = {}
for (const preset of PRESETS) {
  const rows = sessions.filter((row) => row.preset === preset)
  const withHeader = rows.filter((row) => row.first.tools > 0)
  const native = withHeader.filter((row) => row.first.tools > 2)
  const ptc = withHeader.filter((row) => row.first.tools <= 2)
  const latest = native.slice().sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  const latestPtc = ptc.slice().sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  const measured = rows.filter((row) => row.requests > 0)
  const transitions = rows.filter((row) => row.requests > 1)
  const calls = {}
  for (const row of rows) for (const [name, count] of Object.entries(row.calls)) calls[name] = (calls[name] ?? 0) + count
  const cached = rows.reduce((total, row) => total + row.cached, 0)
  const billed = rows.reduce((total, row) => total + row.billed, 0)
  const afterTools = rows.reduce((total, row) => ({ cached: total.cached + row.afterTools.cached, billed: total.billed + row.afterTools.billed }), { cached: 0, billed: 0 })
  const afterSystem = rows.reduce((total, row) => ({ cached: total.cached + row.afterSystem.cached, billed: total.billed + row.afterSystem.billed }), { cached: 0, billed: 0 })
  const same = rows.reduce((total, row) => ({ cached: total.cached + row.unchanged.cached, billed: total.billed + row.unchanged.billed }), { cached: 0, billed: 0 })
  perPreset[preset] = {
    sessions: rows.length,
    withHeader: withHeader.length,
    measured: measured.length,
    transitions: transitions.length,
    bytes: rows.reduce((total, row) => total + row.bytes, 0),
    latest: latest === null ? null : {
      id: latest.id, depth: latest.depth, createdAt: latest.createdAt, file: latest.file,
      tools: latest.first.tools, schemaBytes: latest.first.schemaBytes, systemBytes: latest.first.systemBytes,
      reminderBytes: latest.first.reminderBytes, reminderKinds: latest.first.reminderKinds, model: latest.first.model,
      headerEvents: latest.headerEvents, toolNames: latest.first.names, headerReason: latest.first.reason,
      systems: latest.systems, steps: latest.steps, requests: latest.requests, remindersByKind: latest.first.remindersByKind, systemParts: latest.first.systemParts,
    },
    ptcSessions: ptc.length,
    latestPtc: latestPtc === null ? null : { id: latestPtc.id, tools: latestPtc.first.tools, schemaBytes: latestPtc.first.schemaBytes, systemBytes: latestPtc.first.systemBytes, reminderBytes: latestPtc.first.reminderBytes },
    median: {
      tools: median(withHeader.map((row) => row.first.tools)),
      schemaBytes: median(withHeader.map((row) => row.first.schemaBytes)),
      systemBytes: median(withHeader.map((row) => row.first.systemBytes)),
      reminderBytes: median(withHeader.map((row) => row.first.reminderBytes)),
      steps: median(rows.map((row) => row.steps)),
    },
    cache: { cached, billed, share: share(cached, cached + billed) },
    changedTools: { cached: afterTools.cached, billed: afterTools.billed, share: share(afterTools.cached, afterTools.cached + afterTools.billed) },
    changedSystem: { cached: afterSystem.cached, billed: afterSystem.billed, share: share(afterSystem.cached, afterSystem.cached + afterSystem.billed) },
    unchanged: { cached: same.cached, billed: same.billed, share: share(same.cached, same.cached + same.billed) },
    prefixes: {
      median: median(transitions.map((row) => row.distinctPrefixes)),
      perSession: transitions.map((row) => ({ id: row.id, depth: row.depth, requests: row.requests, distinct: row.distinctPrefixes, invalidations: row.invalidations, midTurn: row.midTurn, boundary: row.boundary, headerEvents: row.headerEvents, systems: row.systems })),
      invalidations: rows.reduce((total, row) => total + row.invalidations, 0),
      toolsChanges: rows.reduce((total, row) => total + row.toolsChanges, 0),
      systemChanges: rows.reduce((total, row) => total + row.systemChanges, 0),
      midTurn: rows.reduce((total, row) => total + row.midTurn, 0),
      boundary: rows.reduce((total, row) => total + row.boundary, 0),
      requests: rows.reduce((total, row) => total + Math.max(0, row.requests - 1), 0),
    },
    mechanisms: rows.flatMap((row) => row.mechanisms),
    calls,
  }
}
  return perPreset
}
