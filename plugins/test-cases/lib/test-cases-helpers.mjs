import { dirname, isAbsolute, join, resolve } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { Refusal } from './store.mjs'
import { fileHash } from './schema.mjs'
import { sectionText } from './test-cases-rules.mjs'

// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
export const { presetOf, surfaceAllows, workingDir, humanFieldProblem } = hostKit

/**
 * B4: the case library and its relative test/product paths live at the workspace root, not at
 * whatever subdirectory a session or process happens to run in. Walk up from workingDir to the
 * nearest ancestor that holds the configured case library; fall back to workingDir when none does.
 */
export function workspaceRoot(agent, config = {}) {
  const start = workingDir(agent)
  const configured = typeof config?.dir === 'string' && config.dir !== '' ? config.dir : 'docs/cases'
  if (isAbsolute(configured)) return start
  const parts = configured.split('/').filter(Boolean)
  let current = resolve(start)
  for (let depth = 0; depth < 64; depth += 1) {
    if (existsSync(join(current, ...parts))) return current
    const parent = dirname(current)
    if (parent === current) break
    current = parent
  }
  return start
}


/**
 * The criterion ids a requirement's acceptance gives, or null when the register cannot answer.
 *
 * WHY THE CASE COMPARES THEM. A case names the criteria it covers (criterionId and
 * coveredCriterionIds), and every reader that counts coverage reads the requirement's acceptance
 * list by position - AC-1, AC-2, ... (the analysis record, the plan projection and the case gate do
 * the same). A case that names an id the requirement does not have covers nothing, and today the
 * mismatch surfaces only AFTER a run: the owner measured cases whose ids did not exist and the
 * testers were sent back. The write reads the same list and refuses, naming the ids it has.
 *
 * Null means "not readable": a library outside a workspace with a register (tests, a bare profile)
 * keeps the old permissive write instead of inventing a refusal from a missing file.
 */
export function requirementCriterionIds(workspace, reqId) {
  const id = typeof reqId === 'string' ? reqId.trim() : ''
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) return null
  const path = join(workspace, 'state', 'req', id + '.md')
  let text
  try {
    if (!existsSync(path)) return null
    text = readFileSync(path, 'utf8')
  } catch {
    return null
  }
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (frontmatter === null) return null
  const line = frontmatter[1].split(/\r?\n/).find((row) => row.startsWith('criteria:'))
  // A requirement whose criteria line is absent names no criterion: it is known and empty.
  if (line === undefined) return []
  let list
  try {
    list = JSON.parse(line.slice('criteria:'.length).trim())
  } catch {
    return null
  }
  if (!Array.isArray(list)) return null
  return list
    .filter((criterion) => String(criterion).trim() !== '')
    .map((_, at) => 'AC-' + (at + 1))
}

/**
 * Refuse a case whose criterion ids the requirement does not declare. The refusal names the ids
 * the requirement has, because "criterion id not found" alone leaves the author guessing the rule.
 */
export function assertKnownCriteria(workspace, reqId, ids) {
  const requested = (Array.isArray(ids) ? ids : [])
    .filter((id) => typeof id === 'string' && id.trim() !== '')
    .map((id) => id.trim())
  if (requested.length === 0) return
  const allowed = requirementCriterionIds(workspace, reqId)
  if (allowed === null) return
  const unknown = requested.filter((id) => !allowed.includes(id))
  if (unknown.length === 0) return
  const offered = allowed.length === 0
    ? 'it has no acceptance criteria'
    : 'its acceptance ids are ' + allowed.join(', ')
  throw new Refusal('CRITERION_UNKNOWN', 'case names criterion ' + unknown.map((id) => '"' + id + '"').join(', ') + '; requirement ' + reqId + ' does not declare it - ' + offered + '. A case covers a criterion only by the id the requirement gives it')
}

/**
 * The surface entries of a case, hashed now.
 *
 * A DECLARED SURFACE MUST BE HASHABLE. An unreadable path used to be stored as `sha256: ''`,
 * which made the surface inert: the case stayed verified after the product changed. That empty
 * hash is exactly how a stale install hid a new tree hash, so the write refuses instead.
 */
export function surfaceEntries(paths, workspace) {
  const entries = []
  for (const path of Array.isArray(paths) ? paths : []) {
    if (typeof path !== 'string' || path === '') continue
    const sha256 = fileHash(join(workspace, path))
    if (typeof sha256 !== 'string' || sha256 === '') {
      throw new Refusal('SURFACE_HASH_UNAVAILABLE', `the declared surface "${path}" cannot be read in ${workspace}; an empty hash would never invalidate the case`)
    }
    entries.push({ path, sha256 })
  }
  return entries
}

/**
 * Keep one agent's case tools in line with its CURRENT preset.
 *
 * A seat selected on a blank session is committed as `agent-preset/selected`, which is raised
 * on the ROOT context and may arrive after `agent/created`; the previous set is disposed
 * before the new one is registered, or the duplicate registration would throw.
 */
export function installCaseGate(ctx, { policy, tools, showSection }) {
  const installed = new Map()
  const sectionFor = (agent, preset) => {
    const granted = (Array.isArray(policy[preset]) ? policy[preset] : []).filter((name) => tools[name] !== undefined)
    if (showSection && granted.length > 0 && typeof agent?.ctx?.systemPrompt?.section === 'function') {
      agent.ctx.systemPrompt.section({
        name: 'deployment:test-cases',
        order: 123,
        // The text follows the SAME row that registers the tools: a section that names a verb the
        // role does not have is an instruction it can neither follow nor report.
        text: sectionText(granted),
      })
    }
  }
  const sync = (agent) => {
    if (agent === undefined || agent === null) return
    try {
      const preset = presetOf(agent, ctx)
      const current = installed.get(agent)
      if (current !== undefined && current.preset === preset) return
      if (current !== undefined) {
        for (const dispose of current.disposers) {
          try {
            dispose()
          } catch {
            // A failing disposer must not take the session down.
          }
        }
        installed.delete(agent)
      }
      // Fail closed: an unrecognised or unlisted preset gets NO case tools.
      const granted = Array.isArray(policy[preset]) ? policy[preset] : []
      const selected = granted.filter((name) => tools[name] !== undefined && surfaceAllows(agent, name, ctx)).map((name) => tools[name])
      if (selected.length > 0) {
        const disposers = selected.map((tool) => agent.ctx.tools.register(tool)).filter((dispose) => typeof dispose === 'function')
        installed.set(agent, { preset, disposers })
      }
      sectionFor(agent, preset)
    } catch {
      // Never throw into agent/created: an exception there cancels the session creation.
    }
  }
  ctx.on('agent/created', ({ agent }) => sync(agent))
  if (typeof ctx.root?.on === 'function') {
    ctx.root.on('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      let live
      try {
        live = ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      if (live !== undefined && live !== null) sync(live)
    })
  }
  ctx.on('agent/pre-step', (payload, next) => {
    sync(payload?.agent)
    return next()
  }, { prepend: true })
}

// The case surface per role (design §5.3: intake at the root, the run/verify loop only
// where a role proves changes, read-only where it cites them). A preset absent from this
// map - gatherer included - gets NO case tools.