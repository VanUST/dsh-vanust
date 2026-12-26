import { dirname } from 'node:path'
import { mkdirSync, readdirSync, renameSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { ambiguousOwnershipOf, checkRecord, completionOf, fingerprintStatusOf, normalizeRecord, normalizedInitiative, validateStrict } from '../store.mjs'
import { completionContextFor } from './analysis-completion-context.mjs'
export function createServiceBase(fields, scope) {
    const { config, dirName, revisions } = fields
  const archiveStale = (...args) => scope.archiveStale(...args)
  const change = (...args) => scope.change(...args)
  const check = (...args) => scope.check(...args)
  const impact = (...args) => scope.impact(...args)
  const loadAll = (...args) => scope.loadAll(...args)
  const storeDir = (cwd) => (isAbsolute(dirName) ? dirName : resolve(cwd, dirName))
  const recordPath = (cwd, initiative) => join(storeDir(cwd), `${initiative}.json`)
  const timestamp = () => new Date().toISOString()
  /**
   * CT-AUTHORITY: the one question only the harness history can answer - does this message exist
   * and does it belong to the owner? The adapter injects `resolveMessage`; without it every
   * message reference is unresolvable and reads as a proposal, the fallback fixed for a
   * composition that exposes no message history.
   */
  const resolveAuthorityMessage = (cwd, requirement, message) => {
    if (typeof config.resolveMessage !== 'function') return false
    try {
      return config.resolveMessage(cwd, requirement, message) === true
    } catch {
      return false
    }
  }

  // READ TOLERANCE, WRITE STRICTNESS. `tolerateUnknownKeys` is passed by the READ paths only
  // (read, list, check, the close-guard's loadAll, the projections); every writer calls without it,
  // so a stored key this version does not know still refuses the write instead of being erased.
  const load = (cwd, initiative, options = {}) => {
    const path = recordPath(cwd, initiative)
    if (!existsSync(path)) return { exists: false, ok: true, path, unknownKeys: [] }
    let raw
    try {
      raw = JSON.parse(readFileSync(path, 'utf8'))
    } catch (error) {
      return { exists: true, ok: false, code: 'malformed', message: `${path} is not readable JSON: ${error.message}`, path }
    }
    // Reading never writes, so content limits are not enforced here: a record stored by an
    // earlier version (or before a limit existed) stays legible rather than becoming
    // unreadable. Every WRITE path validates with the limits enforced.
    const tolerant = options.tolerateUnknownKeys === true
    const validation = validateStrict(raw, { allowAmbiguousOwnership: true, requireContent: false, enforceLimits: false, tolerateUnknownKeys: tolerant })
    if (!validation.ok) {
      return { exists: true, ok: false, code: 'invalid_record', message: validation.findings[0]?.message ?? 'invalid record', findings: validation.findings, path }
    }
    try {
      const record = normalizeRecord(raw, initiative, { allowAmbiguousOwnership: true })
      return {
        exists: true,
        ok: true,
        record,
        path,
        fingerprint: fingerprintStatusOf(record),
        ambiguousOwnership: ambiguousOwnershipOf(record),
        // The keys this reader ignored, named: the caller reports them as warnings.
        unknownKeys: tolerant ? validation.findings.filter((finding) => finding.severity === 'warning') : [],
      }
    } catch (error) {
      return { exists: true, ok: false, code: error?.code ?? 'invalid_record', message: error?.message ?? String(error), path }
    }
  }

  const write = (path, record) => {
    mkdirSync(dirname(path), { recursive: true })
    const temp = `${path}.${process.pid}.${Date.now()}.tmp`
    writeFileSync(temp, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
    renameSync(temp, path)
    // The service instance remembers the revision it last wrote per initiative, so a reader
    // that asks with another workspace root can still tell that a question snapshot is stale.
    if (revisions !== undefined && typeof record?.id === 'string' && Number.isSafeInteger(record?.rev)) revisions.set(record.id, record.rev)
  }
  const latestRevision = (initiative) => {
    const id = typeof initiative === 'string' ? initiative.trim() : ''
    return revisions !== undefined && revisions.has(id) ? revisions.get(id) : null
  }

  const staleOf = (record, fingerprintState) => {
    if (!fingerprintState.matches) return { code: 'fingerprint_mismatch', message: 'the semantic contents no longer match the recorded fingerprint' }
    if (record.pendingImpacts.length > 0) {
      return { code: 'pending_impact', message: `${record.pendingImpacts.length} unresolved impact(s): ${record.pendingImpacts.map((impact) => impact.id || impact.change).join(', ')}` }
    }
    return null
  }

  const describe = (record, fingerprintState = fingerprintStatusOf(record), tolerated = [], cwd = undefined) => {
    const fingerprintMatches = fingerprintState.matches
    const base = checkRecord(record, { fingerprintMatches, legacyFingerprint: fingerprintState.legacy, legacyVersion: fingerprintState.version })
    // A tolerated unknown key is REPORTED, not swallowed: the check the caller reads carries it as
    // a warning (analysis_check, the read, the projections), and it never turns the record unready.
    const check = tolerated.length === 0 ? base : {
      ...base,
      findings: [...base.findings, ...tolerated],
      warnings: (base.warnings ?? 0) + tolerated.length,
    }
    const completion = completionOf(record, check, cwd === undefined ? {} : completionContextFor(config, cwd))
    return {
      rev: record.rev,
      status: record.status,
      updatedAt: record.updatedAt,
      fingerprint: record.fingerprint,
      fingerprintMatches,
      legacyFingerprint: fingerprintState.legacy ? { recognized: true, version: fingerprintState.version } : null,
      stale: staleOf(record, fingerprintState),
      readiness: check,
      check,
      completion,
    }
  }

  const read = (cwd, input = {}) => {
    archiveStale(cwd)
    const initiative = normalizedInitiative(input.initiative)
    const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
    if (!loaded.ok) return { ok: false, code: loaded.code, message: loaded.message }
    if (!loaded.exists) return { ok: true, exists: false, initiative }
    return {
      ok: true,
      exists: true,
      initiative,
      record: loaded.record,
      humanMissing: loaded.record.human === undefined,
      ambiguousOwnership: loaded.ambiguousOwnership === true,
      ...describe(loaded.record, loaded.fingerprint, loaded.unknownKeys, cwd),
    }
  }

  const list = (cwd) => {
    archiveStale(cwd)
    const path = storeDir(cwd)
    if (!existsSync(path)) return { ok: true, records: [] }
    const records = []
    for (const name of readdirSync(path).filter((entry) => entry.endsWith('.json')).sort()) {
      const initiative = name.slice(0, -'.json'.length)
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) continue
      const loaded = load(cwd, initiative, { tolerateUnknownKeys: true })
      if (!loaded.ok) {
        records.push({ id: initiative, ok: false, code: loaded.code, message: loaded.message })
        continue
      }
      records.push({
        id: initiative,
        ok: true,
        rev: loaded.record.rev,
        status: loaded.record.status,
        class: loaded.record.sizing.class,
        title: loaded.record.title,
        updatedAt: loaded.record.updatedAt,
        humanMissing: loaded.record.human === undefined,
        legacyFingerprint: loaded.fingerprint?.legacy === true ? { recognized: true, version: loaded.fingerprint.version } : null,
        ambiguousOwnership: loaded.ambiguousOwnership === true,
        stale: staleOf(loaded.record, loaded.fingerprint ?? { matches: false }),
        unknownKeys: (loaded.unknownKeys ?? []).length,
      })
    }
    return { ok: true, records }
  }

  /**
   * Independent readiness findings for a structurally invalid patch. Structural and semantic
   * defects are reported in the SAME response, but a semantic finding inside a structurally
   * broken subtree is dropped: it is a cascade of that defect, not new information.
   */
  const independentSemanticFindings = (cwd, merged, structural) => {
    let normalized
    try {
      normalized = normalizeRecord(merged, merged.id)
    } catch {
      return []
    }
    const check = checkRecord(normalized, { fingerprintMatches: true })
    const broken = structural.map((finding) => finding.path).filter((path) => typeof path === 'string' && path !== '')
    const suppressed = (path) => broken.some((prefix) => path === prefix || path.startsWith(`${prefix}.`) || path.startsWith(`${prefix}[`))
    const seen = new Set(structural.map((finding) => `${finding.code}@${finding.path}`))
    const extra = []
    for (const finding of check.findings) {
      if (finding.severity !== 'error' || finding.code === 'fingerprint_mismatch') continue
      if (suppressed(finding.path)) continue
      const key = `${finding.code}@${finding.path}`
      if (seen.has(key)) continue
      seen.add(key)
      extra.push({ ...finding, source: 'semantic' })
    }
    return extra
  }

  return { describe, independentSemanticFindings, latestRevision, list, load, read, recordPath, resolveAuthorityMessage, staleOf, storeDir, timestamp, write }
}
