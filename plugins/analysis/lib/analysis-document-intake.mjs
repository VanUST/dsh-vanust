/**
 * PURPOSE
 *   Document intake on the Analysis service: parse a pasted plan-format document, preview
 *   added/changed/removed entities and unrecognized regions, and commit idempotently through
 *   the owning stores without ever deleting an absent entity or persisting document identity.
 * INPUTS
 *   cwd, {action: 'preview'|'commit', text, initiative?, expectedRev?}; parser module from the workspace.
 *   Preview returns its record revision as rev; commit sends that rev back as expectedRev.
 * OUTPUTS
 *   {ok, action, initiative, rev, added, changed, removed, unrecognized, refused, committed?}
 * KEYWORDS
 *   document intake, preview, commit, idempotent, analysis, case library, CT-INTAKE
 *
 * ACCEPTS: R-INTAKE
 * PROOF: node --test plugins/analysis/test/document-intake.test.mjs
 */
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mirror } from '../mirror.mjs'

const load = createRequire(import.meta.url)
const requirementKinds = ['BR', 'FR', 'NFR']

function parserFor(cwd) {
  const candidates = [
    join(cwd, 'scripts', 'lib', 'plan', 'intake.mjs'),
    fileURLToPath(new URL('../../../scripts/lib/plan/intake.mjs', import.meta.url)),
  ]
  for (const path of candidates) {
    if (!existsSync(path)) continue
    try {
      return load(path)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('plan intake parser is not available next to this workspace (scripts/lib/plan/intake.mjs)')
}

let planModule
function planLibFor(cwd) {
  if (planModule !== undefined) return planModule
  const candidates = [
    join(cwd, 'scripts', 'lib', 'plan', 'intake-plan.mjs'),
    fileURLToPath(new URL('../../../scripts/lib/plan/intake-plan.mjs', import.meta.url)),
  ]
  for (const path of candidates) {
    if (!existsSync(path)) continue
    try {
      planModule = load(path)
      return planModule
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  planModule = null
  return null
}

let casesModule
function caseLib() {
  if (casesModule !== undefined) return casesModule
  for (const specifier of ['../../test-cases/lib/document-case.mjs', '../../dsh-test-cases/lib/document-case.mjs']) {
    try {
      casesModule = load(specifier)
      return casesModule
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  casesModule = null
  return null
}

const textOf = (value) => typeof value === 'string' ? value.trim() : ''
const stringsOf = (value) => Array.isArray(value) ? value.filter((entry) => typeof entry === 'string').map((entry) => entry.trim()).filter((entry) => entry !== '') : []
const same = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null)
const changedFields = (wanted, existing, fields) => fields.filter((field) => !same(wanted[field], existing[field]))

function requirementCanonical(entity) {
  const kind = textOf(entity.kind).toUpperCase()
  return {
    id: textOf(entity.id),
    kind: requirementKinds.includes(kind) ? kind : 'FR',
    text: textOf(entity.text) || textOf(entity.capability) || textOf(entity.title),
    capability: textOf(entity.capability),
    acceptance: stringsOf(entity.acceptance),
  }
}

function decisionCanonical(entity) {
  return {
    id: textOf(entity.id),
    decision: textOf(entity.decision) || textOf(entity.text) || textOf(entity.title),
    rationale: textOf(entity.rationale) || 'owner decision',
    alternatives: stringsOf(entity.alternatives),
    requirementIds: stringsOf(entity.requirementIds),
  }
}

function requirementProblem(entity) {
  const canonical = requirementCanonical(entity)
  if (canonical.capability === '') {
    return { id: canonical.id, code: 'intake_capability_required', message: 'a requirement without capability is refused and not stored' }
  }
  if (canonical.acceptance.length === 0) {
    return { id: canonical.id, code: 'intake_acceptance_required', message: 'a requirement without acceptance criteria is refused and not stored' }
  }
  if (canonical.text === '') return { id: canonical.id, code: 'intake_text_required', message: 'a requirement without text is refused and not stored' }
  return null
}

function emptyGroups() {
  return { items: [], requirements: [], cases: [], decisions: [] }
}

export function createDocumentIntake(fields, scope) {
  const documentIntake = async (cwd, input = {}) => {
    const action = textOf(input.action).toLowerCase()
    if (action !== 'preview' && action !== 'commit') {
      return { ok: false, code: 'intake_action_required', message: 'document intake action must be preview or commit' }
    }
    const text = typeof input.text === 'string' ? input.text : ''
    if (text.trim() === '') return { ok: false, code: 'intake_text_required', message: 'document intake needs the pasted document text' }

    let parser
    try {
      parser = parserFor(cwd)
    } catch (error) {
      return { ok: false, code: 'intake_parser_unavailable', message: error instanceof Error ? error.message : String(error) }
    }
    const parsed = parser.parseDocument(text)
    const planLib = planLibFor(cwd)
    const requested = textOf(input.initiative)
    let initiative = /^[a-z0-9][a-z0-9-]{0,63}$/.test(requested) ? requested : parser.documentInitiative(text)
    let loaded
    if (initiative === '') {
      try {
        const listed = scope.list(cwd)
        const ids = Array.isArray(listed?.records) ? listed.records.filter((row) => row.ok === true).map((row) => row.id) : []
        if (ids.length === 1) initiative = ids[0]
      } catch {
        // A workspace without a readable record list still previews items and cases.
      }
    }
    if (initiative !== '') {
      loaded = scope.load(cwd, initiative)
      if (loaded.ok === false) return { ok: false, code: loaded.code ?? 'invalid_record', message: loaded.message ?? 'the Analysis Record could not be read' }
    }
    const current = loaded?.exists === true ? loaded.record : null

    let cases = []
    const library = caseLib()
    if (library !== null) {
      try {
        cases = library.readDocumentCases(cwd)
      } catch {
        cases = []
      }
    }

    const state = planLib === null ? null : await planLib.stateFor(cwd, input)
    const currentPlans = planLib === null ? new Map() : await planLib.currentPlanItems(state, initiative)

    const added = emptyGroups()
    const changed = emptyGroups()
    const removed = emptyGroups()
    const refused = { items: [], requirements: [], cases: [], decisions: [] }

    if (planLib !== null) {
      const previewed = await planLib.planPreviewItems(state, currentPlans, parsed.items, initiative)
      added.items = previewed.added
      changed.items = previewed.changed
      removed.items = previewed.removed
    } else {
      added.items = parsed.items.map((entity) => ({ ...entity }))
    }

    const currentRequirements = new Map((current?.requirements ?? []).map((row) => [row.id, row]))
    const parsedRequirementIds = new Set(parsed.requirements.map((row) => row.id))
    for (const entity of parsed.requirements) {
      const problem = requirementProblem(entity)
      if (problem !== null) refused.requirements.push(problem)
      const wanted = requirementCanonical(entity)
      const existing = currentRequirements.get(wanted.id)
      if (existing === undefined) {
        added.requirements.push({ ...entity })
        continue
      }
      const fields = ['kind', 'text', 'capability', 'acceptance']
      const diffs = changedFields(wanted, existing, fields)
      if (diffs.length > 0) changed.requirements.push({ ...entity, changes: diffs })
    }
    for (const row of current?.requirements ?? []) {
      if (parsedRequirementIds.has(row.id)) continue
      removed.requirements.push({ id: row.id, kind: row.kind, text: row.text, capability: row.capability ?? '', acceptance: Array.isArray(row.acceptance) ? row.acceptance : [], status: row.status })
    }

    const currentCases = new Map(cases.map((record) => [record.id, record]))
    const parsedCaseIds = new Set(parsed.cases.map((row) => row.id))
    const canonicalCase = (entity) => library === null ? entity : library.intakeCaseFields(entity)
    for (const entity of parsed.cases) {
      const wanted = canonicalCase(entity)
      const existing = currentCases.get(entity.id)
      if (existing === undefined) {
        added.cases.push({ ...entity })
        continue
      }
      const diffs = Object.keys(wanted).filter((key) => !same(wanted[key], existing[key]))
      if (diffs.length > 0) changed.cases.push({ ...entity, changes: diffs })
    }
    for (const record of cases) {
      if (parsedCaseIds.has(record.id)) continue
      removed.cases.push({ id: record.id, title: record.title, requirement: record.requirement, status: record.status })
    }

    const knownRequirementIds = new Set([
      ...(current?.requirements ?? []).map((row) => String(row.id)),
      ...parsed.requirements.filter((row) => !refused.requirements.some((issue) => issue.id === row.id)).map((row) => String(row.id)),
    ])
    const currentDecisions = new Map((current?.decisions ?? []).map((row) => [row.id, row]))
    const parsedDecisionIds = new Set(parsed.decisions.map((row) => row.id))
    for (const entity of parsed.decisions) {
      const wanted = decisionCanonical(entity)
      if (wanted.id === '') {
        refused.decisions.push({ id: '', code: 'decision_id_required', message: 'a decision without an id is not stored' })
        continue
      }
      if (/^ARCH/i.test(wanted.id) && !/^ARCH-[A-Z0-9-]+$/.test(wanted.id)) {
        refused.decisions.push({ id: wanted.id, code: 'decision_id_invalid', message: 'a decision id must be ARCH-<NAME> (uppercase letters, digits and hyphens)' })
        continue
      }
      if (wanted.decision === '') {
        refused.decisions.push({ id: wanted.id, code: 'decision_text_required', message: 'a decision without text is refused and not stored' })
        continue
      }
      const unknownRequirements = wanted.requirementIds.filter((id) => !knownRequirementIds.has(id))
      if (unknownRequirements.length > 0) {
        refused.decisions.push({ id: wanted.id, code: 'decision_requirement_unknown', message: 'requirement id(s) not in the record or the document: ' + unknownRequirements.join(', ') })
        continue
      }
      const existing = currentDecisions.get(wanted.id)
      if (existing === undefined) {
        added.decisions.push({ ...entity })
        continue
      }
      const diffs = changedFields(wanted, existing, ['decision', 'rationale', 'alternatives', 'requirementIds'])
      if (diffs.length > 0) changed.decisions.push({ ...entity, changes: diffs })
    }
    for (const row of current?.decisions ?? []) {
      if (parsedDecisionIds.has(row.id)) continue
      removed.decisions.push({ id: row.id, decision: row.decision })
    }

    const revision = Number.isInteger(current?.rev) ? current.rev : 0
    const base = {
      ok: true,
      action,
      initiative: initiative === '' ? null : initiative,
      rev: revision,
      recordStatus: current?.status ?? null,
      added,
      changed,
      removed,
      unrecognized: parsed.unrecognized,
      refused,
    }
    if (action === 'preview') return base
    if (input.by === 'agent' || input.origin === 'agent') return { ok: false, code: 'human_origin_required', message: 'document intake commit is the owner action; an agent-origin call writes nothing' }
    if (!Number.isInteger(input.expectedRev)) return { ok: false, code: 'revision_required', currentRev: revision, message: 'document intake commit needs expectedRev (the rev its preview returned); nothing was written' }
    if (input.expectedRev !== revision) return { ok: false, code: 'revision_conflict', currentRev: revision, message: `expected revision ${input.expectedRev}, the record is at ${revision}; nothing was written` }

    const refusedRequirementIds = new Set(refused.requirements.map((row) => row.id))
    const refusedDecisionIds = new Set(refused.decisions.map((row) => row.id))
    const committed = {
      requirements: { written: [], unchanged: [], refused: [...refused.requirements] },
      cases: { written: [], unchanged: [], refused: [] },
      decisions: { written: [], unchanged: [], refused: [...refused.decisions] },
      items: { written: [], unchanged: [], refused: [], unapproved: [] },
    }
    let latest = current
    const requireCandidates = [...added.requirements, ...changed.requirements].filter((entity) => !refusedRequirementIds.has(entity.id))
    const decisionCandidates = [...added.decisions, ...changed.decisions].filter((entity) => !refusedDecisionIds.has(entity.id))
    // The owner's approval is the confirmation: a document commit keeps a ready record ready (the
    // semantic impacts of the owner's own change are resolved in the same write) and re-readies a
    // draft whose pending impacts are already cleared, so the panel never leaves the record stuck.
    const keepReady = latest !== null && (latest.status === 'ready' || (latest.status === 'draft' && (latest.pendingImpacts ?? []).length === 0))
    if (requireCandidates.length > 0 || decisionCandidates.length > 0 || keepReady) {
      if (latest === null || initiative === '') {
        for (const entity of requireCandidates) committed.requirements.refused.push({ id: entity.id, code: 'analysis_required', message: 'no Analysis Record to receive the requirement; nothing was written' })
        for (const entity of decisionCandidates) committed.decisions.refused.push({ id: entity.id, code: 'analysis_required', message: 'no Analysis Record to receive the decision; nothing was written' })
      } else {
        const patch = {}
        if (requireCandidates.length > 0) {
          patch.requirements = requireCandidates.map((entity) => {
            const wanted = requirementCanonical(entity)
            const existing = (latest.requirements ?? []).find((row) => row.id === wanted.id)
            const quote = textOf(entity.raw) || wanted.capability || wanted.text
            // The owner's commit is the confirmation: the landed requirement is not a draft.
            const row = { ...wanted, source: { kind: 'owner', by: 'owner', quote }, draft: false }
            if (existing === undefined) {
              row.status = 'unverified'
              if ((latest.requirements ?? []).length > 0) row.newRequirementWhy = textOf(entity.newRequirementWhy) || ('document intake: not covered by existing requirement ' + latest.requirements[0].id)
            }
            return row
          })
        }
        if (decisionCandidates.length > 0) {
          const nextDecisions = [...(latest.decisions ?? [])]
          for (const entity of decisionCandidates) {
            const wanted = decisionCanonical(entity)
            const at = nextDecisions.findIndex((row) => row.id === wanted.id)
            if (at >= 0) nextDecisions[at] = wanted
            else nextDecisions.push(wanted)
          }
          patch.decisions = nextDecisions
        }
        if (keepReady) patch.status = 'ready'
        const result = scope.upsert(cwd, { initiative, expectedRev: latest.rev, patch, ...(keepReady ? { resolveImpacts: 'all' } : {}), by: 'human' })
        if (result?.ok === false) {
          const extra = { code: result.code ?? 'write_failed', message: result.message ?? 'the record refused the write', ...(result.findings ? { findings: result.findings } : {}) }
          for (const entity of requireCandidates) committed.requirements.refused.push({ id: entity.id, ...extra })
          for (const entity of decisionCandidates) committed.decisions.refused.push({ id: entity.id, ...extra })
        } else {
          latest = result.record ?? latest
          committed.requirements.written.push(...requireCandidates.map((entity) => entity.id))
          committed.decisions.written.push(...decisionCandidates.map((entity) => entity.id))
        }
      }
    }

    const caseCandidates = [...added.cases, ...changed.cases]
    if (caseCandidates.length > 0) {
      if (library === null) {
        for (const entity of caseCandidates) committed.cases.refused.push({ id: entity.id, code: 'case_library_unavailable', message: 'no case library is installed next to the analysis service; nothing was written' })
      } else {
        for (const entity of caseCandidates) {
          const result = library.commitDocumentCase(cwd, entity)
          if (result?.ok === false) committed.cases.refused.push({ id: entity.id, code: result.code ?? 'CASE_WRITE_FAILED', message: result.message ?? 'the case library refused the write' })
          else if (result.action !== 'unchanged') committed.cases.written.push({ id: result.id, action: result.action, revision: result.revision })
        }
      }
    }
    if (library !== null && state !== null && typeof library.mirrorDocumentCase === 'function') {
      for (const row of committed.cases.written) {
        try { await library.mirrorDocumentCase(state, { cwd, id: row.id }) } catch { /* the unapproved item names the link that did not resolve */ }
      }
    }
    committed.cases.unchanged = parsed.cases.filter((entity) => !caseCandidates.some((candidate) => candidate.id === entity.id)).map((entity) => entity.id)
    committed.requirements.unchanged = parsed.requirements.filter((entity) => !requireCandidates.some((candidate) => candidate.id === entity.id) && !refusedRequirementIds.has(entity.id)).map((entity) => entity.id)
    committed.decisions.unchanged = parsed.decisions.filter((entity) => !decisionCandidates.some((candidate) => candidate.id === entity.id) && !refusedDecisionIds.has(entity.id)).map((entity) => entity.id)

    let reqMirror
    if (state !== null && latest !== null && initiative !== '') {
      let knownReqs = []
      try { knownReqs = (await state.list('req'))?.rows ?? [] } catch { knownReqs = [] }
      const mirrorNeeded = committed.requirements.written.length > 0 || !knownReqs.some((row) => row.analysisRef?.initiative === initiative)
      if (mirrorNeeded) {
        try { reqMirror = await mirror(state, { cwd, initiative, record: latest }) } catch { /* the unapproved item names the link that could not resolve */ }
      } else reqMirror = { ok: true, skipped: 'no-requirement-change' }
    }
    if (planLib !== null) {
      await planLib.commitPlanItems({ state, currentPlans, parsed, added: added.items, changed: changed.items, committed, initiative })
    } else {
      for (const entity of [...added.items, ...changed.items]) committed.items.refused.push({ id: entity.id, code: 'state_core_unavailable', message: 'document intake plan helper is not available', part: 'plan' })
    }

    return { ...base, committed, ...(latest === null ? {} : { rev: latest.rev }), ...(reqMirror === undefined ? {} : { reqMirror }) }
  }

  return { documentIntake }
}
