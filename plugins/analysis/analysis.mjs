/**
 * PURPOSE
 *   Analysis before decomposition: one repo-tracked Analysis Record per initiative, role-scoped *   tools over it, and a short policy the roles that get them read. The record keeps the business outcome *   separate from the requested solution and traces every requirement through its process, *   component, task and evidence. The taskboard stays a lifecycle ledger; the design map is a
 *   drawing the record may name in prose, and nothing in the record reads it.
 *
 * INPUTS
 *   Config (all optional):
 *     dir            record directory relative to the session workspace. Default 'docs/analysis'.
 *     promptSection  false turns the short policy section off. Default true.
 *
 * OUTPUTS
 *   A `analysis` service (ctx.provide) used by the orchestrator's delegation gate, and the
 *   tools the agent's preset allow row admits: analysis_read, analysis_upsert, analysis_check,
 *   analysis_impact and their siblings. An agent whose role admits them also gets a short
 *   `deployment:analysis-policy` section. ROOT AND DELEGATED CHILD ARE THE SAME RULE (D-4):
 *   the architect preset owns the analysis write, so a delegated architect child writes the
 *   record; a child of a role whose allow row has no analysis_* tool is offered none.
 *
 * KEYWORDS
 *   analysis, analysis record, analysis_required, analysis_stale, L0/ops/L1/L2, traceability,
 *   requirement, process, component, task, evidence
 *
 * BEHAVIOUR ON EDGE CASES
 *   - The plugin provides its service even when mounted without the orchestrator; the
 *     orchestrator reads it through ctx.get('analysis') and stays inert when it is absent,
 *     so a composition without this row keeps the legacy delegation behaviour.
 *   - Registration is scoped per agent on `agent/created` by the agent's preset; depth is not
 *     a factor, so a delegated child of a role that owns the record is offered its tools at
 *     creation, not only from the second request.
 *   - A refusal from the store is returned as a canonical JSON value, never turned into a
 *     thrown error the model has to parse out of prose.
 *   - The prompt section is a function of static text only; it does not read the record, so
 *     it cannot churn the provider's cached prefix mid-turn.
 * ACCEPTS: R-INTAKE R-PLANEXEC
 * PROOF: node scripts/analysis-before-decomposition-proof.mjs
 */

import { createApplyCommand } from './lib/analysis-apply-command.mjs'
import { createApplyGuards } from './lib/analysis-apply-guards.mjs'
import { createApplyHelpers } from './lib/analysis-apply-helpers.mjs'
import { createApplyTools } from './lib/analysis-apply-tools.mjs'
import { createApplyWiring } from './lib/analysis-apply-wiring.mjs'

export { ANALYSIS_POLICY, inject, name, refused, surfaceAllows, workingDir } from './lib/analysis-core.mjs'
export { analysisSchema } from './lib/analysis-schema.mjs'
export { createService } from './store.mjs'

/**
 * Register the store, the policy section and the role-scoped tools.
 *
 * @param ctx - Cordis context.
 * @param config - Raw plugin config.
 */
export function apply(ctx, config = {}) {
  const wiring = createApplyWiring({ ctx, config })
  const { service, coreOf, out } = wiring
  const helpers = createApplyHelpers({ service })
  const { withRevision, metaOf, readSelected } = helpers
  const tools = createApplyTools({ ctx, service, out, coreOf, withRevision, metaOf, readSelected })
  const { readTool, metaTool, debtTool, schemaTool, upsertTool, deltaTool, intakeTool, clarityTool, checkTool, impactTool, changeTool } = tools
  const guards = createApplyGuards({ ctx, config, service, readTool, metaTool, debtTool, schemaTool, upsertTool, deltaTool, intakeTool, clarityTool, checkTool, impactTool, changeTool })
  const { tools: toolList, syncRoleSurface } = guards
  createApplyCommand({ ctx, service, coreOf, syncRoleSurface, tools: toolList })
}
