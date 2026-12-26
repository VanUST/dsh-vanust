import { ID_PATTERN, KIND_BY_PREFIX, entityPath, fail, sha256 } from './state-base.mjs'
import { planLinkRefusal } from './plan-fields.mjs'

export function createStateLink(fields) {
  const { ID_PATTERN, KIND_BY_PREFIX, appendJournal, entityPath, fail, now, readEntity, service, sha256, withLock, writeEntity } = fields
  return {
    /** Add a link to another entity with the hash of the target's bytes at this moment. */
    async link(fromId, toId, options = {}) {
      const from = ID_PATTERN.exec(String(fromId))
      if (from === null) return fail('id_invalid', `id "${fromId}" is not a typed id`)
      const target = ID_PATTERN.exec(String(toId))
      if (target === null) return fail('id_invalid', `id "${toId}" is not a typed id`)
      const kind = KIND_BY_PREFIX[from[1]]
      const targetKind = KIND_BY_PREFIX[target[1]]
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(fromId))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${fromId}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const planRefusal = planLinkRefusal(kind, targetKind, options, record)
          if (planRefusal !== null) return planRefusal
          const targetRel = entityPath(targetKind, String(toId))
          const targetRecord = await readEntity(targetRel)
          if (targetRecord === null) return fail('link_target_missing', `no entity ${toId}`)
          if (targetRecord.invalid === true) return fail('frontmatter_invalid', `${targetRecord.rel}: ${targetRecord.error}`)
          const next = { ...record.frontmatter, revision: Number(record.frontmatter.revision) + 1, updatedAt: now() }
          const links = Array.isArray(next.links) ? [...next.links] : []
          if (links.some((entry) => entry.id === String(toId))) return fail('link_duplicate', `${fromId} already links ${toId}`)
          links.push({ kind: targetKind, id: String(toId), hash: sha256(targetRecord.text) })
          next.links = links
          const text = await writeEntity(rel, next, record.body)
          const event = await appendJournal({ op: 'link', id: String(fromId), kind, revision: next.revision, record: next, body: record.body })
          return { ok: true, id: String(fromId), path: rel, revision: next.revision, link: links[links.length - 1], hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },
    /**
     * Remove ONE link, under the same lock as `link`, and record the removal in the journal.
     *
     * WHY IT EXISTS. A link stores the target's hash, so it is not a label a hand edit may
     * change: the journal is the source of truth and `replay()` rebuilds the entity from its
     * events. Without this operation a wrong link was permanent - `update` ignores `links`, the
     * panel refuses it as `field_not_editable`, and `link` only appends - so a decision stayed
     * pointed at a requirement that had been rejected (measured on DEC-004 -> REQ-300, since moved to REQ-298).
     *
     * @param fromId - the entity that holds the link.
     * @param toId - the target whose link is removed.
     */
    async unlink(fromId, toId, options = {}) {
      const from = ID_PATTERN.exec(String(fromId))
      if (from === null) return fail('id_invalid', `id "${fromId}" is not a typed id`)
      if (ID_PATTERN.exec(String(toId)) === null) return fail('id_invalid', `id "${toId}" is not a typed id`)
      const kind = KIND_BY_PREFIX[from[1]]
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(fromId))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${fromId}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const planRefusal = planLinkRefusal(kind, undefined, options, record)
          if (planRefusal !== null) return planRefusal
          const links = Array.isArray(record.frontmatter.links) ? [...record.frontmatter.links] : []
          const kept = links.filter((entry) => entry?.id !== String(toId))
          if (kept.length === links.length) return fail('link_missing', `${fromId} does not link ${toId}`)
          const next = { ...record.frontmatter, revision: Number(record.frontmatter.revision) + 1, updatedAt: now() }
          // An emptied list is CLEARED, the same way a cleared scope line is: a `links: []` would
          // claim a list that is not there and every reader would have to special-case it.
          if (kept.length === 0) delete next.links
          else next.links = kept
          const text = await writeEntity(rel, next, record.body)
          const event = await appendJournal({ op: 'unlink', id: String(fromId), kind, revision: next.revision, record: next, body: record.body })
          return { ok: true, id: String(fromId), path: rel, revision: next.revision, removed: { id: String(toId) }, hash: sha256(text), event: event.seq }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },
    /** Claim a TASK for one owner (status active, a lease in the body is the caller's). */
    async claim(id, { owner } = {}) {
      if (typeof owner !== 'string' || owner.trim() === '') return fail('owner_required', 'claim needs a non-empty owner')
      const record = await service.get(id)
      if (record.ok === false) return record
      if (record.frontmatter.kind !== 'task') return fail('kind_invalid', 'only a TASK can be claimed')
      return service.update(id, { expectedRevision: record.frontmatter.revision, status: 'active', ownerRole: owner })
    },

    /** Release a claim: back to open, owner cleared. */
    async release(id) {
      const record = await service.get(id)
      if (record.ok === false) return record
      if (record.frontmatter.kind !== 'task') return fail('kind_invalid', 'only a TASK can be released')
      return service.update(id, { expectedRevision: record.frontmatter.revision, status: 'open', ownerRole: '' })
    },

  }
}
