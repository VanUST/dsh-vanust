import { POLICY_PRESET, presetOf } from './orch-policy.mjs'
import { reviewTargetBlock } from './orch-brief.mjs'

export function createApplyPolicy({ ctx }) {
  const toolSetClaim = (agent) => {
    let facts
    try {
      facts = ctx.get?.('toolFamilies')?.factsFor?.(agent)
    } catch {
      return ''
    }
    if (facts === null || facts === undefined) return ''
    // The facts are about the preset the policy was APPLIED with. A switch that has not been
    // recomputed yet would make this a claim about another role.
    if (facts.preset !== POLICY_PRESET) return ''
    const removed = (Array.isArray(facts.removed) ? facts.removed : []).filter((pattern) => typeof pattern === 'string' && pattern.trim() !== '')
    if (removed.length === 0) return ''
    return [
      '## Your tool set (deployment)',
      '',
      `The deployment's family policy removed ${removed.map((pattern) => `\`${pattern}\``).join(', ')} from this session's tool set before its first request, so it is not in the request header. This line is fixed for the session: if a task needs one of those families, delegate it to the role that owns it.`,
    ].join('\n')
  }

  /**
   * Freeze the policy facts per agent for the life of the session.
   *
   * The catalog and the board debt are re-read every turn on purpose; the tool-set claim is
   * not, because the tools a session was given do not change and a prompt whose prefix
   * changes is re-billed from the first changed byte. The memo also covers the preset gate:
   * a session switched to another preset after its first prompt keeps the text it started
   * with, which is the invariant the prompt owns (`INV-PROMPT-FROZEN`).
   */
  const policySessions = new WeakMap()
  const policyFor = (agent) => {
    const memo = policySessions.get(agent)
    if (memo !== undefined) return memo
    const preset = presetOf(agent, ctx)
    const described = preset === POLICY_PRESET
    const record = { preset, described, claim: described ? toolSetClaim(agent) : '' }
    policySessions.set(agent, record)
    return record
  }


  // The per-task block is module-level so a test can read exactly what the brief carries.
  const blockOf = reviewTargetBlock

  return { toolSetClaim, policySessions, policyFor, blockOf }
}
