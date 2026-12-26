/**
 * PURPOSE
 *   The harness seam: build the activation request that starts a subagent across supported harness versions.
 * INPUTS
 *   Activation request fields (parent, depth, output schema and related options) and the installed harness shape.
 * OUTPUTS
 *   ACTIVATION_FORMS and activationSpec returning the request shape the seam uses.
 * KEYWORDS
 *   harness seam, subagent, activation spec, delegate, version shape
 *
 * ACCEPTS: R-SPLIT
 * PROOF: node scripts/dsh-migration-proof.mjs
 */

/** The activation shapes this seam can build. `both` is what the product sends today. */
export const ACTIVATION_FORMS = Object.freeze(['both', 'request', 'flat'])

/**
 * Build the `ctx.subagents.startActivation` spec.
 *
 * Two call shapes are accepted, and both are built into exactly one spec:
 *   - the kit's own: `{ role, preset, prompt, parent, route?, delivery?, cwd?, agentOptions?, signal?, form? }`
 *     where `prompt` is the text the child reads, `parent` the agent object the runtime knows, and
 *     `route` the subagent provider name (`spawn` by default);
 *   - a ready request (`{ provider, label, signal, delivery, request }`), which the migration
 *     proof uses to exercise the two readers without a delegation.
 *
 * @param {object} input
 * @returns the spec for `ctx.subagents.startActivation`.
 * @throws when the form is unknown, or when a field the runtime cannot default is missing.
 */
export function activationSpec(input) {
  const form = input?.form ?? 'both'
  if (!ACTIVATION_FORMS.includes(form)) {
    throw new Error('harness-seam: unknown activation form ' + JSON.stringify(form) + '; known forms: ' + ACTIVATION_FORMS.join(', '))
  }
  let route
  let label
  let signal
  let delivery
  let request
  if (input?.request !== undefined) {
    route = input.provider
    label = input.label
    signal = input.signal
    delivery = input.delivery ?? 'parent'
    request = input.request
  } else {
    const role = typeof input?.role === 'string' ? input.role.trim() : ''
    if (role === '') throw new Error('harness-seam: a delegation needs a role')
    if (input?.parent === null || typeof input?.parent !== 'object' || typeof input.parent.id !== 'string') {
      throw new Error('harness-seam: a delegation needs the parent agent object the runtime knows')
    }
    if (typeof input?.prompt !== 'string' || input.prompt === '') throw new Error('harness-seam: a delegation needs the child prompt')
    route = input.route ?? 'spawn'
    label = role.slice(0, 160)
    signal = input.signal
    delivery = input.delivery ?? 'parent'
    request = {
      prompt: [{ type: 'text', text: input.prompt }],
      parent: input.parent,
      agentPreset: input.preset,
      // H12: root architect (0) → child orchestrator (1) → specialists (2). The installed
      // subagent request carries maxDepth directly; the caller passes the ceiling for this
      // delegation. Old callers that omit it keep the harness default.
      ...(input.maxDepth === undefined ? {} : { maxDepth: input.maxDepth }),
      ...(input.cwd === undefined ? {} : { cwd: input.cwd }),
      ...(input.agentOptions === undefined ? {} : { agentOptions: input.agentOptions }),
    }
  }
  const spec = { provider: route, label }
  if (form === 'flat' || form === 'both') Object.assign(spec, request)
  if (form === 'request' || form === 'both') spec.request = request
  spec.signal = signal
  spec.delivery = delivery
  return spec
}
