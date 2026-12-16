import { defineTool } from '@deepseek-ai/dsh-tools'
import { KINDS, OUTPUT, STATUSES, checkRevision, guarded, name, requireStrings, summary } from './test-cases-rules.mjs'
import { workingDir } from './test-cases-helpers.mjs'
import { CLOSED, Refusal, appendAudit, deprecateCase, readCase, readCases, removeCaseFile, writeCase } from './store.mjs'
import { checkCase } from './journal.mjs'
import { existsSync, readdirSync } from 'node:fs'
import { driftFor } from './schema.mjs'
import { relative } from 'node:path'
import { runMutation } from './mutation.mjs'

export function createToolsLifecycle(fields) {
  const { dirFor, gate, mirror, record, run } = fields
  const list = defineTool({
    name: 'case_list',
    description: 'List cases in this workspace library, optionally filtered by status, kind, source, tag or automated flag. Returns summaries; use case_get for the full record and history.',
    parameters: {
      status: { type: 'string', enum: STATUSES }, kind: { type: 'string', enum: KINDS },
      source: { type: 'string', enum: ['human', 'agent'] }, tag: { type: 'string' }, automated: { type: 'boolean' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      const rows = readCases(dirFor(exec.agent))
      const cases = rows.filter((row) => row.record !== undefined).map((row) => row.record)
      const counts = {}
      for (const record of cases) counts[record.status] = (counts[record.status] ?? 0) + 1
      const filtered = cases.filter((record) => (args.status === undefined || record.status === args.status)
        && (args.kind === undefined || record.kind === args.kind)
        && (args.source === undefined || record.source === args.source)
        && (args.automated === undefined || record.automated === args.automated)
        && (args.tag === undefined || (record.tags ?? []).includes(args.tag)))
      filtered.sort((a, b) => String(a.id).localeCompare(String(b.id)))
      const unreadable = rows.filter((row) => row.error !== undefined).map((row) => ({ id: row.id, code: row.error }))
      return { ok: true, total: filtered.length, library: cases.length, counts, cases: filtered.map(summary), unreadable }
    }),
  })

  const get = defineTool({
    name: 'case_get',
    description: 'Read one case in full: requirement, steps, expected, automation fields, evidence, surface hashes, revision and history, plus the directory of the last measured run and of the last manual observation (directories.lastRun / directories.lastObservation).',
    parameters: { id: { type: 'string', required: true } },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      requireStrings(args, ['id'])
      const readDir = dirFor(exec.agent)
      const { record, path } = readCase(readDir, args.id)
      // THE JOURNAL, WHEN THERE IS ONE. A file that changed without a recorded write is reported
      // by name: the bytes on disk are not the bytes the journal last saw. A case written before
      // the journal existed (or by hand) has no event and reads as legacy - readable, not signed.
      const journal = checkCase(readDir, record.id, path)
      if (journal.status === 'mismatch' || journal.status === 'broken') {
        throw new Refusal('CASE_JOURNAL_MISMATCH', journal.detail ?? 'the case does not match its journal')
      }
      // The directory is what tells two otherwise identical runs apart: a red taken in a copy of
      // the tree and a green taken here are the same command in two different trees.
      const where = (entry) => (entry === null || entry === undefined || typeof entry.cwd !== 'string' || entry.cwd === ''
        ? null
        : { cwd: entry.cwd, cwdRelative: typeof entry.cwdRelative === 'string' ? entry.cwdRelative : null, at: entry.at ?? null, ...(typeof entry.runId === 'string' ? { runId: entry.runId } : {}) })
      const runs = Array.isArray(record.runs) ? record.runs : []
      const lastRun = runs.length > 0 ? runs[runs.length - 1] : null
      const observation = record.evidence?.run ?? record.evidence?.observation ?? null
      return { ok: true, case: record, directories: { lastRun: where(lastRun), lastObservation: where(observation) } }
    }),
  })

  const supersede = defineTool({
    name: 'case_supersede',
    description: 'Mark a case superseded by a newer case (they contradict). The old record stays with status superseded and supersededBy; nothing is deleted.',
    parameters: {
      id: { type: 'string', required: true }, expectedRevision: { type: 'number', required: true },
      by: { type: 'string', required: true, description: 'Id of the replacement case.' },
      reason: { type: 'string', description: 'Why the new case contradicts the old one.' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      requireStrings(args, ['id', 'by'])
      const dir = dirFor(exec.agent)
      const { record } = readCase(dir, args.id)
      checkRevision(record, args.expectedRevision)
      if (args.id === args.by) throw new Refusal('SELF_SUPERSEDE', 'a case cannot supersede itself')
      readCase(dir, args.by)
      record.status = 'superseded'
      record.supersededBy = args.by
      record.supersedeReason = args.reason ?? null
      record.revision += 1
      record.updatedAt = new Date().toISOString()
      record.history = [...(record.history ?? []), { revision: record.revision - 1, at: record.updatedAt, editedBy: exec.actor === 'human' ? 'human' : 'agent', action: 'superseded', by: args.by, reason: args.reason ?? null }]
      writeCase(dir, record)
      return { ok: true, case: summary(record) }
    }),
  })

  const deprecate = defineTool({
    name: 'case_deprecate',
    description: 'Deprecate a case with a required reason. The record and its requirement stay; status becomes deprecated and edits/verifications refuse CASE_CLOSED.',
    parameters: {
      id: { type: 'string', required: true }, expectedRevision: { type: 'number', required: true },
      reason: { type: 'string', required: true },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['id', 'reason'])
      // The tool keeps its compare-and-set: a model that did not read the case first is refused
      // here, while the CLI (one reader, one writer) lets the store read the case itself.
      if (!Number.isInteger(args.expectedRevision)) throw new Refusal('REVISION_REQUIRED', 'expectedRevision is required (read the case first; the library is compare-and-set)')
      // The SAME store path the CLI uses: one retirement implementation, so the shell and the
      // model cannot disagree about the refusals, the revision or the history entry.
      const { record } = deprecateCase(dirFor(exec.agent), args.id, { reason: args.reason, expectedRevision: args.expectedRevision, editedBy: exec.actor === 'human' ? 'human' : 'agent' })
      // THE REGISTER LEARNS IT TOO, as it does for every other write: a retired case whose TEST
      // row stayed 'unverified' would keep counting as live work in the projections.
      const testMirror = await mirror(exec.agent, record)
      return { ok: true, case: summary(record), ...(testMirror === null ? {} : { testMirror }) }
    }),
  })

  const drift = defineTool({
    name: 'case_drift',
    description: 'Check the library against the workspace NOW: rehash every recorded surface file and check every automated test path. A changed file marks the case stale (needs re-verification); a missing test degrades it to documented-only with a reason and marks it stale. Nothing is deleted. Pass an id to check one case, or omit for all.',
    parameters: { id: { type: 'string', description: 'Optional single case id.' } },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      const dir = dirFor(exec.agent)
      const workspace = workingDir(exec.agent)
      if (!existsSync(dir)) return { ok: true, findings: [], checked: 0 }
      const ids = typeof args.id === 'string' && args.id !== ''
        ? [args.id]
        : readdirSync(dir).filter((file) => file.endsWith('.json')).map((file) => file.slice(0, -'.json'.length))
      const findings = []
      for (const id of ids) {
        let record
        try {
          ;({ record } = readCase(dir, id))
        } catch (error) {
          // A malformed or hostile file is a FINDING, not the end of the sweep - one bad file
          // must not hide every other case.
          findings.push({ id, error: error instanceof Refusal ? error.code : 'CASE_UNREADABLE', message: String(error?.message ?? error) })
          continue
        }
        const result = driftFor(record, workspace)
        const now = new Date().toISOString()
        const missingTest = result.missingTest === true
        const alreadyDegraded = record.degraded === true && record.status === 'stale'
        const statusChanged = result.status !== null && result.status !== record.status
        // Idempotent: a case already stale (or already degraded) with the same files unchanged
        // is not rewritten, so repeated drift runs do not churn revisions.
        // A status of null means the case is not in a state that can go stale (unverified,
        // superseded, deprecated). A missing test is still reported in the finding, but it must
        // not rewrite a record that never verified anything.
        if (missingTest && result.status !== null && !alreadyDegraded) {
          record.automated = false
          record.degraded = true
          record.reason = `test file missing: ${record.testPath}; degraded to documented-only on ${now}`
          record.status = 'stale'
          record.needsReverification = { at: now, changedFiles: result.changedFiles, reason: result.reason }
          record.revision += 1
          record.updatedAt = now
          record.history = [...(record.history ?? []), { revision: record.revision - 1, at: now, editedBy: 'agent', action: 'degraded', reason: record.reason }]
          writeCase(dir, record)
        } else if (statusChanged && result.status !== null) {
          record.status = result.status
          record.needsReverification = { at: now, changedFiles: result.changedFiles, reason: result.reason }
          record.revision += 1
          record.updatedAt = now
          record.history = [...(record.history ?? []), { revision: record.revision - 1, at: now, editedBy: 'agent', action: 'stale', reason: result.reason }]
          writeCase(dir, record)
        } else if (result.status !== null) {
          findings.push({ id: record.id, status: record.status, changedFiles: result.changedFiles, missingTest: result.missingTest, reason: result.reason })
          continue
        }
        if (result.status !== null) findings.push({ id: record.id, status: record.status, changedFiles: result.changedFiles, missingTest: result.missingTest, reason: result.reason })
      }
      return { ok: true, checked: ids.length, findings }
    }),
  })

  /**
   * Permanently remove a CLOSED case.
   *
   * The library's rule was "never delete", but the owner now needs to retire deprecated and
   * superseded records. Removal is the only destructive verb and is deliberately narrow:
   * terminal status only, compare-and-set with the revision the caller read, and an append-only
   * audit line before the file is unlinked. Active/open cases are refused, never silently
   * degraded.
   */
  const remove = defineTool({
    name: 'case_remove',
    description: 'Permanently remove a DEPRECATED or SUPERSEDED case with compare-and-set. Active/open cases are refused (CASE_NOT_REMOVABLE). The removal is written to docs/cases/.removed.jsonl before the case file is unlinked.',
    parameters: {
      id: { type: 'string', required: true },
      expectedRevision: { type: 'number', required: true },
      removedBy: { type: 'string', enum: ['human', 'agent'], description: 'Who removed the case. Default agent.' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(() => {
      requireStrings(args, ['id'])
      const dir = dirFor(exec.agent)
      const workspace = workingDir(exec.agent)
      const { record, path } = readCase(dir, args.id)
      // Do NOT use checkRevision: it refuses closed cases, and closed cases are exactly the
      // ones this verb exists for. Revision checks are repeated here without the status gate.
      if (!Number.isInteger(args.expectedRevision)) throw new Refusal('REVISION_REQUIRED', 'expectedRevision is required (read the case first; removal is compare-and-set)')
      if (record.revision !== args.expectedRevision) {
        throw new Refusal('REVISION_CONFLICT', `case "${record.id}" is at revision ${record.revision}, not ${args.expectedRevision}`, { currentRevision: record.revision })
      }
      if (!CLOSED.has(record.status)) {
        throw new Refusal('CASE_NOT_REMOVABLE', `case "${record.id}" is ${record.status}; only deprecated or superseded cases can be removed`)
      }
      const removedBy = args.removedBy === 'human' || exec.actor === 'human' ? 'human' : 'agent'
      const audit = { at: new Date().toISOString(), id: record.id, title: record.title, status: record.status, revision: record.revision, removedBy }
      // Audit first: a failed audit write must not destroy the only copy of the record.
      appendAudit(dir, '.removed.jsonl', audit)
      removeCaseFile(dir, record.id)
      return { ok: true, removed: audit, path: relative(workspace, path) }
    }),
  })

  const mutate = defineTool({
    name: 'case_mutate',
    description: 'MEASURE whether a case catches a regression: copy the workspace to a disposable directory, apply a mutation command there, run the case stored command, and record the measurement on the case. caught=true when the case failed on the mutation; caught=false when it stayed green (the case did not catch it). The working tree is untouched.',
    parameters: {
      id: { type: 'string', required: true },
      expectedRevision: { type: 'number', required: true, description: 'The revision you read; the measurement is compare-and-set.' },
      mutation: { type: 'string', required: true, description: 'Shell command that introduces the break in the disposable copy, e.g. sed -i ... or a small node script.' },
      timeoutMs: { type: 'number', description: 'Per-command timeout in ms (default 120000).' },
    },
    output: OUTPUT,
    execute: (args, exec) => guarded(async () => {
      requireStrings(args, ['id', 'mutation'])
      const dir = dirFor(exec.agent)
      const workspace = workingDir(exec.agent)
      const { record } = readCase(dir, args.id)
      checkRevision(record, args.expectedRevision)
      if (record.automated !== true || typeof record.runCommand !== 'string' || record.runCommand.trim() === '') {
        throw new Refusal('NOT_AUTOMATED', 'mutation measurement needs an automated case with a stored runCommand')
      }
      const result = runMutation({ workspace, runCommand: record.runCommand, mutation: args.mutation, timeoutMs: Number.isInteger(args.timeoutMs) ? args.timeoutMs : 120000 })
      if (result.applied !== true) throw new Refusal('MUTATION_FAILED', 'the mutation command failed in the disposable copy, so nothing was measured')
      const measurement = {
        at: new Date().toISOString(),
        by: exec.actor === 'human' ? 'human' : 'agent',
        mutation: args.mutation,
        mutationExit: result.mutationExit,
        exitCode: result.exitCode,
        caught: result.caught === true,
        output: String(result.output ?? '').slice(-4000),
      }
      record.mutations = [...(Array.isArray(record.mutations) ? record.mutations : []), measurement]
      record.revision += 1
      record.updatedAt = measurement.at
      writeCase(dir, record)
      return { ok: true, caught: measurement.caught, measurement, revision: record.revision }
    }),
  })

  return { deprecate, drift, get, list, mutate, remove, supersede }
}
