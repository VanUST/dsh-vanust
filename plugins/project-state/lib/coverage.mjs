/**
 * PURPOSE
 *   Build the coverage matrix the state core owns: one row per analysis requirement (with or
 *   without a REQ mirror), the cases resolvable to that exact (initiative, requirementId) pair,
 *   the cases whose link cannot be resolved, and the last measured run of each case with the
 *   fingerprint that run measured. This module never writes and never resolves links from
 *   accepted evidence or lastVerified.
 *
 * INPUTS / OUTPUTS
 *   collectCoverage(cwd) reads the three inputs - docs/analysis/*.json, docs/cases/*.json and
 *   state/req/*.md - and returns their records, their byte digests and whether every readable
 *   file parsed. Unreadable analysis/case input makes the projection INCOMPLETE (complete:false),
 *   never an empty matrix; a valid empty workspace is complete with zero rows.
 *
 *   coverageProjection(input, {generatedAt}) -> the JSON document written to
 *   state/views/coverage.json. Rows carry initiative, requirementId, case, state, run, runState,
 *   fingerprint, reason; unresolved carries case and reason.
 *
 * RESOLUTION
 *   A case binds through case.analysisRef first, then through a REQ mirror id (reqId), and only
 *   then through an old direct requirement id when exactly one analysis pair carries that id.
 *   Two mirrors of the same pair are one pair; a bare id shared by two pairs is ambiguous and is
 *   listed as unresolved, never counted for either. A corrupt mirror is "mirror reference
 *   invalid", not "no case".
 *
 * KEYWORDS
 *   coverage matrix, requirement pair, unresolved link, last measured run, run fingerprint
 */

import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { parse } from './format.mjs'
import { runFingerprint } from './run-fingerprint.mjs'

export const COVERAGE_SCHEMA_VERSION = 1

const CLOSED = new Set(['superseded', 'deprecated'])
const sha256 = (value) => createHash('sha256').update(value).digest('hex')
const pairKey = (initiative, requirementId) => String(initiative) + '#' + String(requirementId)

/**
 * Sorted file names under one input directory. A MISSING directory is a valid empty
 * workspace; any other failure (ENOTDIR when the path is a file, EACCES, ...) is a read
 * problem, because an unreadable input is not the same as an input with no files.
 */
async function namesIn(cwd, rel, suffix) {
  try {
    return { names: (await readdir(join(cwd, rel))).filter((name) => name.endsWith(suffix)).sort() }
  } catch (error) {
    if (error?.code === 'ENOENT') return { names: [] }
    return { names: [], problem: rel + ': directory unreadable (' + String(error?.code ?? error?.message ?? error) + ')' }
  }
}

/**
 * Read one input group: the files' digests, the parsed records and the parse problems.
 * A file is in the digest even when unreadable (sha256:null), so a same-size replacement or a
 * recovery is a different digest.
 */
async function readGroup(cwd, rel, suffix, reader) {
  const listing = await namesIn(cwd, rel, suffix)
  const names = listing.names
  const entries = []
  const records = []
  const problems = listing.problem === undefined ? [] : [listing.problem]
  for (const name of names) {
    let bytes
    try {
      bytes = await readFile(join(cwd, rel, name))
    } catch (error) {
      entries.push({ path: name, sha256: null })
      problems.push(rel + '/' + name + ': unreadable (' + (error instanceof Error ? error.message : String(error)) + ')')
      continue
    }
    entries.push({ path: name, sha256: sha256(bytes) })
    const parsed = reader(bytes, name)
    if (parsed.ok === true) records.push(parsed.value)
    else problems.push(parsed.message)
  }
  return { records, entries, digest: sha256(JSON.stringify(entries)), problems }
}

const REQUIREMENT_KINDS = new Set(['BR', 'FR', 'NFR'])
const REQUIREMENT_STATUSES = new Set(['unverified', 'planned', 'proven', 'violated', 'deferred', 'withdrawn', 'superseded', 'rejected'])

/** A case record: a JSON object with a non-empty id. */
function jsonReader(bytes, name) {
  try {
    const value = JSON.parse(bytes.toString('utf8'))
    if (value === null || typeof value !== 'object' || Array.isArray(value) || typeof value.id !== 'string' || value.id === '') {
      return { ok: false, message: name + ': no record id' }
    }
    return { ok: true, value }
  } catch (error) {
    return { ok: false, message: name + ': ' + (error instanceof Error ? error.message : String(error)) }
  }
}

/**
 * An analysis record: the same id plus the requirements array its contract requires. An entry
 * that cannot be a requirement is a read problem, not a row that silently disappears; the
 * matrix then reports itself incomplete instead of drawing a smaller truth.
 */
function analysisReader(bytes, name) {
  let value
  try {
    value = JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    return { ok: false, message: name + ': ' + (error instanceof Error ? error.message : String(error)) }
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value) || typeof value.id !== 'string' || value.id === '') {
    return { ok: false, message: name + ': no record id' }
  }
  if (!Array.isArray(value.requirements)) return { ok: false, message: name + ': requirements is not an array' }
  for (const [at, entry] of value.requirements.entries()) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return { ok: false, message: name + ': requirements[' + at + '] is not an object' }
    if (typeof entry.id !== 'string' || entry.id === '') return { ok: false, message: name + ': requirements[' + at + '] has no id' }
    if (typeof entry.kind !== 'string' || !REQUIREMENT_KINDS.has(entry.kind.toUpperCase())) {
      return { ok: false, message: name + ': requirements[' + at + '].kind is not BR, FR or NFR' }
    }
    const status = entry.status === undefined ? 'unverified' : entry.status
    if (typeof status !== 'string' || !REQUIREMENT_STATUSES.has(status)) {
      return { ok: false, message: name + ': requirements[' + at + '].status is not allowed' }
    }
  }
  return { ok: true, value }
}

function mirrorReader(bytes, name) {
  const fallbackId = name.replace(/\.md$/, '')
  const parsed = parse(bytes.toString('utf8'))
  if (parsed.ok !== true) return { ok: true, value: { id: fallbackId, pair: null, error: true, message: String(parsed.error ?? 'frontmatter_invalid') } }
  const frontmatter = parsed.frontmatter ?? {}
  const id = typeof frontmatter.id === 'string' && frontmatter.id !== '' ? frontmatter.id : fallbackId
  const ref = frontmatter.analysisRef
  const pair = ref !== null && typeof ref === 'object' && typeof ref.initiative === 'string' && ref.initiative !== ''
    && typeof ref.requirementId === 'string' && ref.requirementId !== ''
    ? { initiative: ref.initiative, requirementId: ref.requirementId }
    : null
  return { ok: true, value: { id, pair, error: pair === null, message: pair === null ? 'analysisRef is missing or empty' : '' } }
}

/** Read the three inputs the matrix is derived from. Never throws for a missing directory. */
export async function collectCoverage(cwd) {
  const [analysis, cases, mirrors] = await Promise.all([
    readGroup(cwd, 'docs/analysis', '.json', analysisReader),
    readGroup(cwd, 'docs/cases', '.json', jsonReader),
    readGroup(cwd, 'state/req', '.md', mirrorReader),
  ])
  // A physical mirror read failure hides a link just as a corrupt case file hides a row, so it
  // makes the projection incomplete. A READABLE mirror with a bad analysisRef is not a read
  // failure: its cases appear in unresolved and the rest of the matrix stays trustworthy.
  const problems = [...analysis.problems, ...cases.problems, ...mirrors.problems]
  return {
    analysis: analysis.records,
    cases: cases.records,
    mirrors: mirrors.records,
    inputs: { analysis: analysis.digest, cases: cases.digest, mirrors: mirrors.digest },
    complete: problems.length === 0,
    problems,
  }
}

/** The last recorded run of a case, excluding a refusal that happened before the command ran. */
function lastRunOf(record) {
  const runs = (Array.isArray(record?.runs) ? record.runs : []).filter((run) => run !== null && typeof run === 'object' && typeof run.runId === 'string' && run.runId !== '')
  for (let index = runs.length - 1; index >= 0; index -= 1) {
    const run = runs[index]
    if (run.mode === 'refused' || run.refused === true || run.started === false) continue
    return run
  }
  return null
}

/** The run state cell: control red and wrong-product red are different failures. */
function runStateOf(run) {
  if (run === null) return 'not run'
  // THE STORED SHAPE has mode, exitCode and passed (runner.mjs). A legacy or hand-written row
  // with none of them is not evidence of a completed run: it stays unknown instead of passing.
  const hasOutcome = typeof run.passed === 'boolean' || typeof run.mode === 'string' || typeof run.exitCode === 'number'
  if (!hasOutcome) return 'outcome unknown'
  const failed = run.passed === false || run.mode === 'red' || (typeof run.exitCode === 'number' && run.exitCode !== 0)
  if (!failed) {
    if (run.passed === true || run.mode === 'green' || run.exitCode === 0) return 'passed'
    return 'outcome unknown'
  }
  if (run.redSource === 'negative-control') return 'negative control'
  if (run.redSource === 'wrong-product') return 'wrong product'
  return 'failed'
}

function rowOf(pair, record, state, reason) {
  const run = record === null ? null : lastRunOf(record)
  return {
    initiative: pair.initiative,
    requirementId: pair.requirementId,
    case: record === null ? '' : String(record.id ?? ''),
    state,
    run: run === null ? '' : run.runId,
    runState: runStateOf(run),
    fingerprint: run === null ? 'unknown' : (runFingerprint(run)?.hash ?? 'unknown'),
    reason,
  }
}

/**
 * Resolve one case to an exact analysis pair.
 *
 * @returns {{ok:true, key:string}|{ok:false, reason:string}}
 */
function linkOf(record, pairs, mirrors) {
  const ref = record?.analysisRef
  if (ref !== null && typeof ref === 'object' && typeof ref.initiative === 'string' && typeof ref.requirementId === 'string') {
    const key = pairKey(ref.initiative, ref.requirementId)
    return pairs.has(key) ? { ok: true, key } : { ok: false, reason: 'unknown requirement ' + key }
  }
  const reqId = typeof record?.reqId === 'string' ? record.reqId.trim() : ''
  if (reqId === '') return { ok: false, reason: 'no link' }
  const mirror = mirrors.get(reqId)
  if (mirror !== undefined) {
    if (mirror.error === true) return { ok: false, reason: 'mirror reference invalid' }
    const key = pairKey(mirror.pair.initiative, mirror.pair.requirementId)
    return pairs.has(key) ? { ok: true, key } : { ok: false, reason: 'unknown requirement ' + key }
  }
  const matches = [...pairs.values()].filter((pair) => pair.requirementId === reqId)
  if (matches.length === 0) return { ok: false, reason: 'unknown requirement ' + reqId }
  if (matches.length > 1) return { ok: false, reason: 'ambiguous: ' + matches.length + ' pairs share requirement ' + reqId }
  return { ok: true, key: pairKey(matches[0].initiative, matches[0].requirementId) }
}

/** Build the derived document; pure over collectCoverage's output. */
export function coverageProjection(input, options = {}) {
  const requirements = []
  const pairs = new Map()
  for (const record of Array.isArray(input?.analysis) ? input.analysis : []) {
    for (const raw of Array.isArray(record?.requirements) ? record.requirements : []) {
      const requirementId = raw !== null && typeof raw === 'object' && typeof raw.id === 'string' ? raw.id : ''
      if (requirementId === '') continue
      const key = pairKey(record.id, requirementId)
      if (pairs.has(key)) continue
      const pair = { initiative: String(record.id), requirementId }
      pairs.set(key, pair)
      requirements.push(pair)
    }
  }
  requirements.sort((left, right) => left.initiative.localeCompare(right.initiative) || left.requirementId.localeCompare(right.requirementId))

  const mirrors = new Map()
  for (const mirror of Array.isArray(input?.mirrors) ? input.mirrors : []) {
    if (typeof mirror?.id === 'string' && mirror.id !== '') mirrors.set(mirror.id, mirror)
  }

  const bound = new Map()
  const unresolved = []
  for (const record of Array.isArray(input?.cases) ? input.cases : []) {
    const id = String(record?.id ?? '')
    if (id === '') continue
    const link = linkOf(record, pairs, mirrors)
    if (link.ok !== true) {
      unresolved.push({ case: id, reason: link.reason })
      continue
    }
    if (!bound.has(link.key)) bound.set(link.key, [])
    bound.get(link.key).push(record)
  }
  unresolved.sort((left, right) => left.case.localeCompare(right.case))

  const rows = []
  for (const pair of requirements) {
    const key = pairKey(pair.initiative, pair.requirementId)
    const records = (bound.get(key) ?? []).slice().sort((left, right) => String(left.id).localeCompare(String(right.id)))
    const active = records.filter((record) => !CLOSED.has(String(record.status ?? 'unverified')))
    const history = records.filter((record) => CLOSED.has(String(record.status ?? '')))
    if (active.length === 0) rows.push(rowOf(pair, null, 'uncovered', 'no active case'))
    for (const record of active) rows.push(rowOf(pair, record, String(record.status ?? 'unverified'), ''))
    for (const record of history) rows.push(rowOf(pair, record, 'history: ' + String(record.status), 'retired case'))
  }

  return {
    schemaVersion: COVERAGE_SCHEMA_VERSION,
    complete: input?.complete === true,
    generatedAt: typeof options.generatedAt === 'string' ? options.generatedAt : null,
    inputs: {
      analysis: String(input?.inputs?.analysis ?? ''),
      cases: String(input?.inputs?.cases ?? ''),
      mirrors: String(input?.inputs?.mirrors ?? ''),
    },
    requirements,
    rows,
    unresolved,
  }
}


