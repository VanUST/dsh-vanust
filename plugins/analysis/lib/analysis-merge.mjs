import { asString, plainObject, requirementSpecHash } from './analysis-normalize.mjs'
import { AnalysisError, OBJECT_PATCHES, PATCHABLE, canonical, traceMappingOf } from './analysis-mask.mjs'
import { join } from 'node:path'
import { REQUIREMENT_TIERS } from '../store.mjs'
import { createHash } from 'node:crypto'

export function normalizedInitiative(value) {
  const initiative = asString(value)
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) {
    throw new AnalysisError('invalid_initiative', `initiative must be a kebab-case id (a-z, 0-9, '-', at most 64 chars), got ${JSON.stringify(value)}`)
  }
  return initiative
}

/**
 * Merge the patch's id-keyed arrays onto the stored ones (FX-AC-2).
 *
 * A PATCH NAMES WHAT IT CHANGES: a caller that adds or edits one requirement must not resend the
 * rest, and must not lose the task links of the requirements it did not mention. `requirements`
 * is keyed by `id` and `trace` by `requirementId`: an entry that names a stored row UPDATES that
 * row field by field (the fields it names replace, the fields it omits stay - a status-only
 * retirement keeps the text, criteria and source, and a trace row without `tasks` keeps its
 * links), an unnamed stored row stays where it was, a new entry is appended in patch order. Every
 * other array is still a replacement, and a requirement is retired by its status (rejected,
 * deferred, withdrawn, superseded), never by dropping it from the list.
 */
export function mergePatchByIds(patch, current) {
  const out = { ...patch }
  const merge = (stored, incoming, key) => {
    const rows = Array.isArray(incoming) ? incoming : []
    const keyed = new Map()
    for (const row of rows) if (plainObject(row) && asString(row[key]) !== '') keyed.set(asString(row[key]), row)
    // A NAMED ROW IS A PATCH, NOT A REPLACEMENT. Taking the incoming object whole would erase every
    // stored field the caller did not resend - the reason a one-requirement edit used to need the
    // entire record, and the way a status-only trace row lost its tasks.
    const merged = (Array.isArray(stored) ? stored : []).map((row) => {
      const next = keyed.get(asString(row?.[key]))
      if (next === undefined || !plainObject(row)) return (next ?? row)
      // E-W2a: A DELTA NAMES THE REV IT WAS READ AT. The stored row merges field by field, so a
      // delta `{id, fields..., expectedRev}` changes one field without resending the row; a rev
      // that moved under it refuses as stale before anything is written. `expectedRev` is control,
      // not content: it never reaches the stored row.
      if (next.expectedRev !== undefined) {
        if (!Number.isSafeInteger(next.expectedRev) || next.expectedRev !== current.rev) {
          throw new AnalysisError('stale', `the delta for "${asString(row?.[key])}" was read at rev ${String(next.expectedRev)}, the record is at rev ${current.rev}; nothing was written`, { currentRev: current.rev, expectedRev: next.expectedRev })
        }
      }
      const { expectedRev, ...fields } = next
      return { ...row, ...fields }
    })
    const seen = new Set(merged.map((row) => asString(row?.[key])))
    for (const row of rows) {
      if (plainObject(row) && asString(row[key]) !== '' && seen.has(asString(row[key]))) continue
      merged.push(row)
    }
    return merged
  }
  if (Array.isArray(out.requirements) && Array.isArray(current.requirements)) out.requirements = merge(current.requirements, out.requirements, 'id')
  if (Array.isArray(out.trace) && Array.isArray(current.trace)) out.trace = merge(current.trace, out.trace, 'requirementId')
  return out
}

export function mergePatch(current, patch) {
  const merged = JSON.parse(JSON.stringify(current))
  // E-W1b: EVERY unknown top-level key is refused in ONE answer, each named. Throwing on the first
  // made a caller fix ten typos in ten round trips. The code and the single-key message are the
  // ones the old throw produced; only the grouping is new.
  const unknown = []
  for (const key of Object.keys(patch)) {
    const value = patch[key]
    if (!PATCHABLE.has(key)) {
      unknown.push(key)
      continue
    }
    if (OBJECT_PATCHES.has(key) && plainObject(value) && plainObject(merged[key])) merged[key] = { ...merged[key], ...value }
    else merged[key] = value
  }
  if (unknown.length > 0) {
    const allowed = [...PATCHABLE].join(', ')
    const message = unknown.length === 1
      ? `patch field "${unknown[0]}" is not part of the Analysis Record; allowed: ${allowed}`
      : `patch fields ${unknown.map((key) => `"${key}"`).join(', ')} are not part of the Analysis Record; allowed: ${allowed}`
    throw new AnalysisError('unknown_field', message, {
      findings: unknown.map((key) => ({ code: 'unknown_field', path: key, severity: 'error', message: `patch field "${key}" is not part of the Analysis Record; allowed: ${allowed}` })),
    })
  }
  return merged
}

export function requirementMap(requirements) {
  return new Map(requirements.map((requirement) => [requirement.id, requirement]))
}

/**
 * The capability is a user/caller outcome, not an implementation action. A requirement states
 * product behaviour only; a technology choice is architecture and is redirected to the architect.
 * The machine cannot judge whether the outcome is the right one; it can refuse a formulation that
 * names a file, a command, a tool or a library, which is the observable difference between a
 * capability and a task. The vocabulary allows the word "tool" in prose; only a concrete name is
 * refused.
 */
export const ACTION_FILE = /\b[\w.-]+\.(?:mjs|js|cjs|ts|tsx|jsx|json|md|ya?ml|sh|ps1|toml|ini|excalidraw)\b/i
export const ACTION_PATH = /(?:^|[\s`'"([{])(?:(?:docs|plugins|scripts|state|tests|test|profile|src|app|lib|reports|designmap)\/[\w./-]+|(?:[\w.-]+\/){2,}[\w.-]+|[A-Za-z]:\\[\w.\\-]+)/
export const ACTION_COMMAND = /\b(?:node|npm|pnpm|yarn|make|git|bash|zsh|sh|python|python3|docker|kubectl|curl|wget|rg|grep|sed|awk)\s+[-\w/.]/i
export const ACTION_COMMAND_TOKEN = /\`(?:node|npm|pnpm|yarn|make|git|bash|zsh|sh|python|python3|docker|kubectl|curl|wget|rg|grep|sed|awk)\`/i
export const ACTION_TOOL = /(?:^|[^\w])[a-z][a-z0-9]*(?:_[a-z0-9]+)+(?=$|[^\w])/
export const ACTION_LIBRARY = /\b(?:library|framework|package|dependency|SDK)\s+(?:called\s+|named\s+)?[`'"]?@?[A-Za-z][\w./-]*/i
export const ACTION_LIBRARY_NAME = /\b(?:React|Vue|Svelte|Angular|Express|Fastify|Koa|Next\.js|Vite|Webpack|Rollup|Esbuild|Lodash|Zod|Axios|Prisma|Drizzle|SQLite|Postgres|MySQL|Redis|MongoDB|Tailwind|Bootstrap|Electron|TypeScript|jQuery)\b/

export function capabilityActionOf(value) {
  const text = asString(value)
  if (text === '') return ''
  const match = ACTION_FILE.exec(text) ?? ACTION_PATH.exec(text) ?? ACTION_COMMAND.exec(text) ?? ACTION_COMMAND_TOKEN.exec(text) ?? ACTION_TOOL.exec(text) ?? ACTION_LIBRARY.exec(text) ?? ACTION_LIBRARY_NAME.exec(text)
  return match === null ? '' : match[0]
}

/**
 * The write-time capability rule. It compares the incoming requirement with the STORED one, not
 * with the patch: a status-only entry must not be read as "text changed", and a patch that names
 * one requirement says nothing about the others. A new requirement and a changed text need a
 * capability; a new requirement on an existing record also needs newRequirementWhy naming the
 * existing requirement that does not cover it.
 */
export function requirementWriteRefusal(current, requirements, rev) {
  const previous = requirementMap(current.requirements)
  for (const requirement of requirements) {
    const before = previous.get(requirement.id)
    const added = before === undefined
    const textChanged = before !== undefined && before.text !== requirement.text
    if (!added && !textChanged) continue
    if (requirement.draft === true) continue
    const capability = asString(requirement.capability)
    if (capability === '') {
      return {
        ok: false,
        code: 'capability_required',
        ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
        message: `requirement "${requirement.id}" must carry a capability: what the user or caller gets and what stays true after the code is reworked. State the capability, not a file, command or tool. If the work implements an existing requirement, attach to it with reqIds; if it is side work, use chore:true with choreReason.`,
      }
    }
    const action = capabilityActionOf(capability) || capabilityActionOf(requirement.text)
    if (action !== '') {
      return {
        ok: false,
        code: 'capability_action',
        ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
        message: `requirement "${requirement.id}" names "${action}" in its capability or text: a requirement states product behaviour only, and a file, command, tool or library is an implementation choice. That choice is architecture: send it to the architect instead of recording it as a requirement. The requirement was not recorded as stated; state what the user or caller can do and what remains true.`,
      }
    }
    if (added && current.requirements.length > 0) {
      const why = asString(requirement.newRequirementWhy)
      const existing = current.requirements.map((row) => row.id)
      if (why === '') {
        return {
          ok: false,
          code: 'new_requirement_why_required',
          ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
          message: `new requirement "${requirement.id}" needs newRequirementWhy naming the existing requirement of this record (${existing.join(', ')}) that does not cover the capability; otherwise attach the work to that requirement (reqIds) or record it as side work (chore:true with choreReason).`,
        }
      }
      if (!existing.some((id) => why.includes(id))) {
        return {
          ok: false,
          code: 'new_requirement_why_invalid',
          ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
          message: `newRequirementWhy for "${requirement.id}" names no existing requirement of this record (${existing.join(', ')}); name the requirement this capability is not covered by, attach the work to it (reqIds), or record it as side work (chore:true with choreReason).`,
        }
      }
    }
  }
  return undefined
}

/** A requirement's weight; a record written before `tier` existed reads as `normal`. */
export const tierOf = (requirement) => {
  const tier = asString(requirement?.tier)
  return REQUIREMENT_TIERS.includes(tier) ? tier : 'normal'
}

/** The owner's words that carry a deferral, withdrawal or replacement. */
export const ownerQuoteOf = (requirement) => asString(requirement?.ownerQuote) || asString(requirement?.source?.quote)
export const decidedByOf = (requirement) => (asString(requirement?.source?.by) === 'owner' ? 'owner' : 'agent')

/**
 * The status-model write rule (ARCH-STATUS-1). A deferral, a withdrawal and a replacement are
 * decisions, not edits: they need a deadline, the owner's words and, for a must, the owner
 * himself. The rule fires on the TRANSITION only, so a migration that completes an existing
 * deferral (previous status already `deferred`) is not refused by the rule it is repairing.
 */
export function requirementDecisionRefusal(current, requirements, rev) {
  const previous = requirementMap(current.requirements)
  for (const requirement of requirements) {
    const before = previous.get(requirement.id)
    const wasStatus = asString(before?.status)
    const refusal = (code, message) => ({
      ok: false,
      code,
      ...(Number.isInteger(rev) && rev > 0 ? { currentRev: rev } : {}),
      message,
    })
    if (requirement.status === 'deferred' && wasStatus !== 'deferred') {
      if (asString(requirement.expiresAt) === '') {
        return refusal('deferral_expires_required', `requirement "${requirement.id}" cannot be deferred without expiresAt: a deferral is a date in UTC, not an open-ended park`)
      }
      if (Number.isNaN(Date.parse(requirement.expiresAt))) {
        return refusal('deferral_expires_invalid', `requirement "${requirement.id}" has an expiresAt that is not an ISO timestamp: ${requirement.expiresAt}`)
      }
      if (ownerQuoteOf(requirement) === '') {
        return refusal('deferral_owner_quote_required', `requirement "${requirement.id}" cannot be deferred without the owner's quote: record ownerQuote (or source.quote) with the owner's own words`)
      }
      if (tierOf(requirement) === 'must' && decidedByOf(requirement) !== 'owner') {
        return refusal('must_deferral_owner_only', `requirement "${requirement.id}" is tier must and only the owner may defer it; an agent records the owner's decision with source.by "owner"`)
      }
    }
    if (requirement.status === 'withdrawn' && wasStatus !== 'withdrawn' && (ownerQuoteOf(requirement) === '' || decidedByOf(requirement) !== 'owner')) {
      return refusal('withdrawal_owner_only', `requirement "${requirement.id}" is withdrawn only by the owner: record ownerQuote and source.by "owner"`)
    }
    if (requirement.status === 'superseded' && wasStatus !== 'superseded') {
      const replacement = asString(requirement.by)
      const known = replacement !== '' && requirements.some((entry) => entry.id === replacement && entry.id !== requirement.id)
      if (decidedByOf(requirement) !== 'owner' || !known) {
        return refusal('supersession_owner_required', `requirement "${requirement.id}" is superseded only by the owner and must name the replacing requirement in by; got by "${replacement}"`)
      }
    }
    if (before !== undefined && tierOf(before) === 'must' && tierOf(requirement) === 'backlog' && decidedByOf(requirement) !== 'owner') {
      return refusal('must_backlog_owner_only', `requirement "${requirement.id}" is tier must; neither an agent nor a migration may move it to backlog to take it out of the debt`)
    }
  }
  return undefined
}

export function requirementChanges(before, after) {
  const previous = requirementMap(before)
  const next = requirementMap(after)
  const changes = []
  const forecastOf = (requirement) => JSON.stringify(canonical({ forecast: asString(requirement?.forecast), falsification: asString(requirement?.falsification) }))
  for (const requirement of after) {
    if (!previous.has(requirement.id)) changes.push({ id: requirement.id, kind: 'added' })
    else if (requirementSpecHash(previous.get(requirement.id)) !== requirementSpecHash(requirement)
      || forecastOf(previous.get(requirement.id)) !== forecastOf(requirement)) changes.push({ id: requirement.id, kind: 'changed' })
  }
  for (const requirement of before) {
    if (!next.has(requirement.id)) changes.push({ id: requirement.id, kind: 'removed' })
  }
  return changes
}

/**
 * The non-requirement semantic shape. A changed process, decision or open question is as
 * much a change to the analysis as a new component or a breaking contract, so any of them
 * reopens a ready record. Requirements and designRef are handled separately.
 */
export function architectureHash(record) {
  return createHash('sha256')
    .update(JSON.stringify(canonical({
      title: record.title,
      requestedSolution: record.requestedSolution,
      businessOutcome: record.businessOutcome,
      process: record.process,
      architecture: record.architecture,
      data: record.data,
      contracts: record.contracts,
      invariants: record.invariants,
      decisions: record.decisions,
      openQuestions: record.openQuestions,
      sizing: record.sizing,
      traceMap: traceMappingOf(record),
    })))
    .digest('hex')
}

export function affectedOf(record, input) {
  const affected = {
    requirementIds: new Set(), processIds: new Set(), componentIds: new Set(),
    contractIds: new Set(), dataIds: new Set(), taskIds: new Set(), global: false,
  }
  const kind = asString(input.kind) || 'requirement'
  const targetId = asString(input.targetId)
  const requirementId = asString(input.requirementId)
  let rows = record.trace
  if (requirementId !== '') {
    rows = rows.filter((row) => row.requirementId === requirementId)
    affected.requirementIds.add(requirementId)
  } else if (targetId === '' || kind === 'architecture' || kind === 'design') {
    affected.global = true
  } else if (kind === 'component') {
    affected.componentIds.add(targetId)
    for (const component of record.architecture.components) {
      if (component.dependsOn.includes(targetId)) affected.componentIds.add(component.id)
    }
    for (const data of record.data) {
      const owner = record.architecture.components.find((component) => component.owns.includes(data.id))
      if (owner !== undefined && affected.componentIds.has(owner.id)) affected.dataIds.add(data.id)
    }
    for (const contract of record.contracts) {
      if (contract.between.includes(targetId) || contract.between.some((id) => affected.componentIds.has(id))) affected.contractIds.add(contract.id)
    }
    rows = rows.filter((row) => affected.componentIds.has(row.componentId))
  } else if (kind === 'contract') {
    affected.contractIds.add(targetId)
    const contract = record.contracts.find((entry) => entry.id === targetId)
    for (const id of contract?.between ?? []) affected.componentIds.add(id)
    rows = rows.filter((row) => row.contractIds.includes(targetId) || affected.componentIds.has(row.componentId))
  } else if (kind === 'data') {
    affected.dataIds.add(targetId)
    const owner = record.architecture.components.find((component) => component.owns.includes(targetId))
    if (owner !== undefined) affected.componentIds.add(owner.id)
    rows = rows.filter((row) => row.dataIds.includes(targetId) || affected.componentIds.has(row.componentId))
  } else if (kind === 'invariant') {
    affected.global = true
  } else {
    affected.global = true
  }
  for (const row of rows) {
    affected.requirementIds.add(row.requirementId)
    if (row.processId !== '') affected.processIds.add(row.processId)
    if (row.componentId !== '') affected.componentIds.add(row.componentId)
    for (const id of row.contractIds) affected.contractIds.add(id)
    for (const id of row.dataIds) affected.dataIds.add(id)
    for (const task of row.tasks) affected.taskIds.add(task.taskId)
  }
  if (affected.requirementIds.size === 0) {
    for (const requirement of record.requirements) affected.requirementIds.add(requirement.id)
  }
  return {
    requirementIds: [...affected.requirementIds].sort(),
    processIds: [...affected.processIds].sort(),
    componentIds: [...affected.componentIds].sort(),
    contractIds: [...affected.contractIds].sort(),
    dataIds: [...affected.dataIds].sort(),
    taskIds: [...affected.taskIds].sort(),
    global: affected.global,
  }
}

/**
 * Create the service over one workspace.
 *
 * @param config - `{ dir, historyLimit }`.
 * @param logger - Optional logger; failures never depend on it.
 */
