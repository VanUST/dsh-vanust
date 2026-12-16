/**
 * PURPOSE
 *   Structure, framing, effort, recovery and delegation sections of analyse-corpus.mjs.
 * INPUTS
 *   corpus: the parsed corpus object from extract-corpus.mjs.
 * OUTPUTS
 *   { sessions, top, structure, framing, effort, recovery, delegation }.
 * KEYWORDS
 *   corpus analysis, structure, framing, effort, recovery, delegation
 */
import { rate, median, PLAN_REF, MODIFY_TOOLS } from './analysis-shared.mjs'

export function buildEarlySections(corpus) {
const sessions = corpus.sessions ?? []
const top = sessions.filter((s) => !s.isSubagent)
const sub = sessions.filter((s) => s.isSubagent)
const rate = (n, d) => (d > 0 ? n / d : null)

// ---------------------------------------------------------------- structure
const cwdCounts = {}
for (const s of sessions) cwdCounts[s.cwd ?? '(none)'] = (cwdCounts[s.cwd ?? '(none)'] ?? 0) + 1

const allTurns = top.flatMap((s) => s.turns ?? [])
const spans = []
for (const s of top) {
  const t = (s.turns ?? []).map((x) => x.time).filter((x) => typeof x === 'number')
  if (t.length > 1) spans.push({ id: s.id, span: Math.max(...t) - Math.min(...t), turns: s.turns.length })
}

const structure = {
  files: corpus.files,
  sessions: sessions.length,
  topLevel: top.length,
  subagent: sub.length,
  unreadable: (corpus.parseErrors ?? []).length,
  cwdCounts: Object.fromEntries(Object.entries(cwdCounts).sort((a, b) => b[1] - a[1])),
  turnsTotal: allTurns.length,
  turnsPerTopSession: rate(allTurns.length, top.length),
  topSessionsWithOneTurn: top.filter((s) => (s.turns ?? []).length <= 1).length,
  models: Object.fromEntries(
    Object.entries(sessions.reduce((m, s) => ((m[s.model ?? '(none)'] = (m[s.model ?? '(none)'] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]),
  ),
  modelsOffFlashTier: sessions.filter((s) => s.model && s.model !== 'deepseek-flash').length,
  toolListSizes: Object.fromEntries(
    Object.entries(sessions.reduce((m, s) => ((m[s.toolListSize ?? 0] = (m[s.toolListSize ?? 0] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]),
  ),
  sandboxModes: Object.fromEntries(
    Object.entries(sessions.reduce((m, s) => ((m[s.sandboxMode ?? '(none)'] = (m[s.sandboxMode ?? '(none)'] ?? 0) + 1), m), {})),
  ),
  approvalPolicies: Object.fromEntries(
    Object.entries(sessions.reduce((m, s) => ((m[s.approvalPolicy ?? '(none)'] = (m[s.approvalPolicy ?? '(none)'] ?? 0) + 1), m), {})),
  ),
  agentPresets: Object.fromEntries(
    Object.entries(sessions.reduce((m, s) => ((m[s.agentPreset ?? '(none)'] = (m[s.agentPreset ?? '(none)'] ?? 0) + 1), m), {})),
  ),
}

// ---------------------------------------------------------------- framing
const LOOSE_OBJECTIVE = /\b(fix|change|make|update|write|move|rename|remove|delete|check|review|test|optimise|optimize|report|explain|tell|show|summarise|summarize|migrate|port|wire|hook|measure|verify|compare|audit)\b/i
const RE = {
  continuation: /^(continue|go on|keep going|proceed|carry on|resume|next|дальше|продолжай|продолжи)\b[.!\s]*$/i,
  defect: /\b(fix|broken|bug|fails?|failing|does ?n[o']t work|regression|defect|error in)\b/i,
  pathLike: /(\/[\w.-]+){2,}|[\w-]+\.(ts|tsx|js|mjs|cjs|py|go|rs|json|md|gd|cs|ya?ml|toml|html|css|sh)\b/,
  commandLike: /(`[^`]+`|\b(?:node|npm|pnpm|yarn|python3?|pytest|cargo|go|make|git|docker|npx|deno|bun|tsc|ruff|eslint)\b[^\n]{0,60})/i,
  constraint: /\b(don'?t|do not|must not|must|only|without|keep|leave|preserve|never|avoid|instead of|constraint|не |только )/i,
  objective: /\b(goal|objective|i need|i want|we need|please|task|deliverable|implement|add|build|create|refactor|analyse|analyze|investigate|research|make)\b/i,
  planWords: /\b(plan|workflow|workflow|phase|step 1|first,|roadmap|design doc)\b/i,
  goalRound: /^<goal_round>/i,
  runtimeContext: /^(Current runtime context|Current DSH file policy)/i,
  jobNotice: /^(background job|subagent |agent session-|Agent session-|\[subagent)/i,
}

const asks = []
for (const s of top) {
  for (const t of s.turns ?? []) {
    if (!t.chars) continue
    asks.push({ session: s.id, cwd: s.cwd, turn: t.turn, chars: t.chars, preview: t.preview ?? '' })
  }
}

const classified = asks.map((a) => {
  const text = a.preview
  const isGoalRound = RE.goalRound.test(text)
  const continuation = RE.continuation.test(text.trim())
  const defect = RE.defect.test(text)
  const hasPath = RE.pathLike.test(text)
  const hasCommand = RE.commandLike.test(text)
  const hasConstraint = RE.constraint.test(text)
  const hasObjective = RE.objective.test(text)
  const mechanical = RE.runtimeContext.test(text) || RE.jobNotice.test(text) || isGoalRound
  return { ...a, isGoalRound, continuation, defect, hasPath, hasCommand, hasConstraint, hasObjective, mechanical }
})

const humanAsks = classified.filter((a) => !a.mechanical)
const defectAsks = humanAsks.filter((a) => a.defect)
const grillingRule = classified.filter((a) => a.continuation || (a.defect && !(a.hasPath && a.hasCommand)) || (a.chars < 120 && !a.isGoalRound))

const framing = {
  asksTotal: classified.length,
  mechanicalAsks: classified.filter((a) => a.mechanical).length,
  humanAsks: humanAsks.length,
  humanAskChars: {
    median: median(humanAsks.map((a) => a.chars)),
    mean: humanAsks.length ? humanAsks.reduce((x, a) => x + a.chars, 0) / humanAsks.length : null,
    under120: humanAsks.filter((a) => a.chars < 120).length,
    over2000: humanAsks.filter((a) => a.chars > 2000).length,
  },
  fourField: {
    objectiveWord: humanAsks.filter((a) => a.hasObjective).length,
    namesPathOrFile: humanAsks.filter((a) => a.hasPath).length,
    namesCheckableCommand: humanAsks.filter((a) => a.hasCommand).length,
    statesConstraint: humanAsks.filter((a) => a.hasConstraint).length,
    allFour: humanAsks.filter((a) => a.hasObjective && a.hasPath && a.hasCommand && a.hasConstraint).length,
  },
  grillingCandidates: grillingRule.length,
  grillingCandidatesRate: rate(grillingRule.length, classified.length),
  continuations: classified.filter((a) => a.continuation).length,
  defectAsks: defectAsks.length,
  defectAsksWithoutPathAndCommand: defectAsks.filter((a) => !(a.hasPath && a.hasCommand)).length,
  goalRoundAsks: classified.filter((a) => a.isGoalRound).length,
  longAskRate: rate(humanAsks.filter((a) => a.chars > 2000).length, humanAsks.length),
  loose: {
    objectiveVerb: humanAsks.filter((a) => LOOSE_OBJECTIVE.test(a.preview)).length,
    allFourLoose: humanAsks.filter((a) => LOOSE_OBJECTIVE.test(a.preview) && a.hasPath && a.hasCommand && a.hasConstraint).length,
  },
  references: {
    citesPlanOrSpec: humanAsks.filter((a) => PLAN_REF.test(a.preview)).length,
    citesPlanOrSpecShare: rate(humanAsks.filter((a) => PLAN_REF.test(a.preview)).length, humanAsks.length),
    usesAtPathRef: humanAsks.filter((a) => a.preview.includes('@')).length,
  },
}

// ---------------------------------------------------------------- effort
const READ_TOOLS = new Set(['read', 'grep', 'glob', 'filesystem_manage', 'resource_manage', 'read_image', 'script_manage', 'node_get_properties', 'scene_get_hierarchy', 'logs_read', 'api_manage'])
const DELEGATE_TOOLS = new Set(['subagent', 'subagent_fork', 'workflow'])
const JOB_SUBMIT_TOOLS = new Set(['bash', 'workflow', 'subagent', 'subagent_fork'])
const JOB_READ_TOOLS = new Set(['job_output', 'job_list'])
const VERIFY_RE = /(\b(?:npm|pnpm|yarn|node|npx|python3?|pytest|cargo|go|make|deno|bun|tsc)\b[\s\S]{0,80}\b(?:test|check|lint|build|verify|probe|run)\b)|(\bgit\s+(?:diff|status|log)\b)|(\b(?:test|check|lint|build|verify|probe)\.(?:sh|mjs|js|py)\b)/i

let callsTotal = 0
let modifyingCalls = 0
let readCalls = 0
let verifyCalls = 0
let bashCalls = 0
let bashWrites = 0
let agentEdits = 0
let testsAuthored = 0
let subAgentBadges = 0
const callNames = {}
const sessionVerify = []
const turnsWithoutVerifyAfterModify = []

for (const s of top) {
  const calls = s.calls ?? []
  callsTotal += calls.length
  let verifyBeforeFirstModify = 0
  let firstModifyIndex = -1
  const modifiedFiles = new Set()
  for (let i = 0; i < calls.length; i += 1) {
    const c = calls[i]
    callNames[c.name] = (callNames[c.name] ?? 0) + 1
    const args = c.argsBytes ?? 0
    if (MODIFY_TOOLS.has(c.name)) {
      if (firstModifyIndex < 0) firstModifyIndex = i
    } else if (READ_TOOLS.has(c.name) && firstModifyIndex < 0) {
      verifyBeforeFirstModify += 1
    }
    if (MODIFY_TOOLS.has(c.name)) modifyingCalls += 1
    if (READ_TOOLS.has(c.name)) readCalls += 1
    if (c.name === 'bash') bashCalls += 1
    if (DELEGATE_TOOLS.has(c.name)) subAgentBadges += 1
    if (c.wroteFile) bashWrites += 1
    if (c.isTestFile) testsAuthored += 1
  }
  // verification anywhere in the session, and before the first modification
  const firstVerifyIndex = calls.findIndex((c) => verifyShaped(c))
  if (firstModifyIndex >= 0 && firstVerifyIndex >= 0 && firstVerifyIndex < firstModifyIndex) verifyBeforeFirstModify = 1
  verifyCalls += calls.filter((c) => verifyShaped(c)).length
  sessionVerify.push({
    id: s.id,
    calls: calls.length,
    firstModifyIndex,
    firstVerifyIndex,
    verifyAfterModify: firstModifyIndex >= 0 && firstVerifyIndex > firstModifyIndex,
    verifyBeforeModify: firstModifyIndex >= 0 && firstVerifyIndex >= 0 && firstVerifyIndex < firstModifyIndex,
    modifiedFiles: modifiedFiles.size,
  })
}

const sessionsWithModify = sessionVerify.filter((s) => s.firstModifyIndex >= 0)
const effort = {
  callsTotal,
  callNames: Object.fromEntries(Object.entries(callNames).sort((a, b) => b[1] - a[1])),
  modifyingCalls,
  readCalls,
  readRatio: rate(readCalls, callsTotal),
  bashCalls,
  bashRatio: rate(bashCalls, callsTotal),
  verification: {
    sessionsWithModification: sessionsWithModify.length,
    verifyAfterFirstModify: sessionsWithModify.filter((s) => s.verifyAfterModify).length,
    verifyBeforeFirstModify: sessionsWithModify.filter((s) => s.verifyBeforeModify).length,
    neverVerifyAtAll: sessionsWithModify.filter((s) => s.firstVerifyIndex < 0).length,
  },
  toolCallsPerTopSession: rate(callsTotal, top.length),
  stepsPerTopSession: rate(top.reduce((a, s) => a + (s.stepStarts ?? 0), 0), top.length),
  turnLatency: turnLatency(top),
}

// ---------------------------------------------------------------- recovery
let textErrors = 0
let statusErrors = 0
let sessionsWithErrors = 0
let errorBearingSessions = 0
let totalResultBytes = 0
let bigResults = 0
let emptyResults = 0
let duplicatePrints = 0
const errorByName = {}
for (const s of sessions) {
  let any = false
  for (const c of s.calls ?? []) {
    totalResultBytes += c.resultBytes ?? 0
    if ((c.resultBytes ?? 0) > 50_000) bigResults += 1
    if ((c.resultBytes ?? 0) === 0) emptyResults += 1
    if (c.error === 'status') { statusErrors += 1; any = true; errorByName[c.name] = (errorByName[c.name] ?? 0) + 1 }
    else if (c.error === 'text') { textErrors += 1; any = true; errorByName[c.name] = (errorByName[c.name] ?? 0) + 1 }
  }
  if (any) sessionsWithErrors += 1
}
const recovery = {
  statusErrors,
  textFlaggedResults: textErrors,
  errorByName: Object.fromEntries(Object.entries(errorByName).sort((a, b) => b[1] - a[1])),
  sessionsWithAnyError: sessionsWithErrors,
  sessionsWithAnyErrorRate: rate(sessionsWithErrors, sessions.length),
  meanResultBytes: rate(totalResultBytes, callsTotal),
  resultsOver50KB: bigResults,
  resultsEmpty: emptyResults,
  resultsOver50KBRate: rate(bigResults, callsTotal),
  retries: sessions.reduce((a, s) => a + (s.retries ?? 0), 0),
  retryCodes: sessions.reduce((m, s) => {
    for (const [k, v] of Object.entries(s.retryCodes ?? {})) m[k] = (m[k] ?? 0) + v
    return m
  }, {}),
  sessionsWithRetries: sessions.filter((s) => (s.retries ?? 0) > 0).length,
  retriesPerRequest: rate(sessions.reduce((a, s) => a + (s.retries ?? 0), 0), sessions.reduce((a, s) => a + (s.requests ?? 0), 0)),
}

// ---------------------------------------------------------------- delegation
const byParent = new Map()
for (const s of sub) {
  const key = s.parentSession ?? '(none)'
  const list = byParent.get(key) ?? []
  list.push(s)
  byParent.set(key, list)
}
const parentGroups = [...byParent.values()]
const parallelGroups = parentGroups.filter((g) => g.length > 1)
const subByDepth = {}
for (const s of sub) subByDepth[s.depth ?? 0] = (subByDepth[s.depth ?? 0] ?? 0) + 1
const delegation = {
  subagentSessions: sub.length,
  subagentTokenShare: rate(sub.reduce((a, s) => a + (s.summed ?? 0), 0), sessions.reduce((a, s) => a + (s.summed ?? 0), 0)),
  parentsWithChildren: parentGroups.length,
  groupsOfTwoOrMore: parallelGroups.length,
  largestGroup: parentGroups.length ? Math.max(...parentGroups.map((g) => g.length)) : 0,
  meanGroupSize: rate(sub.length, parentGroups.length),
  byDepth: subByDepth,
  subagentPresets: Object.fromEntries(Object.entries(sub.reduce((m, s) => ((m[s.agentPreset ?? '(none)'] = (m[s.agentPreset ?? '(none)'] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1])),
  subagentRequestsMean: rate(sub.reduce((a, s) => a + (s.requests ?? 0), 0), sub.length),
  topRequestsMean: rate(top.reduce((a, s) => a + (s.requests ?? 0), 0), top.length),
}

  return { sessions, top, structure, framing, effort, recovery, delegation }

/** True when a call looks like a check that could fail: a test/lint/build/run or a git diff/status. */
function verifyShaped(c) {
  if (c.name === 'bash') return VERIFY_RE.test(c.cmd ?? '')
  return false
}

function turnLatency(sessionsIn) {
  const gaps = []
  for (const s of sessionsIn) {
    const turns = s.turns ?? []
    for (let i = 1; i < turns.length; i += 1) {
      const a = turns[i - 1].time
      const b = turns[i].time
      if (typeof a === 'number' && typeof b === 'number' && b > a) gaps.push({ gap: b - a, chars: turns[i].chars ?? 0 })
    }
  }
  if (gaps.length === 0) return null
  return {
    samples: gaps.length,
    medianGapMs: median(gaps.map((g) => g.gap)),
    meanGapMs: Math.round(gaps.reduce((a, g) => a + g.gap, 0) / gaps.length),
    medianGapForShortAskMs: median(gaps.filter((g) => g.chars > 0 && g.chars < 120).map((g) => g.gap)),
    medianGapForLongAskMs: median(gaps.filter((g) => g.chars > 2000).map((g) => g.gap)),
    longAskSamples: gaps.filter((g) => g.chars > 2000).length,
    shortAskSamples: gaps.filter((g) => g.chars > 0 && g.chars < 120).length,
  }
}
}
