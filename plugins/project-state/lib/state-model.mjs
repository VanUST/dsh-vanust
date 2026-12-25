import { join } from 'node:path'
import { readFile, readdir, stat } from 'node:fs/promises'
import { parse } from './format.mjs'
import { VIEW_DIR } from './views.mjs'
import { createHash } from 'node:crypto'
import { collectCoverage } from './coverage.mjs'
import { DIRS, KINDS, acceptanceList, entityPath, fail, ownerOf, sessionList, sha256, stringList } from './state-base.mjs'
import { planBuildFields } from './plan-fields.mjs'

export function createStateModel(fields) {
  const { DIRS, KINDS, acceptanceList, cwd, entityPath, fail, now, ownerOf, readEntity, root, sessionList, sha256, stringList } = fields
  function normaliseKind(kind) {
    return typeof kind === 'string' && KINDS[kind] !== undefined ? kind : undefined
  }

  /** Fill the defaults of one kind and reject a field the kind does not declare. */
  function buildFrontmatter(kind, input, id) {
    const spec = KINDS[kind]
    const at = now()
    const status = input.status ?? spec.status[0]
    if (!spec.status.includes(status)) return fail('status_invalid', `status "${status}" is not one of ${spec.status.join(', ')}`)
    const frontmatter = {
      id,
      kind,
      title: String(input.title ?? ''),
      status,
      revision: 1,
      createdAt: at,
      updatedAt: at,
    }
    if (kind === 'req') {
      frontmatter.criteria = Array.isArray(input.criteria) ? input.criteria.map(String) : []
      frontmatter.source = input.source ?? 'agent'
      // The analysis mirror: the originating record is the REQ's justification, and the criteria
      // hash is frozen when the REQ was accepted from a proven requirement.
      if (input.analysisRef !== undefined && input.analysisRef !== null && typeof input.analysisRef === 'object') {
        frontmatter.analysisRef = { initiative: String(input.analysisRef.initiative ?? ''), requirementId: String(input.analysisRef.requirementId ?? '') }
      }
      if (typeof input.criteriaHash === 'string' && input.criteriaHash !== '') frontmatter.criteriaHash = input.criteriaHash
    }
    if (kind === 'task') {
      if (input.reqId !== undefined) frontmatter.reqId = String(input.reqId)
      if (input.chore === true) frontmatter.chore = true
      if (input.choreReason !== undefined) frontmatter.choreReason = String(input.choreReason)
      if (input.ownerRole !== undefined) frontmatter.ownerRole = String(input.ownerRole)
      // The taskboard's stable key: the TASK row keeps the id of the board task it mirrors.
      if (typeof input.boardId === 'string' && input.boardId !== '') frontmatter.boardId = input.boardId
      // BATCHING (FR15): one TASK may cover several requirements and a list of steps with a
      // progress counter; a task is the unit of acceptance, not a micro-step.
      if (Array.isArray(input.reqIds) && stringList(input.reqIds).length > 0) frontmatter.reqIds = stringList(input.reqIds)
      if (Array.isArray(input.steps) && stringList(input.steps).length > 0) {
        frontmatter.steps = stringList(input.steps)
        if (Number.isSafeInteger(input.stepsDone) && input.stepsDone >= 0) frontmatter.stepsDone = input.stepsDone
      }
      // THE CONCRETE TASK: the same fields the Tasks panel edits, so the register and the
      // board agree on what a task is. Empty values are omitted; the file stays readable.
      const scope = stringList(input.scope)
      if (scope.length > 0) frontmatter.scope = scope
      const nonScope = stringList(input.nonScope)
      if (nonScope.length > 0) frontmatter.nonScope = nonScope
      const acceptance = acceptanceList(input.acceptance)
      if (acceptance.length > 0) frontmatter.acceptance = acceptance
      if (typeof input.role === 'string' && input.role.trim() !== '') frontmatter.role = input.role.trim().slice(0, 80)
      if (typeof input.preset === 'string' && input.preset.trim() !== '') frontmatter.preset = input.preset.trim().slice(0, 80)
      if (input.inline === true) frontmatter.inline = true
      const owner = ownerOf(input.owner)
      if (owner !== undefined) frontmatter.owner = owner
      const sessions = sessionList(input.sessions)
      if (sessions.length > 0) frontmatter.sessions = sessions
      if (typeof input.resultSummary === 'string' && input.resultSummary.trim() !== '') frontmatter.resultSummary = input.resultSummary.trim()
      const resultEvidence = stringList(input.resultEvidence)
      if (resultEvidence.length > 0) frontmatter.resultEvidence = resultEvidence
      const resultArtifacts = stringList(input.resultArtifacts)
      if (resultArtifacts.length > 0) frontmatter.resultArtifacts = resultArtifacts
    }
    if (kind === 'test') {
      if (input.reqId !== undefined) frontmatter.reqId = String(input.reqId)
      if (input.authorRole !== undefined) frontmatter.authorRole = String(input.authorRole)
      if (input.command !== undefined) frontmatter.command = String(input.command)
      if (input.testPath !== undefined) frontmatter.testPath = String(input.testPath)
      if (input.frozenHash !== undefined) frontmatter.frozenHash = String(input.frozenHash)
      if (Array.isArray(input.evidenceRefs)) frontmatter.evidenceRefs = input.evidenceRefs.map(String)
      if (typeof input.caseId === 'string' && input.caseId !== '') frontmatter.caseId = input.caseId
    }
    if (kind === 'decision') {
      if (input.supersedes !== undefined) frontmatter.supersedes = String(input.supersedes)
    }
    if (kind === 'plan') {
      const plan = planBuildFields(input, { now: at })
      if (plan.ok === false) return plan
      Object.assign(frontmatter, plan.fields)
    }
    frontmatter.links = []
    return { ok: true, frontmatter, body: typeof input.body === 'string' ? input.body : '' }
  }

  /** All entity files as `{rel, kind, id}`; unreadable/invalid files are listed separately. */
  async function scanEntities() {
    const entities = []
    const invalid = []
    for (const kind of Object.keys(DIRS)) {
      let names = []
      try {
        names = await readdir(join(root, DIRS[kind]))
      } catch (error) {
        if (error.code === 'ENOENT') continue
        throw error
      }
      for (const name of names.sort()) {
        if (!name.endsWith('.md')) continue
        const rel = entityPath(kind, name.slice(0, -3))
        const record = await readEntity(rel)
        if (record === null) continue
        if (record.invalid === true) {
          invalid.push(record)
          continue
        }
        entities.push({ ...record, kind, fileKind: kind })
      }
    }
    return { entities, invalid }
  }

  /** The current index projection, or null when it is missing or unreadable. */
  async function readIndexView() {
    try {
      return JSON.parse(await readFile(join(root, VIEW_DIR, 'index.json'), 'utf8'))
    } catch {
      return null
    }
  }

  /**
   * True when every file the projection manifest names is on disk AND the manifest names the
   * badge's counters.json. A build older than that file writes a complete-looking manifest, and
   * without the second half `skipIfFresh` would call it fresh forever: the panel's Refresh would
   * answer "no write" and the new projection would never appear without a journal event.
   */
  async function viewsComplete() {
    try {
      const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
      const names = Object.keys(manifest.files ?? {})
      if (names.length === 0) return false
      if (manifest.files?.['counters.json'] === undefined) return false
      for (const name of names) await stat(join(root, VIEW_DIR, name))
      return true
    } catch {
      return false
    }
  }

  /**
   * True when coverage.json is structurally complete and its three input digests still match
   * the files on disk. A missing, corrupt or incomplete projection is never fresh; an input
   * addition, a same-size replacement, a removal or a recovery changes the digest, so Refresh
   * regenerates the matrix without needing a new journal event.
   */
  async function coverageFresh() {
    try {
      // THE MANIFEST BINDS THE BYTES. A valid-looking shell with no rows or requirements is
      // not the projection a previous regenerate wrote, even when its input fields agree.
      const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
      const expected = manifest?.files?.['coverage.json']
      if (typeof expected !== 'string' || expected === '') return false
      const raw = await readFile(join(root, VIEW_DIR, 'coverage.json'))
      if (createHash('sha256').update(raw).digest('hex') !== expected) return false
      const parsed = JSON.parse(raw.toString('utf8'))
      if (parsed?.schemaVersion !== 1 || parsed.complete !== true) return false
      if (!Array.isArray(parsed.requirements) || !Array.isArray(parsed.rows) || !Array.isArray(parsed.unresolved)) return false
      const inputs = await collectCoverage(cwd)
      if (inputs.complete !== true) return false
      return parsed.inputs?.analysis === inputs.inputs.analysis
        && parsed.inputs?.cases === inputs.inputs.cases
        && parsed.inputs?.mirrors === inputs.inputs.mirrors
    } catch {
      return false
    }
  }

  /** A missing journal is a named state, not an empty one: the panel shows it by name. */
  async function journalAbsent() {
    try {
      await stat(join(root, 'events.jsonl'))
      return false
    } catch {
      return true
    }
  }

  return { normaliseKind, buildFrontmatter, scanEntities, readIndexView, viewsComplete, coverageFresh, journalAbsent }
}
