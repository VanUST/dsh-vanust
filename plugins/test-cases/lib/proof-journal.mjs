/**
 * PURPOSE
 *   The append-only proof journal: one line per passing measured case run, derived from the
 *   case library's own stored run and never from author text. Only the case library calls the
 *   writer (recordRun in runner.mjs). A repeat pass of the same case and command on the same
 *   build adds no second entry; an entry recorded against another build is kept and never counts.
 *
 * INPUTS / OUTPUTS
 *   PROOF_JOURNAL_FILE -> workspace-relative path (docs/cases/proof-journal.ndjson).
 *   proofBuild(run) -> the build token of a measured run (tree fingerprint, else git head).
 *   appendProof(workspace, record, run) -> the new entry, or null when deduplicated/not a pass.
 *   proofsFor(workspace, { proof, build }) -> passing entries for that proof ON THAT BUILD.
 *
 * KEYWORDS
 *   proof journal, append-only, measured run, case library, deduplicate, foreign build
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { runFingerprintHash } from './run-fingerprint.mjs'

export const PROOF_JOURNAL_FILE = 'docs/cases/proof-journal.ndjson'

const text = (value) => typeof value === 'string' && value !== ''

/** The journal path under a workspace. */
export function proofJournalPath(workspace) {
  return join(workspace, PROOF_JOURNAL_FILE)
}

/** Every parsed line of the journal; malformed lines are skipped, never rewritten. */
function readEntries(workspace) {
  const file = proofJournalPath(workspace)
  if (!existsSync(file)) return []
  const entries = []
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line.trim() === '') continue
    try {
      const entry = JSON.parse(line)
      if (entry !== null && typeof entry === 'object') entries.push(entry)
    } catch {
      // An unreadable line is not a proof and does not stop the reader.
    }
  }
  return entries
}

/** The build a measured run belongs to: its complete tree fingerprint, else the git head. */
export function proofBuild(run) {
  const fingerprint = runFingerprintHash(run)
  if (fingerprint !== null) return 'tree:' + fingerprint
  return text(run?.head) ? 'head:' + run.head : null
}

/**
 * Append one proof entry from a measured run. The proof name is the case's stored run command;
 * nothing in the entry is free text supplied by a caller. Returns null for a non-passing run, a
 * run with no build, or a repeat of the same case, command and build.
 */
export function appendProof(workspace, record, run) {
  if (!text(workspace) || !text(record?.id) || run?.passed !== true || run?.mode === 'red') return null
  if (!text(record.runCommand) || !text(run.runId)) return null
  const build = proofBuild(run)
  if (build === null) return null
  const entry = {
    kind: 'proof',
    at: text(run.at) ? run.at : new Date().toISOString(),
    proof: record.runCommand,
    commandSha256: text(run.commandSha256) ? run.commandSha256 : null,
    caseId: record.id,
    runId: run.runId,
    build,
    passed: true,
    checks: Array.isArray(run.checks)
      ? run.checks.map((check) => ({ metric: check?.metric ?? null, op: check?.op ?? null, passed: check?.passed === true }))
      : [],
    requirementIds: Array.isArray(record.reqIds) ? record.reqIds.filter(text) : [],
    runBy: run.runBy ?? null,
  }
  const existing = readEntries(workspace)
  if (existing.some((line) => line.kind === 'proof' && line.caseId === entry.caseId && line.proof === entry.proof && line.build === entry.build)) return null
  mkdirSync(dirname(proofJournalPath(workspace)), { recursive: true })
  appendFileSync(proofJournalPath(workspace), JSON.stringify(entry) + '\n', 'utf8')
  return entry
}

/** Passing proofs for one check on one build; entries from another build never count. */
export function proofsFor(workspace, { proof, build } = {}) {
  if (!text(workspace) || !text(proof) || !text(build)) return []
  return readEntries(workspace).filter((entry) => entry.kind === 'proof' && entry.proof === proof && entry.build === build && entry.passed === true)
}
