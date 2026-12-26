/**
 * PURPOSE
 *   Commit a document-intake case into the case library through the same store writer and
 *   compare by id; an existing case is updated only when its intake fields changed.
 * INPUTS
 *   workspace cwd, one parsed case entity, optional config (library dir).
 * OUTPUTS
 *   readDocumentCases(cwd) -> case records; intakeCaseFields(entity) -> canonical fields;
 *   commitDocumentCase(cwd, entity) -> {ok, id, action, revision} or a refusal value.
 * KEYWORDS
 *   document intake, case library, writeCase, idempotent, revision
 *
 * ACCEPTS: R-INTAKE
 * PROOF: none
 */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Refusal, libraryDir, readCase, readCases, safeCaseId, writeCase } from './store.mjs'
import { mirrorCase } from '../mirror.mjs'

const textOf = (value) => typeof value === 'string' ? value.trim() : ''
const stringsOf = (value) => Array.isArray(value) ? value.filter((entry) => typeof entry === 'string').map((entry) => entry.trim()).filter((entry) => entry !== '') : []

/** Canonical case fields derived from one document entity; no document identity is included. */
export function intakeCaseFields(entity = {}) {
  const title = textOf(entity.title) || textOf(entity.id)
  const requirement = textOf(entity.requirement) || textOf(entity.text) || title
  const expected = textOf(entity.expected) || textOf(entity.text) || requirement
  const testPath = textOf(entity.testPath)
  const runCommand = textOf(entity.runCommand)
  const automated = entity.automated === true && testPath !== '' && runCommand !== ''
  const reason = textOf(entity.reason) || (automated ? '' : 'documented case from the owner document')
  return {
    title,
    requirement,
    expected,
    steps: stringsOf(entity.steps),
    kind: entity.kind === 'scenario' ? 'scenario' : 'regression',
    source: entity.source === 'agent' ? 'agent' : 'human',
    automated,
    ...(automated ? { testPath, runCommand } : { reason }),
    ...(textOf(entity.reqId) === '' ? {} : { reqId: textOf(entity.reqId) }),
    ...(textOf(entity.authorRole) === '' ? {} : { authorRole: textOf(entity.authorRole) }),
    ...(textOf(entity.oracle) === '' ? {} : { oracle: textOf(entity.oracle) }),
    ...(stringsOf(entity.tags).length === 0 ? {} : { tags: stringsOf(entity.tags) }),
    ...(textOf(entity.fixture) === '' ? {} : { fixture: textOf(entity.fixture) }),
    ...(textOf(entity.linkedTaskId) === '' ? {} : { linkedTaskId: textOf(entity.linkedTaskId) }),
    ...(textOf(entity.purpose) === '' ? {} : { purpose: textOf(entity.purpose) }),
    ...(Array.isArray(entity.surfaceFiles) && entity.surfaceFiles.length > 0 ? { surfaceFiles: stringsOf(entity.surfaceFiles) } : {}),
  }
}

/** Every parseable case currently in the library, for preview matching by id. */
export function readDocumentCases(cwd, config = {}) {
  return readCases(libraryDir(cwd, config)).filter((entry) => entry.record !== undefined).map((entry) => entry.record)
}

const same = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null)

/** Mirror one committed document case into state/test through the case library's own mirror. */
export async function mirrorDocumentCase(core, { cwd, id, config = {} } = {}) {
  if (core === undefined || core === null || textOf(id) === '') return { ok: true, skipped: 'no-core-or-id' }
  try {
    const record = readCase(libraryDir(cwd, config), id).record
    return await mirrorCase(core, { cwd, record })
  } catch (error) {
    return { ok: false, code: error instanceof Refusal ? error.code : 'CASE_MIRROR_FAILED', message: String(error?.message ?? error) }
  }
}

/** Create or update one case by id; another commit of the same entity changes nothing. */
export function commitDocumentCase(cwd, entity = {}, config = {}) {
  const fields = intakeCaseFields(entity)
  let id
  try {
    id = safeCaseId(fields.title === '' ? '' : (textOf(entity.id) || fields.title))
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, code: error.code, message: error.message }
    throw error
  }
  const dir = libraryDir(cwd, config)
  const path = join(dir, id + '.json')
  const exists = existsSync(path)
  let existing
  if (exists) {
    try {
      existing = readCase(dir, id).record
    } catch (error) {
      return { ok: false, code: error instanceof Refusal ? error.code : 'CASE_UNREADABLE', message: String(error?.message ?? error) }
    }
  }
  const now = new Date().toISOString()
  if (existing !== undefined) {
    const changed = Object.keys(fields).filter((key) => !same(fields[key], existing[key]))
    if (changed.length === 0) return { ok: true, id, action: 'unchanged', revision: existing.revision }
    const next = {
      ...existing,
      ...fields,
      status: ['verified', 'failing', 'flaky'].includes(existing.status) ? 'stale' : existing.status,
      revision: (Number.isInteger(existing.revision) ? existing.revision : 0) + 1,
      updatedAt: now,
      history: [...(Array.isArray(existing.history) ? existing.history : []), {
        revision: existing.revision,
        at: existing.updatedAt,
        editedBy: 'human',
        action: 'document-intake',
        snapshot: {
          title: existing.title, requirement: existing.requirement, expected: existing.expected,
          steps: existing.steps, automated: existing.automated, testPath: existing.testPath,
          runCommand: existing.runCommand, reason: existing.reason,
        },
      }],
    }
    try {
      writeCase(dir, next)
      return { ok: true, id, action: 'updated', revision: next.revision, changed }
    } catch (error) {
      return { ok: false, code: error instanceof Refusal ? error.code : 'CASE_WRITE_FAILED', message: String(error?.message ?? error) }
    }
  }
  const record = {
    schemaVersion: 1,
    id,
    ...fields,
    status: 'unverified',
    purpose: fields.purpose ?? 'acceptance',
    human: { what: fields.title.slice(0, 160), why: 'The owner pasted a document into the panel', status: 'awaiting verification', fromYou: 'the owner pasted the document' },
    revision: 1,
    createdAt: now,
    updatedAt: now,
    createdBy: 'human',
    createdByKind: 'human',
    history: [],
    evidence: {},
  }
  try {
    writeCase(dir, record)
    return { ok: true, id, action: 'created', revision: 1 }
  } catch (error) {
    return { ok: false, code: error instanceof Refusal ? error.code : 'CASE_WRITE_FAILED', message: String(error?.message ?? error) }
  }
}
