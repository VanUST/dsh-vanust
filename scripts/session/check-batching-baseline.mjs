#!/usr/bin/env node
/**
 * PURPOSE
 *   Hold the batching baseline (PLAN 1.4) and the work duration (PLAN 3.3) in
 *   analyse-corpus.mjs to its join and its definitions: the numbers must come from the
 *   corpus plus the Analysis Record trace and board ledger, not from a substitute field.
 * INPUTS
 *   --analyse <file>  implementation under test (default analyse-corpus.mjs beside this file).
 *   Offline: builds a fixture corpus, Analysis Record and board ledger in a temp directory.
 * OUTPUTS
 *   ok/FAIL lines, exit 0 when every claim holds and 1 otherwise.
 * KEYWORDS batching baseline, tool calls per completed requirement, tool-result share, join, check
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const argv = process.argv.slice(2)
const argOf = (flag, fallback) => {
  const at = argv.indexOf(flag)
  return at >= 0 && argv[at + 1] ? argv[at + 1] : fallback
}
const ANALYSE = resolve(argOf('--analyse', join(HERE, 'analyse-corpus.mjs')))

const session = (id, extra) => ({
  id, origin: extra.isSubagent ? 'subagent' : 'top', isSubagent: Boolean(extra.isSubagent),
  parentSession: extra.isSubagent ? 'orch-1' : null, depth: extra.isSubagent ? 1 : 0,
  cwd: '/fixture', createdAt: 0, model: 'deepseek-flash', agentPreset: extra.agentPreset,
  startedAt: extra.startedAt ?? null, finishedAt: extra.finishedAt ?? null, durationMs: extra.durationMs ?? null,
  requests: 0, summed: 0, billed: 0, cached: 0, output: 0, toolCalls: extra.toolCalls ?? 0,
  stepStarts: extra.stepStarts ?? 0, turns: [], usage: [], calls: extra.calls ?? [],
  userMessageChars: extra.userMessageChars, textChars: extra.textChars ?? 0, reasoningChars: extra.reasoningChars ?? 0,
  retryEvents: [], retryCodes: {}, retries: 0, compactions: 0, compactionSummaries: 0,
  compactionBilled: 0, compactionCached: 0, compactionOutput: 0, compactionEvents: [],
  cacheMissSteps: 0, lowCacheSteps: 0, toolErrors: 0, sandboxMode: 'workspace-write',
  approvalPolicy: 'never', toolListSize: 0, records: 0,
})

function fixture(dir) {
  const corpusPath = join(dir, 'corpus.json')
  const analysisPath = join(dir, 'analysis.json')
  const eventsPath = join(dir, 'events.jsonl')
  const jsonPath = join(dir, 'report.json')
  const corpus = {
    generatedAt: 'fixture', home: 'fixture', files: 4, parseErrors: [],
    sessions: [
      session('orch-1', {
        agentPreset: 'orchestrator', toolCalls: 2, stepStarts: 4, userMessageChars: 300, textChars: 100, reasoningChars: 100,
        startedAt: 1000, finishedAt: 4000, durationMs: 3000,
        calls: [
          { name: 'bash', argsBytes: 100, resultBytes: 250, error: null },
          { name: 'read', argsBytes: 50, resultBytes: 100, error: null },
        ],
      }),
      session('backend-1', { isSubagent: true, agentPreset: 'backend', toolCalls: 10, stepStarts: 3, startedAt: 2000, finishedAt: 2500, durationMs: 500 }),
      session('backend-2', { isSubagent: true, agentPreset: 'backend', toolCalls: 5, stepStarts: 2 }),
      session('docs-1', { agentPreset: 'docs', toolCalls: 100, stepStarts: 1, startedAt: 1000, finishedAt: 7000, durationMs: 6000 }),
    ],
  }
  const analysis = {
    requirements: [
      { id: 'R-1', status: 'proven' },
      { id: 'R-2', status: 'proven' },
      { id: 'R-3', status: 'unverified' },
    ],
    trace: [
      { requirementId: 'R-1', status: 'proven', tasks: [{ taskId: 'task-a', evidence: [{ runId: 'r1' }] }] },
      { requirementId: 'R-2', status: 'proven', tasks: [{ taskId: 'task-b', evidence: [{ runId: 'r2' }] }] },
      { requirementId: 'R-3', status: 'proven', tasks: [{ taskId: 'task-c', evidence: [{ runId: 'r3' }] }] },
    ],
  }
  const events = [
    { record: { kind: 'task', boardId: 'task-a', owner: { sessionId: 'backend-1' } } },
    { record: { kind: 'task', boardId: 'task-b', sessions: [{ sessionId: 'backend-2' }] } },
    { record: { kind: 'task', boardId: 'task-c', owner: { sessionId: 'docs-1' } } },
  ].map((event) => JSON.stringify(event)).join('\n') + '\n'
  writeFileSync(corpusPath, JSON.stringify(corpus))
  writeFileSync(analysisPath, JSON.stringify(analysis))
  writeFileSync(eventsPath, events)
  const run = spawnSync(process.execPath, [ANALYSE, '--corpus', corpusPath, '--json', jsonPath, '--analysis', analysisPath, '--events', eventsPath], { encoding: 'utf8' })
  return { run, jsonPath, corpusPath, analysisPath, eventsPath }
}

const dir = mkdtempSync(join(tmpdir(), 'batching-baseline-'))
try {
  const { run, jsonPath, corpusPath, analysisPath, eventsPath } = fixture(dir)
  assert.equal(run.status, 0, run.stderr)
  const report = JSON.parse(run.stdout)
  const batching = report.batching
  assert.ok(batching !== undefined, 'the report has no batching section')
  assert.equal(batching.definitions.completedRequirement.length > 0, true)
  assert.equal(batching.definitions.toolCallsPerCompletedRequirement.length > 0, true)
  assert.equal(batching.definitions.toolResultShareOfContextChars.length > 0, true)
  assert.deepEqual(batching.completedRequirementIds, ['R-1', 'R-2'])
  assert.equal(batching.completedRequirements, 2)
  assert.equal(batching.linkedTasks, 2)
  assert.equal(batching.linkedSessions, 2)
  assert.equal(batching.toolCalls, 15)
  assert.equal(batching.toolCallsPerCompletedRequirement, 7.5)
  assert.equal(batching.orchestratorSessions, 1)
  assert.deepEqual(batching.contextChars, {
    toolResultChars: 350, userMessageChars: 300, assistantTextChars: 100,
    assistantReasoningChars: 100, toolCallArgChars: 150, workChars: 650, totalChars: 1000,
  })
  assert.equal(batching.toolResultShareOfContextChars, 0.35)
  assert.equal(batching.definitions.workDurationMs.length > 0, true)
  assert.equal(batching.workDuration.sessionsWithDuration, 3)
  assert.equal(batching.workDuration.totalMs, 9500, 'the total is the sum of the timed sessions')
  assert.deepEqual(
    batching.workDuration.sessions.find((entry) => entry.id === 'backend-2').durationMs,
    null,
    'a session without timestamps reports null, not zero',
  )
  assert.equal(batching.workDuration.sessions.find((entry) => entry.id === 'orch-1').startedAt, 1000)
  assert.equal(batching.workDuration.sessions.find((entry) => entry.id === 'orch-1').finishedAt, 4000)
  assert.equal(batching.workDuration.baseline1_4.comparable, false)
  assert.equal(batching.workDuration.baseline1_4.reason.length > 0, true)
  assert.deepEqual(batching.corpusScope, {
    sessions: 4, topLevel: 2, subagent: 2, unreadable: 0, steps: 10,
    completedRequirements: 2, orchestratorSessions: 1, orchestratorSteps: 4,
  })
  assert.equal(report.structure.sessions, 4)
  assert.equal(report.effort.callsTotal, 2)
  const missing = spawnSync(process.execPath, [ANALYSE, '--corpus', corpusPath, '--analysis', join(dir, 'missing-analysis.json'), '--events', join(dir, 'missing-events.jsonl')], { encoding: 'utf8' })
  assert.equal(missing.status, 0, missing.stderr)
  const empty = JSON.parse(missing.stdout).batching
  assert.equal(empty.toolCallsPerCompletedRequirement, null, 'missing analysis must not invent a per-requirement number')
  assert.equal(empty.toolResultShareOfContextChars, 0.35, 'the corpus still yields the share without state')
  console.log('ok   batching baseline: 7.5 tool calls per completed requirement, 0.35 tool-result share, 9500 ms work duration, scope 4 sessions/10 steps/2 completions')
  console.log('ok   work duration baseline: 1.4 baseline has no duration, so duration is not comparable with it')
  console.log('batching baseline ok')
} finally {
  rmSync(dir, { recursive: true, force: true })
}
