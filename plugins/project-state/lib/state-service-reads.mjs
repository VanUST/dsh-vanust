import { KINDS, fail } from './state-base.mjs'

export function createStateReads(fields) {
  const { KINDS, appendJournal, fail, normaliseKind, peekNextId, root, withLock } = fields
  return {
    get root() {
      return root
    },

    /**
     * The next ID for a kind, WITHOUT reserving it. Advisory for a model that wants to quote an
     * ID before writing; `create` is the authoritative allocation, under the lock.
     */
    async issueId(kind) {
      const clean = normaliseKind(kind)
      if (clean === undefined) return fail('kind_invalid', `kind must be one of ${Object.keys(KINDS).join(', ')}`)
      try {
        const id = await withLock(() => peekNextId(clean))
        return { ok: true, id }
      } catch (error) {
        return fail('lock_failed', error.message)
      }
    },

    /**
     * Append one journal record (the FR8 waiver trail): the code that was waived, the reason
     * and the human. Public so a gate that accepted an explicit waiver leaves the decision in
     * the state journal.
     */
    async journal(event) {
      if (event === null || typeof event !== 'object') return fail('journal_invalid', 'event must be an object')
      return appendJournal({ kind: 'waiver', ...event })
    },
  }
}
