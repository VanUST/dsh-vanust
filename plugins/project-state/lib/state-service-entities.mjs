import { ID_PATTERN, KINDS, KIND_BY_PREFIX, entityPath, fail, sha256 } from './state-base.mjs'
import { planCreateLinks, planCreateRoleRefusal } from './plan-fields.mjs'

export function createStateEntities(fields) {
  const { ID_PATTERN, KINDS, KIND_BY_PREFIX, appendJournal, buildFrontmatter, entityPath, fail, normaliseKind, peekNextId, readEntity, scanEntities, sha256, withLock, writeEntity } = fields
  return {
    async create(kind, input = {}) {
      const clean = normaliseKind(kind)
      if (clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      if (typeof input.title !== 'string' || input.title.trim() === '') return fail('title_required', 'title must be a non-empty string')
      const roleRefusal = planCreateRoleRefusal(clean, input)
      if (roleRefusal !== null) return roleRefusal
      try {
        return await withLock(async () => {
          const id = await peekNextId(clean)
          const built = buildFrontmatter(clean, input, id)
          if (built.ok === false) return built
          if (clean === 'plan') {
            const linked = await planCreateLinks(input.links, { readEntity, entityPath, sha256 })
            if (linked.ok === false) return linked
            built.frontmatter.links = linked.links
          }
          const rel = entityPath(clean, id)
          const text = await writeEntity(rel, built.frontmatter, built.body)
          const changeInput = input.change !== null && typeof input.change === 'object' && !Array.isArray(input.change) ? input.change : {}
          const change = { reason: String(changeInput.reason ?? input.reason ?? ''), origin: 'human', previousEid: null, ...(changeInput.initiative === undefined ? {} : { initiative: String(changeInput.initiative) }), ...(changeInput.requirementId === undefined ? {} : { requirementId: String(changeInput.requirementId) }), ...(changeInput.requirementVersion === undefined ? {} : { requirementVersion: changeInput.requirementVersion }), ...(changeInput.analysisRev === undefined ? {} : { analysisRev: changeInput.analysisRev }) }
          const event = await appendJournal({ op: 'create', id, kind: clean, revision: 1, record: built.frontmatter, body: built.body, change })
          return { ok: true, id, path: rel, revision: 1, hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Read one entity. */
    async get(id) {
      const match = ID_PATTERN.exec(String(id))
      if (match === null) return fail('id_invalid', `id "${id}" is not a typed id`)
      const kind = KIND_BY_PREFIX[match[1]]
      const record = await readEntity(entityPath(kind, String(id)))
      if (record === null) return fail('not_found', `no entity ${id}`)
      if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
      return { ok: true, id: String(id), kind, path: record.rel, hash: sha256(record.text), frontmatter: record.frontmatter, body: record.body }
    },

    /** List entities, optionally of one kind; sorted by id. */
    async list(kind) {
      const clean = kind === undefined ? undefined : normaliseKind(kind)
      if (kind !== undefined && clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      try {
        const { entities, invalid } = await scanEntities()
        const rows = entities
          .filter((entity) => clean === undefined || entity.fileKind === clean)
          .map((entity) => ({ id: entity.frontmatter.id, kind: entity.fileKind, title: entity.frontmatter.title, status: entity.frontmatter.status, revision: entity.frontmatter.revision, path: entity.rel, ...(entity.frontmatter.analysisRef === undefined ? {} : { analysisRef: entity.frontmatter.analysisRef }), ...(entity.frontmatter.criteriaHash === undefined ? {} : { criteriaHash: entity.frontmatter.criteriaHash }), ...(entity.frontmatter.boardId === undefined ? {} : { boardId: entity.frontmatter.boardId }), ...(entity.frontmatter.reqId === undefined ? {} : { reqId: entity.frontmatter.reqId }), ...(entity.frontmatter.authorRole === undefined ? {} : { authorRole: entity.frontmatter.authorRole }), ...(entity.frontmatter.caseId === undefined ? {} : { caseId: entity.frontmatter.caseId }), ...(entity.frontmatter.evidenceRefs === undefined ? {} : { evidenceRefs: entity.frontmatter.evidenceRefs }), ...(entity.frontmatter.reqIds === undefined ? {} : { reqIds: entity.frontmatter.reqIds }), ...(entity.frontmatter.steps === undefined ? {} : { steps: entity.frontmatter.steps }), ...(entity.frontmatter.stepsDone === undefined ? {} : { stepsDone: entity.frontmatter.stepsDone }), ...(entity.frontmatter.recordId === undefined ? {} : { recordId: entity.frontmatter.recordId }), ...(entity.frontmatter.itemId === undefined ? {} : { itemId: entity.frontmatter.itemId }), ...(entity.frontmatter.order === undefined ? {} : { order: entity.frontmatter.order }) }))
          .sort((a, b) => String(a.id).localeCompare(String(b.id)))
        return { ok: true, rows, invalid: invalid.map((entry) => ({ path: entry.rel, error: entry.error })) }
      } catch (error) {
        return fail('read_failed', error.message)
      }
    },

  }
}
