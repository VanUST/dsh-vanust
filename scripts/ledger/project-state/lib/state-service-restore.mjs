import { join, sep } from 'node:path'
import { parse, serialize } from './format.mjs'
import { readFile } from 'node:fs/promises'
import { VIEW_DIR } from './views.mjs'
import { ID_PATTERN, KINDS, KIND_BY_PREFIX, fail, sha256 } from './state-base.mjs'

export function createStateRestore(fields) {
  const { ID_PATTERN, KINDS, KIND_BY_PREFIX, fail, readJournal, root, scanEntities, sha256 } = fields
  return {
    /** Hash every state file; the replay comparison uses this map. */
    async snapshot() {
      const { entities, invalid } = await scanEntities()
      const files = {}
      for (const entity of entities) files[entity.rel.split(sep).join('/')] = sha256(entity.text)
      for (const entry of invalid) files[entry.rel.split(sep).join('/')] = sha256(entry.text)
      return { ok: true, files }
    },

    /**
     * Replay the journal into entities, serialize them with the same writer and compare the
     * bytes against the files on disk. Read-only; a mismatch names the file.
     */
    async replay() {
      try {
        const events = await readJournal()
        const state = new Map()
        const problems = []
        for (const event of events) {
          if (event === null || typeof event !== 'object' || event.malformed !== undefined) {
            problems.push({ seq: null, code: 'journal_invalid', message: 'unparsable journal line' })
            continue
          }
          // `unlink` carries the frontmatter AFTER the removal, like every other write: the
          // replayed bytes are the file's bytes, so a removed link cannot come back through the
          // journal (the reason this event had to be added together with the operation).
          if (event.op === 'create' || event.op === 'update' || event.op === 'link' || event.op === 'unlink' || event.op === 'claim' || event.op === 'release' || event.op === 'complete') {
            if (event.kind === undefined || event.record === undefined) {
              problems.push({ seq: event.seq, code: 'journal_invalid', message: 'event without kind/record' })
              continue
            }
            state.set(event.id, { kind: event.kind, frontmatter: event.record, body: event.body ?? '' })
          }
        }
        const { entities } = await scanEntities()
        const mismatches = []
        const seen = new Set()
        for (const entity of entities) {
          seen.add(entity.frontmatter.id)
          const replayed = state.get(entity.frontmatter.id)
          const expected = replayed === undefined ? undefined : serialize({ frontmatter: replayed.frontmatter, body: replayed.body })
          if (expected === undefined) {
            mismatches.push({ id: entity.frontmatter.id, reason: 'missing_in_journal' })
          } else if (expected !== entity.text) {
            mismatches.push({ id: entity.frontmatter.id, reason: 'bytes_differ' })
          }
        }
        for (const id of state.keys()) if (!seen.has(id)) mismatches.push({ id, reason: 'missing_on_disk' })
        return { ok: mismatches.length === 0 && problems.length === 0, events: events.length, mismatches, problems }
      } catch (error) {
        return fail('replay_failed', error.message)
      }
    },

    /**
     * Structured findings; reads only. Codes: frontmatter_invalid, link_broken, link_stale,
     * req_criteria_missing, task_req_missing, orphan, status_invalid, id_mismatch.
     */
    async verify() {
      const findings = []
      try {
        const { entities, invalid } = await scanEntities()
        for (const entry of invalid) findings.push({ code: 'frontmatter_invalid', path: entry.rel.split(sep).join('/'), message: `${entry.error} (line ${entry.line})` })
        const byId = new Map()
        for (const entity of entities) {
          const fm = entity.frontmatter
          const id = fm.id
          const path = entity.rel.split(sep).join('/')
          if (typeof id !== 'string' || ID_PATTERN.exec(id) === null) {
            findings.push({ code: 'frontmatter_invalid', path, message: 'missing or malformed id' })
            continue
          }
          const expectedKind = KIND_BY_PREFIX[ID_PATTERN.exec(id)[1]]
          if (expectedKind !== entity.fileKind) findings.push({ code: 'id_mismatch', id, path, message: `id says ${expectedKind}, file is under ${entity.fileKind}/` })
          if (byId.has(id)) findings.push({ code: 'id_duplicate', id, path, message: `duplicate id, first at ${byId.get(id).rel}` })
          else byId.set(id, entity)
          if (fm.status !== undefined && !KINDS[entity.fileKind].status.includes(fm.status)) findings.push({ code: 'status_invalid', id, path, message: `status "${fm.status}"` })
        }
        const incoming = new Map()
        for (const entity of entities) {
          const fm = entity.frontmatter
          const id = fm.id
          if (typeof id !== 'string') continue
          const path = entity.rel.split(sep).join('/')
          const links = Array.isArray(fm.links) ? fm.links : []
          if (entity.fileKind === 'req' && (!Array.isArray(fm.criteria) || fm.criteria.filter((item) => String(item).trim() !== '').length === 0)) {
            findings.push({ code: 'req_criteria_missing', id, path, message: 'REQ has no acceptance criteria' })
          }
          // A TASK names its requirements in `reqId` (one) or `reqIds` (a batch); either spelling
          // answers "which requirement does this task serve". Reading only `reqId` made a batch
          // task look like a task without a requirement.
          const taskReqIds = [fm.reqId, ...(Array.isArray(fm.reqIds) ? fm.reqIds : [])].filter((value) => typeof value === 'string' && value.trim() !== '')
          if (entity.fileKind === 'task' && taskReqIds.length === 0 && !(fm.chore === true && typeof fm.choreReason === 'string' && fm.choreReason.trim() !== '')) {
            findings.push({ code: 'task_req_missing', id, path, message: 'TASK has no requirement (reqId or reqIds) and is not chore+reason' })
          }
          for (const link of links) {
            const target = byId.get(link.id)
            if (target === undefined) {
              findings.push({ code: 'link_broken', id, path, message: `link to ${link.id} has no target` })
              continue
            }
            incoming.set(link.id, (incoming.get(link.id) ?? 0) + 1)
            if (link.hash !== sha256(target.text)) findings.push({ code: 'link_stale', id, path, message: `link to ${link.id} is stale: hash differs from the target's bytes` })
          }
          if (entity.fileKind !== 'req' && links.length === 0 && (incoming.get(id) ?? 0) === 0) {
            findings.push({ code: 'orphan', id, path, message: `${entity.fileKind} has no incoming or outgoing link` })
          }
        }
        // Projections: the manifest records what regenerateViews() wrote. A different or
        // missing file is a hand edit that regeneration would overwrite — report, never repair.
        try {
          const manifest = JSON.parse(await readFile(join(root, VIEW_DIR, '.hashes.json'), 'utf8'))
          for (const [relPath, expected] of Object.entries(manifest.files ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
            let actual = null
            try {
              actual = await readFile(join(root, VIEW_DIR, relPath), 'utf8')
            } catch {
              actual = null
            }
            if (actual === null) {
              findings.push({ code: 'view_modified', path: `${VIEW_DIR}/${relPath}`, message: 'projection is missing; run regenerateViews()' })
            } else if (sha256(actual) !== expected) {
              findings.push({ code: 'view_modified', path: `${VIEW_DIR}/${relPath}`, message: 'projection was edited by hand; run regenerateViews()' })
            }
          }
          // The same guard for the one projection outside state/views/: state/plan.yaml feeds
          // the first message of a session, so a hand edit there would reach the model unseen.
          for (const [relPath, expected] of Object.entries(manifest.stateFiles ?? {}).sort(([a], [b]) => a.localeCompare(b))) {
            let actual = null
            try {
              actual = await readFile(join(root, relPath), 'utf8')
            } catch {
              actual = null
            }
            if (actual === null || sha256(actual) !== expected) {
              findings.push({ code: 'view_modified', path: relPath, message: 'projection was edited by hand; run regenerateViews()' })
            }
          }
        } catch {
          // No manifest yet: nothing was generated, so nothing can have been modified.
        }
        return { ok: findings.length === 0, findings }
      } catch (error) {
        return fail('verify_failed', error.message)
      }
    },
  }
}
