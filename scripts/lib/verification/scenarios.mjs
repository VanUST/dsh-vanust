import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { asLegacyRow, close, harness, recordCase, session, task, verdictOf } from './tree.mjs'

// ---------------------------------------------------------------------------------------------
// The scenarios. Each takes one tree and returns the close verdict plus the detail the reader
// needs; the caller runs it against both trees.
// ---------------------------------------------------------------------------------------------

async function selfAuthoredManual(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'backend', 'The probe passes')
  const observed = await h.tools.case_verify.execute({
    id: record.id,
    expectedRevision: record.revision,
    passed: true,
    evidence: { command: 'node run-probe.mjs', output: 'probe ok', exitCode: 0 },
    redFirst: { command: 'node run-probe.mjs', output: 'probe broke', exitCode: 1 },
  }, session(h.cwd, 'backend'))
  const closed = close(h, row.id)
  return { ...verdictOf(closed), status: observed.case?.status ?? observed.code }
}

async function manualConfirmExitZero(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  const observed = await h.tools.case_verify.execute({
    id: record.id,
    expectedRevision: record.revision,
    passed: true,
    evidence: { command: 'node run-probe.mjs', output: 'probe ok', exitCode: 0 },
    redFirst: { command: 'node run-probe.mjs', output: 'probe broke', exitCode: 1 },
  }, session(h.cwd, 'reviewer'))
  const closed = close(h, row.id)
  return { ...verdictOf(closed), status: observed.case?.status ?? observed.code }
}

async function automationSwitchedOff(tree) {
  const h = harness(tree)
  const row = task(h)
  const record = await recordCase(h, row.id, 'orchestrator', 'The probe passes')
  // The case has NOT been measured: switching automation off is how the implementer turns "nobody
  // ran this" into "there is nothing to run", after which a manual pass is all the library asks.
  const off = await h.tools.case_update.execute({
    human: { what: 'проверка выключения автоматизации', why: 'кейс должен быть изменён', status: 'проверено', fromYou: 'ничего' },
    id: record.id,
    expectedRevision: record.revision,
    automated: false,
    reason: 'it is documented now',
  }, session(h.cwd, 'orchestrator'))
  if (off.ok === true) {
    const current = await h.tools.case_get.execute({ id: record.id }, session(h.cwd, 'orchestrator'))
    await h.tools.case_verify.execute({
      id: record.id,
      expectedRevision: current.case.revision,
      passed: true,
      evidence: { command: 'node run-probe.mjs', output: 'probe ok', exitCode: 0 },
    }, session(h.cwd, 'orchestrator'))
  }
  const closed = close(h, row.id)
  return { ...verdictOf(closed), edit: off.ok === true ? 'automation switched off' : String(off.code) }
}

async function legacyVerified(tree) {
  const h = harness(tree)
  const row = task(h)
  const dir = join(h.cwd, 'docs', 'cases')
  mkdirSync(dir, { recursive: true })
  // The shape a library written before P0 holds: verified, no author, no run, no test hash. It is
  // written straight to disk because that is exactly what an old library contains.
  writeFileSync(join(dir, 'legacy-probe.json'), `${JSON.stringify({
    schemaVersion: 1,
    id: 'legacy-probe',
    title: 'Verified before provenance was recorded',
    requirement: 'The probe reports the expected outcome',
    expected: 'the probe exits 0',
    kind: 'regression',
    source: 'agent',
    automated: true,
    testPath: 'run-probe.mjs',
    runCommand: 'node run-probe.mjs',
    status: 'verified',
    reqId: 'REQ-900',
    authorRole: 'BACKEND',
    linkedTaskId: row.id,
    surfaceFiles: [],
    revision: 2,
    steps: ['run it'],
    tags: [],
    history: [],
    evidence: {},
    lastVerified: { at: '2026-01-01T00:00:00.000Z', command: 'node probe.mjs', exitCode: 0, runId: 'old-run-1', source: 'runner' },
    runs: [],
  }, null, 2)}\n`, 'utf8')
  asLegacyRow(h, row.id)
  const closed = close(h, row.id)
  return verdictOf(closed)
}

async function handWrittenVerification(tree) {
  const h = harness(tree)
  const row = task(h)
  // Every field a verified case would carry, typed by hand: no run ever happened.
  const dir = join(h.cwd, 'docs', 'cases')
  mkdirSync(dir, { recursive: true })
  const command = 'node probe.mjs'
  writeFileSync(join(dir, 'typed-in.json'), `${JSON.stringify({
    schemaVersion: 1,
    id: 'typed-in',
    title: 'Typed in by hand',
    requirement: 'The probe reports the expected outcome',
    expected: 'the probe exits 0',
    kind: 'regression',
    source: 'agent',
    automated: true,
    purpose: 'acceptance',
    testPath: 'probe.mjs',
    runCommand: command,
    status: 'verified',
    reqId: 'REQ-900',
    authorRole: 'orchestrator',
    authorPreset: 'orchestrator',
    authorSessionId: 'sess-orchestrator',
    linkedTaskId: row.id,
    surfaceFiles: [{ path: 'probe.mjs', sha256: 'unused-by-this-check' }],
    runs: [],
    lastVerified: {
      at: '2026-01-01T00:00:00.000Z',
      command,
      exitCode: 0,
      runId: 'never-ran-1',
      source: 'runner',
      runBy: { preset: 'reviewer', sessionId: 'sess-reviewer', taskId: row.id },
    },
    revision: 3,
    steps: ['run it'],
    tags: [],
    history: [],
    evidence: {},
  }, null, 2)}\n`, 'utf8')
  asLegacyRow(h, row.id)
  const closed = close(h, row.id)
  return verdictOf(closed)
}

export { selfAuthoredManual, manualConfirmExitZero, automationSwitchedOff, legacyVerified, handWrittenVerification }
