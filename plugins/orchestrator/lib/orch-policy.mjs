import { createRequire } from 'node:module'
// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const loadStore = (specifiers, missing) => {
  const load = createRequire(import.meta.url)
  for (const specifier of specifiers) {
    try { return load(specifier) } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error(missing)
}
const hostKit = loadStore(['@cc/dsh-host-kit', '../../host-kit/index.mjs'], '@cc/dsh-host-kit is not installed next to this plugin')
const analysisStore = loadStore(['@cc/dsh-analysis/store', '../../analysis/store.mjs'], '@cc/dsh-analysis/store is not installed next to the orchestrator plugin; the change-class set has one owner')
export const CHANGE_CLASSES = Object.freeze([...analysisStore.CHANGE_CLASSES])
export const { presetOf, workingDir } = hostKit

/** Cordis function-plugin name; also the id a profile patch targets. */
export const name = 'orchestrator'

/** All four services are required; the taskboard row must be mounted first. */
export const inject = ['tools', 'subagents', 'systemPrompt', 'taskboard']

/**
 * The preset this root policy describes.
 *
 * A preset IS a role: its own tool list and its own persona. The orchestrator-specific part
 * (roles, delegation, the task ledger claim) is a statement about this one role, so a root
 * running another preset (`cordis`, `backend`, the hands-on `standard`) must not receive it -
 * the fix for a policy applied to "any root" is a gate by preset, not a more cautious wording.
 * The common working policy (ROOT_COMMON_POLICY) is safe for every root and is always rendered.
 *
 * THE GATE RUNS AT PROMPT ASSEMBLY, NOT AT `agent/created`. A preset selected on a blank
 * session is committed before the first message, while the creation header still carries the
 * default (measured 2026-11-17: the registry projection answered nothing at `agent/created`
 * and the header said `orchestrator` after the user had chosen `cordis`). A decision taken in
 * the listener would therefore describe a role the session does not run. The section is
 * registered once and renders only the common part for every other preset.
 */
export const POLICY_PRESET = 'orchestrator'

export {
  ARCHITECT_ROOT_POLICY, BOARD_WIP_LIMIT, CHILD_ORCHESTRATOR_POLICY, CHILD_POLICY,
  ROOT_COMMON_POLICY, ROOT_POLICY, SHARED_DOC_BLOCK,
} from './policy-text.mjs'

/**
 * THE CHANGE CLASS IS COUNTED, NOT TAKEN ON THE CALLER'S WORD (ARCH-CHANGE-1).
 * A change is L2 when its diff touches a contract, the architecture, or data; L0 when it is a
 * single local file with none of those; L1 otherwise. The scope names the planned diff, and an
 * architectureImpact declaration is itself an L2 signal. A class may be RAISED, never LOWERED: a
 * declaration heavier than this answer starts (it only adds gates), a lighter one is refused
 * (change_class_mismatch) naming the class the diff answers. The computed class never changes.
 */
export const CONTRACT_OR_DATA_PATH = [
  /^docs\/ARCHITECTURE\.md$/,
  /^docs\/TERMINOLOGY\.md$/,
  /^docs\/GUIDE\.md$/,
  /^docs\/analysis\//,
  /^state\//,
  /(^|\/)package\.json$/,
  /(^|\/)(schema|schemas|migrations?|contracts?)(\/|\.|$)/i,
  /\.d\.ts$/,
  /openapi/i,
]

/**
 * PURPOSE
 *   The class a planned diff earns: L2 for a contract/architecture/data path, L0 for one local file, L1 otherwise.
 * INPUTS
 *   scope - the planned paths; files - the same as a fallback; architectureImpact - an L2 signal by itself.
 * OUTPUTS
 *   "L0", "L1" or "L2".
 * KEYWORDS
 *   change class, scope, L0, L1, L2, gate
 */
export function computeChangeClass({ scope, files, architectureImpact } = {}) {
  if (architectureImpact === true) return 'L2'
  const list = (Array.isArray(files) ? files : (Array.isArray(scope) ? scope : []))
    .filter((entry) => typeof entry === 'string')
    .map((entry) => entry.trim().replace(/^\/+/, ''))
    .filter((entry) => entry !== '' && !entry.includes(' '))
  // A path-less scope says nothing about a local edit; the safe answer is L1, never L0.
  if (list.some((entry) => CONTRACT_OR_DATA_PATH.some((pattern) => pattern.test(entry)))) return 'L2'
  // A directory is not a one-file paint: only a single FILE is L0.
  if (list.length === 1 && !list[0].endsWith('/')) return 'L0'
  return 'L1'
}



/**
 * PREEMPTION WITHOUT LOSS (ARCH-LANE-1). An incident takes the lane from the work that is
 * running: every other active task in the chat is paused through the taskboard, which
 * interrupts its linked child (the harness has no session pause) and writes a checkpoint:
 * the step reached, the done and remaining steps and the result so far. Resume continues from
 * that row; the steps and result are never cleared. Returns the pause outcomes for the caller.
 */
export function preemptActiveWork(taskboard, cwd, { chatId, parentSessionId, incidentId }) {
  const rows = (typeof taskboard.list === 'function' ? taskboard.list(cwd, { chatId }) : []) ?? []
  const outcomes = []
  for (const row of rows) {
    if (row === null || typeof row !== 'object') continue
    if (row.id === incidentId) continue
    if (String(row.class ?? 'committed') === 'incident') continue
    if (String(row.status ?? '') !== 'active') continue
    const outcome = taskboard.pause(cwd, { id: row.id, parentSessionId, chatId, actor: 'orchestrator' })
    outcomes.push({ id: row.id, outcome })
  }
  return outcomes
}

