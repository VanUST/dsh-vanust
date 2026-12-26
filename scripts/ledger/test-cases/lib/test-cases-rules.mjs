import { CLOSED, Refusal } from './store.mjs'
import { relative, resolve } from 'node:path'
import { statSync } from 'node:fs'

export function callerIdentity(exec, env, args) {
  const human = exec !== null && typeof exec === 'object' && exec.actor === 'human'
  const session = exec?.agent?.session
  const header = session?.header ?? {}
  const sessionId = typeof session?.id === 'string' && session.id !== '' ? session.id : null
  let preset = ''
  try {
    const resolved = typeof env?.presetFor === 'function' ? env.presetFor(exec?.agent) : undefined
    if (typeof resolved === 'string') preset = resolved.trim()
  } catch {
    preset = ''
  }
  if (preset === '' && typeof header.agentPreset === 'string') preset = header.agentPreset.trim()
  const named = typeof args?.authorPreset === 'string' ? args.authorPreset.trim() : ''
  if (!human) {
    // An agent that names an author other than itself is forging provenance; one that names its
    // own preset gains nothing, so both go through the session value.
    if (named !== '' && preset !== '' && named !== preset) {
      throw new Refusal('AUTHOR_IMMUTABLE', `authorPreset comes from the calling session (${preset}); an agent cannot record or edit a case under a different author`)
    }
    return { authorPreset: preset === '' ? 'agent' : preset, authorSessionId: sessionId, human }
  }
  return { authorPreset: named !== '' ? named : (preset === '' ? 'human' : preset), authorSessionId: sessionId, human }
}

export function resolveCwd(workspace, value) {
  if (value === undefined || value === null || value === '') return { cwd: workspace, cwdRelative: '.' }
  if (typeof value !== 'string') throw new Refusal('CWD_INVALID', 'cwd must be a string: an absolute path, or one relative to the session workspace')
  if (value.trim() === '') return { cwd: workspace, cwdRelative: '.' }
  const cwd = resolve(workspace, value)
  let stat
  try {
    stat = statSync(cwd)
  } catch {
    throw new Refusal('CWD_NOT_FOUND', `cwd does not exist: ${cwd}`)
  }
  if (!stat.isDirectory()) throw new Refusal('CWD_NOT_FOUND', `cwd is not a directory: ${cwd}`)
  return { cwd, cwdRelative: relative(workspace, cwd).split('\\').join('/') || '.' }
}

export function requireEvidence(evidence, label, workspace = process.cwd()) {
  if (evidence === null || typeof evidence !== 'object') throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence is required: { command, output, exitCode, at?, cwd? }`)
  for (const field of ['command', 'output']) {
    if (typeof evidence[field] !== 'string' || evidence[field].trim() === '') throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence needs \`${field}\``)
  }
  if (!Number.isInteger(evidence.exitCode)) throw new Refusal('EVIDENCE_REQUIRED', `${label} evidence needs an integer \`exitCode\``)
  // WHERE the observation was taken travels with it, exactly as it does for a measured run: an
  // observation taken in a copy of the tree and one taken in this checkout are not the same claim.
  const tree = resolveCwd(workspace, evidence.cwd)
  return {
    command: evidence.command,
    output: String(evidence.output).slice(0, 8000),
    exitCode: evidence.exitCode,
    at: typeof evidence.at === 'string' && evidence.at !== '' ? evidence.at : new Date().toISOString(),
    cwd: tree.cwd,
    cwdRelative: tree.cwdRelative,
  }
}

/** Require the caller's expected revision to match the file. */
export function checkRevision(record, expectedRevision) {
  if (!Number.isInteger(expectedRevision)) throw new Refusal('REVISION_REQUIRED', 'expectedRevision is required (read the case first; the library is compare-and-set)')
  if (record.revision !== expectedRevision) {
    throw new Refusal('REVISION_CONFLICT', `case "${record.id}" is at revision ${record.revision}, not ${expectedRevision}`, { currentRevision: record.revision })
  }
  if (CLOSED.has(record.status)) throw new Refusal('CASE_CLOSED', `case "${record.id}" is ${record.status}; record a new case instead`)
}
