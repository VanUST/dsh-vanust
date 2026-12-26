import { HUMAN_EDITABLE, ID_PATTERN, KINDS, KIND_BY_PREFIX, PATCH_KEYS, acceptanceList, entityPath, fail, ownerOf, planActorOf, sessionList, sha256, stringList } from './state-base.mjs'
import { planApplyUpdate } from './plan-fields.mjs'
import { eidOf } from './merge.mjs'

export function createStateEdit(fields) {
  const { HUMAN_EDITABLE, ID_PATTERN, KINDS, KIND_BY_PREFIX, PATCH_KEYS, acceptanceList, appendJournal, entityPath, fail, now, ownerOf, readEntity, readJournal, service, sessionList, sha256, stringList, withLock, writeEntity } = fields
  return {
    /** Compare-and-set update: a stale `expectedRevision` refuses and writes nothing. */
    async update(id, patch = {}) {
      // LIFE-8 (owner: FR8): a decision is replaced only by a named successor and a stated
      // reason; a decision cannot be dropped without one.
      if (patch && patch.status === 'superseded') {
        const current = await service.get(id)
        if (current?.ok !== false && current.kind === 'decision') {
          const successor = typeof patch.supersededBy === 'string' ? patch.supersededBy.trim() : ''
          const reason = typeof patch.reason === 'string' ? patch.reason.trim() : ''
          if (successor === '' || reason === '') {
            return fail('decision_superseded', 'superseding a decision needs supersededBy (the successor id) and reason')
          }
          if (successor === id) return fail('decision_superseded', 'a decision cannot supersede itself')
          const target = await service.get(successor)
          if (target?.ok === false) return fail('decision_superseded', `successor ${successor} does not exist`)
        }
      }
      const match = ID_PATTERN.exec(String(id))
      if (match === null) return fail('id_invalid', `id "${id}" is not a typed id`)
      const kind = KIND_BY_PREFIX[match[1]]
      if (kind === 'plan') {
        const actor = planActorOf(patch)
        if (actor !== 'owner') {
          const fields = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key) && key !== 'role')
          const estimateOnly = fields.length > 0 && fields.every((key) => key === 'estimate')
          if (!estimateOnly || actor.startsWith('conflict:')) {
            return fail('plan_owner_required', `only the owner confirms or edits a plan item; this write names "${actor || 'no role'}"`)
          }
        }
      }
      // A HAND EDIT IS VALIDATED BEFORE THE LOCK, so a refused field never leaves a partly
      // applied entity on disk. Only the fields of the kind's own schema are accepted; the
      // source keys and derived values are named in the refusal instead of being ignored.
      const human = patch?.origin === 'human'
      if (human) {
        const editable = HUMAN_EDITABLE[kind] ?? []
        const refused = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key) && !editable.includes(key))
        if (refused.length > 0) {
          return fail('field_not_editable', `${refused.map((key) => `"${key}"`).join(', ')} cannot be edited by hand; a ${kind} accepts: ${editable.join(', ')} (plus release)`)
        }
        const fields = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key))
        if (fields.length === 0 && !Array.isArray(patch.release)) {
          return fail('nothing_to_edit', 'a hand edit needs at least one field, or a release of the fields to return to their source')
        }
        if (patch.title !== undefined && String(patch.title).trim() === '') {
          return fail('title_required', 'a title cannot be cleared')
        }
      }
      const expected = patch.expectedRevision
      if (!Number.isInteger(expected)) return fail('revision_required', 'expectedRevision must be an integer')
      try {
        return await withLock(async () => {
          const rel = entityPath(kind, String(id))
          const record = await readEntity(rel)
          if (record === null) return fail('not_found', `no entity ${id}`)
          if (record.invalid === true) return fail('frontmatter_invalid', `${record.rel}: ${record.error}`)
          const current = record.frontmatter
          if (Number(current.revision) !== expected) {
            return fail('revision_conflict', `expected revision ${expected}, file has ${current.revision}`)
          }
          const next = { ...current, revision: expected + 1, updatedAt: now() }
          // A schema backfill adds fields to an old entity; it must not reset the file's own
          // last-change time, which the panels order by. This flag keeps it, and is not stored.
          if (patch.preserveUpdatedAt === true && typeof current.updatedAt === 'string') next.updatedAt = current.updatedAt
          for (const field of ['title', 'status', 'ownerRole', 'reqId', 'command', 'choreReason', 'criteriaHash', 'boardId', 'testPath', 'frozenHash', 'caseId', 'stepsDone', 'supersededBy', 'reason', 'source']) {
            if (patch[field] !== undefined) next[field] = patch[field]
          }
          if (human && typeof next.title === 'string') next.title = next.title.trim()
          if (patch.analysisRef !== undefined && patch.analysisRef !== null && typeof patch.analysisRef === 'object') {
            next.analysisRef = { initiative: String(patch.analysisRef.initiative ?? ''), requirementId: String(patch.analysisRef.requirementId ?? '') }
          }
          if (Array.isArray(patch.criteria)) next.criteria = patch.criteria.map(String)
          if (Array.isArray(patch.evidenceRefs)) next.evidenceRefs = patch.evidenceRefs.map(String)
          // An empty list or an empty string CLEARS the field: the Tasks panel can remove a
          // scope line, and the register must follow instead of keeping the stale value.
          const assignList = (field, list) => {
            if (list.length === 0) delete next[field]
            else next[field] = list
          }
          const assignText = (field, value) => {
            const text = String(value ?? '').trim()
            if (text === '') delete next[field]
            else next[field] = text
          }
          if (Array.isArray(patch.reqIds)) assignList('reqIds', stringList(patch.reqIds))
          if (Array.isArray(patch.steps)) {
            assignList('steps', stringList(patch.steps))
            // A cleared plan has no progress: a lone stepsDone would claim a plan that is gone.
            if (stringList(patch.steps).length === 0) delete next.stepsDone
          }
          if (Array.isArray(patch.scope)) assignList('scope', stringList(patch.scope))
          if (Array.isArray(patch.nonScope)) assignList('nonScope', stringList(patch.nonScope))
          if (Array.isArray(patch.acceptance)) assignList('acceptance', acceptanceList(patch.acceptance))
          if (Array.isArray(patch.sessions)) assignList('sessions', sessionList(patch.sessions))
          if (Array.isArray(patch.resultEvidence)) assignList('resultEvidence', stringList(patch.resultEvidence))
          if (Array.isArray(patch.resultArtifacts)) assignList('resultArtifacts', stringList(patch.resultArtifacts))
          if (patch.role !== undefined && kind !== 'plan') assignText('role', patch.role)
          const refusedPlan = kind === 'plan' ? await planApplyUpdate(next, current, patch, { readEntity, entityPath, now: now() }) : null
          if (refusedPlan !== null) return refusedPlan
          if (patch.preset !== undefined) assignText('preset', patch.preset)
          if (patch.resultSummary !== undefined) assignText('resultSummary', patch.resultSummary)
          if (patch.inline !== undefined) {
            if (patch.inline === true) next.inline = true
            else delete next.inline
          }
          if (patch.owner !== undefined) {
            const owner = ownerOf(patch.owner)
            if (owner === undefined) delete next.owner
            else next.owner = owner
          }
          if (kind === 'task' && patch.chore !== undefined) {
            // The editor can clear the chore mark (and its reason): `false` deletes it rather
            // than writing a `chore: false`, which every reader would have to special-case.
            if (patch.chore === true) next.chore = true
            else delete next.chore
          }
          // An emptied progress field clears the counter; the plan itself is not touched here.
          if (patch.stepsDone === null) delete next.stepsDone
          if (next.status !== undefined && !KINDS[kind].status.includes(next.status)) {
            return fail('status_invalid', `status "${next.status}" is not one of ${KINDS[kind].status.join(', ')}`)
          }
          // ── THE OWNER'S OWN FIELDS ─────────────────────────────────────────────────────
          // A field the owner edited by hand stays theirs until they release it: a later
          // AUTOMATIC write (a mirror) puts the stored value back, and a write that would change
          // nothing else is not written at all, so the revision does not churn on every mirror
          // pass. `origin: 'human'` is set only by the /state command, which is reached from the
          // panel; every mirror and every tool call leaves it out.
          const previousMask = stringList(current.manualFields)
          const released = human ? stringList(patch.release) : []
          if (!human) {
            for (const field of previousMask) {
              if (field === 'body') continue
              if (current[field] === undefined) delete next[field]
              else next[field] = current[field]
              // A plan and its progress are one value: a frozen `steps` must not let a mirror
              // move `stepsDone` to a number the plan no longer has.
              if (field === 'steps') {
                if (current.stepsDone === undefined) delete next.stepsDone
                else next.stepsDone = current.stepsDone
              }
            }
          }
          let body = typeof patch.body === 'string' ? patch.body : record.body
          if (!human && previousMask.includes('body')) body = record.body
          let mask = previousMask.filter((field) => !released.includes(field))
          if (human) {
            const edited = Object.keys(patch).filter((key) => !PATCH_KEYS.includes(key))
            mask = [...new Set([...mask, ...edited])].sort()
            next.manualAt = now()
          }
          if (mask.length > 0) next.manualFields = mask
          else {
            delete next.manualFields
            delete next.manualAt
          }
          const contentOf = (frontmatter) => {
            const copy = { ...frontmatter }
            delete copy.revision
            delete copy.updatedAt
            return JSON.stringify(copy)
          }
          if (!human && contentOf(next) === contentOf(current) && body === record.body) {
            return { ok: true, id: String(id), revision: current.revision, manualFields: previousMask, skipped: 'manual', hash: sha256(record.text) }
          }
          const text = await writeEntity(rel, next, body)
          const events = typeof readJournal === 'function' ? await readJournal() : []
          const previous = [...events].reverse().find((entry) => entry !== null && typeof entry === 'object' && entry.kind === kind && entry.id === String(id))
          const changeInput = patch.change !== null && typeof patch.change === 'object' && !Array.isArray(patch.change) ? patch.change : {}
          const change = {
            reason: String(changeInput.reason ?? ''),
            origin: human ? 'human' : 'mirror',
            previousEid: previous === undefined ? null : eidOf(previous),
            ...(changeInput.initiative === undefined ? {} : { initiative: String(changeInput.initiative) }),
            ...(changeInput.requirementId === undefined ? {} : { requirementId: String(changeInput.requirementId) }),
            ...(changeInput.requirementVersion === undefined ? {} : { requirementVersion: changeInput.requirementVersion }),
            ...(changeInput.analysisRev === undefined ? {} : { analysisRev: changeInput.analysisRev }),
          }
          const event = await appendJournal({ op: 'update', id: String(id), kind, revision: next.revision, record: next, body, origin: human ? 'human' : 'mirror', change, ...(mask.length === 0 ? {} : { manualFields: mask }) })
          return { ok: true, id: String(id), revision: next.revision, hash: sha256(text), event: event.seq, ...(mask.length === 0 ? {} : { manualFields: mask }) }
        })
      } catch (error) {
        return fail('write_failed', error.message)
      }
    },

    /** Transition a TASK to done under CAS; shorthand for `update` with a fixed status. */
    async complete(id, patch = {}) {
      return service.update(id, { ...patch, status: 'done' })
    },

  }
}
