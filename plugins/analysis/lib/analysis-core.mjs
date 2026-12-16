import { createRequire } from 'node:module'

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

export const name = 'analysis'
export const inject = ['tools', 'systemPrompt', 'commands']

/** Turn a thrown store error into the canonical refusal value. */
export function refused(error) {
  if (error !== null && typeof error === 'object' && typeof error.code === 'string') {
    return { ok: false, code: error.code, message: error.message, ...(error.details ?? {}) }
  }
  throw error
}

/** The short policy an agent with the tools reads every turn. Static text: no record is read here. */
export const ANALYSIS_POLICY = `## Analysis before decomposition (deployment)

An **L0 local edit** is a local fix with no contract, architecture or data change - a typo, a copy change, a one-file correction inside an existing behaviour. Do it **inline**: no Analysis Record, no case per requirement, no delegation; the task record and the report are enough. When the change touches a contract, the architecture or the data, it is not L0: an L1/L2 change starts with ONE Analysis Record in \`docs/analysis/<initiative>.json\` before you create or delegate tasks. A question needs no change at all.

- \`analysis_upsert\` records the business outcome (separate from the requested solution), the process, BR/FR/NFR with a capability and acceptance, architecture and data ownership, contract impact, invariants, decisions, open questions and a trace row per requirement. Every edit of an existing record needs the \`expectedRev\` it read.
- A requirement is a **capability** (what the user or caller gets and what stays true after the code is reworked), not an action, file, command or tool. A new requirement or a changed text needs \`capability\`; a new requirement on an existing record also needs \`newRequirementWhy\` naming the existing requirement it is not covered by. If an existing requirement covers it, attach the task with \`reqIds\`; if it is side work, use \`chore: true\` with \`choreReason\`. A record without a capability still reads: \`capability_missing\` is a warning until that requirement is rewritten.
- \`analysis_check\` must pass before the record can be \`ready\`. It names missing acceptance, missing component/data ownership, missing contract impact and an unresolved trace; it also reports completion as proven vs explicitly deferred. A decision is a CHOICE: name the rejected alternative and why it lost in its alternatives field. A decision without one is still accepted; analysis_check reports a decision_without_alternative WARNING and the record stays ready - a warning never blocks the owner's choice.
- \`delegate_task\` for L1/L2 needs \`changeClass\`, \`analysisId\` and the \`requirementIds\` it implements. A missing/unready record is refused \`analysis_required\`; an affected record is refused \`analysis_stale\`. L0 and ops pass without a record. Read-only RESEARCH/CONTEXT/REVIEWER work and a legacy \`taskId\` attach (no changeClass/analysisId) are exempt.
- When a requirement, architecture or contract changes mid-work, \`analysis_upsert\` records a pending impact and reopens the record. Update it, pass \`resolveImpacts\`, and re-check before delegating again. Adding or removing a requirement also counts; a requirement with traced tasks cannot be removed — mark it rejected or deferred with a reason.
- \`task_close\` is refused while a task traced in the record points at a planned requirement, or at a proven requirement without task evidence. \`update_goal action:"complete"\` is refused while a record that names that \`goalId\` is not completed.
- Finish with every requirement proven with a task and its evidence, or explicitly deferred with a reason.`
