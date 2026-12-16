import { authorityOf } from '../store.mjs'

export function createApplyHelpers(fields) {
  const { service } = fields
function withRevision(result, context = {}) {
  if (result === null || typeof result !== 'object' || Array.isArray(result)) return result
  if (result.rev !== undefined && result.rev !== null) return result
  if (result.ok === true) return { ...result, rev: result.record?.rev ?? result.currentRev ?? null }
  if (result.currentRev !== undefined) return { ...result, rev: result.currentRev }
  // A refusal that does not carry the revision still tells the caller where the record is.
  const initiative = String(context.initiative ?? '')
  if (initiative !== '' && context.cwd !== undefined) {
    try {
      const read = service.read(context.cwd, { initiative })
      if (read?.ok === true && read.exists !== false) return { ...result, rev: read.record?.rev ?? null }
    } catch {
      // An unreadable record keeps the refusal's own shape.
    }
  }
  return result
}

/** E-W3a: the small facts a client needs, from the same read and the same debt count. */
function metaOf(cwd, initiative) {
  const read = service.read(cwd, { initiative })
  if (read?.ok !== true || read.exists === false) return read
  const record = read.record
  const rows = Array.isArray(record.requirements) ? record.requirements : []
  const requirements = rows.map((row) => ({ id: String(row.id), status: String(row.status) }))
  // PROVABLE = the requirements whose basis the record itself verifies (authorityOf recomputes an
  // owner quote hash). A message or document basis is resolved against the session at the proof,
  // so it is counted separately instead of being called unprovable.
  const approved = rows.filter((row) => authorityOf(row).approved === true).length
  const external = rows.filter((row) => ['message', 'document', 'proposal'].includes(String(row.source?.kind ?? ''))).length
  const debt = typeof service.debt === 'function' ? service.debt(cwd) : undefined
  const owed = Array.isArray(debt?.items) ? debt.items.filter((item) => item.initiative === record.id).length : null
  const findings = Array.isArray(read.check?.findings) ? read.check.findings : []
  return {
    ok: true,
    exists: true,
    initiative: record.id,
    rev: record.rev,
    status: record.status,
    debt: owed,
    threshold: debt?.threshold ?? null,
    provable: { n: approved, m: rows.length, externalBasis: external },
    check: {
      ok: read.check?.ok === true,
      errors: findings.filter((finding) => finding.severity === 'error').length,
      warnings: findings.filter((finding) => finding.severity === 'warning').length,
    },
    requirements,
  }
}

/** E-W3a: the compact views analysis_read answers when a selector is set. */
function readSelected(cwd, initiative, selector) {
  const read = service.read(cwd, { initiative })
  if (read?.ok !== true || read.exists === false) return read
  const record = read.record
  if (selector === 'meta') return metaOf(cwd, initiative)
  const head = { ok: true, exists: true, initiative: record.id, rev: record.rev }
  if (selector === 'requirements') {
    return {
      ...head,
      requirements: (record.requirements ?? []).map((row) => ({
        id: String(row.id),
        kind: String(row.kind),
        status: String(row.status),
        criteria: Array.isArray(row.acceptance) ? row.acceptance.length : 0,
        capability: String(row.capability ?? '') !== '',
        source: String(row.source?.kind ?? ''),
        ...(String(row.expiresAt ?? '') === '' ? {} : { expiresAt: String(row.expiresAt) }),
      })),
    }
  }
  if (selector === 'trace') {
    return {
      ...head,
      trace: (record.trace ?? []).map((row) => ({
        requirementId: String(row.requirementId),
        status: String(row.status),
        processId: String(row.processId ?? ''),
        componentId: String(row.componentId ?? ''),
        tasks: (row.tasks ?? []).map((task) => ({ taskId: String(task.taskId), role: String(task.role ?? ''), at: String(task.at ?? ''), evidence: (task.evidence ?? []).length })),
      })),
    }
  }
  if (selector === 'human') {
    return { ...head, human: record.human ?? null }
  }
  // R-CONTROL AC-2: the replay view is the live requirements plus the tombstones, each removed
  // row marked deleted so the history reconstructs without pretending the row still exists.
  if (selector === 'replay') {
    const removed = typeof service.removedRequirements === 'function' ? service.removedRequirements(cwd, initiative) : []
    return {
      ...head,
      requirements: [
        ...(record.requirements ?? []).map((row) => ({ ...row, deleted: false })),
        ...removed.map((entry) => ({
          ...entry.requirement,
          deleted: true,
          deletedAt: entry.at,
          deletedBy: entry.by,
          deletedReason: entry.reason,
          deletedAtRev: entry.rev,
        })),
      ],
    }
  }
  return { ok: false, code: 'invalid_selector', message: `analysis_read: selector "${selector}" is not one of meta, requirements, trace, human, replay` }
}
  return { metaOf, readSelected, withRevision }
}
