/**
 * PURPOSE
 *   Make the conversation's root agent an orchestrator without replacing the *   standard preset. It registers a root-only policy section on `agent/created`, *   a child-only specialist section, and a root-only `delegate_task` tool that *   creates a task in the taskboard, renders a self-contained brief, starts a
 *   flash child, and links the child id back to the task. The section always
 *   carries the common working policy (batching, speed, one report, a question is
 *   not work); the orchestrator-specific part is added only on POLICY_PRESET.
 *
 * INPUTS
 *   Config (all optional):
 *     provider        subagent provider. Default "spawn".
 *     childProvider   LLM route for the child. Default "deepseek-official".
 *     childModel      model for the child. Default "deepseek-flash".
 *     maxBriefChars   longest rendered brief. Default 20000.
 *     promptSections  false turns the two policy sections off. Default true.
 *
 * OUTPUTS
 *   Scoped prompt sections and one scoped tool per root agent; no global tool,
 *   no service, and no session event of its own (it observes turn/start only to
 *   refresh the policy block once per turn). The task and child link are the taskboard's
 *   durable records. The root tool is removed with the agent, and the sections
 *   are removed with it too. The root policy carries the workspace's existing
 *   roles, read from the ledger once per turn, and one sentence about the session's
 *   actual tool set, taken from the policy owner (`toolFamilies`) and frozen for the
 *   session. The root section always renders the common working policy; the
 *   orchestrator-specific part is rendered only for the preset it describes
 *   (`POLICY_PRESET`), so every other root gets the common part alone.
 *
 * KEYWORDS
 *   orchestrator, delegate_task, task brief, scope, non-scope, flash child,
 *   root policy, specialist policy
 *
 * BEHAVIOUR ON EDGE CASES
 *   - The tool is registered only on a root agent (delegationDepth 0 or absent).
 *     A child cannot recurse through it; the existing depth limit still applies.
 *   - A provider that does not support `agentOptions` gets no model override; the
 *     flash guard is the backstop.
 *   - A brief whose GENERIC tail (required output, standing rules) exceeds `maxBriefChars`
 *     leaves that tail out with a named note; a task CONTRACT (objective, scope, inputs,
 *     acceptance, oracle) that cannot fit is refused `brief_too_long`, never cut.
 *   - A failed child start marks the task blocked with the error as a risk and
 *     rethrows, so the orchestrator sees the failure instead of a silent no-op.
 *   - A taskboard REFUSAL stops the delegation before a child exists: a refused create
 *     (`board_full`) has no row to work on, a refused attach (`stale`, `other_chat`) is not a
 *     task this chat may claim, and the pre-flight note is the first write that proves the
 *     row is ours. Each returns `{ok:false, code, message}` and blocks the row with the code
 *     when the same guard allows it. A refused linkChild after the start interrupts that
 *     child, so a live child never works for a task that does not record it.
 *   - Root detection is the taskboard's lineage rule: depth > 0, a `parentSession` header or
 *     `origin: 'subagent'` all mean CHILD, so a depth-0 subagent never gets the root policy
 *     or `delegate_task`.
 *   - The task is created before the child, so a crash between the two leaves a
 *     task the human can see and retry rather than an invisible child.
 *   - A role name that normalizes to an existing one, or contains it (`BACKEND-SAM`
 *     beside `BACKEND`), is refused BEFORE a task is created, with the existing names
 *     listed. forceRole: true is the escape hatch for a genuinely new domain.
 *   - A specialist session belongs to the chat that created it: the subagent runtime
 *     only delivers to a direct child, so a later chat's message cannot reach it. The
 *     role is resolved from THIS chat's roster row only (findAgent/registerAgent are
 *     chat-scoped), so a foreign sleeping child is never a reuse candidate and never
 *     messaged: the new chat starts its own child, its own row records the chat, the
 *     earlier row keeps its session and history, and the policy catalog lists it as
 *     history. When a session inside the SAME chat is busy or was built on another
 *     composition, the role is re-created with the reason in the result.
 *   - A re-created specialist's brief carries the role's most recent results from the
 *     taskboard, and says the code must be re-read: a summary is a claim about the
 *     past, not a reading of the present.
 *   - delegate_task(taskId) attaches to that task (it must be open, not paused, and
 *     already this role or none) instead of creating a second row for the same work.
 *   - The root policy appends a short board-debt block: tasks parked in review with the
 *     age of the oldest, and `ready` tasks that have a role but no child - a delegation
 *     that never started. `active` with no child is NOT debt: that is inline work.
 *   - The role catalog and the board debt are frozen from the first step of a turn to
 *     the last: a board write mid-turn does not rewrite the system prompt, because on a
 *     caching provider that re-bills the whole conversation from the first changed byte.
 *     The next turn re-reads the ledger, so a role created a minute ago still appears.
 *   - A delegation writes a "Delegating to <role>" note before the child starts, and the
 *     failure path re-reads the task's revision, sets it blocked, and appends a note even
 *     when that update refuses. A task can no longer sit in `ready` saying only "Created".
 * ACCEPTS: R-SPLIT
 * PROOF: node scripts/orchestrator-policy-proof.mjs
 */

import { createApplyConfig } from './lib/orch-apply-config.mjs'
import { createApplyPolicy } from './lib/orch-apply-policy.mjs'
import { createReviewTool } from './lib/orch-apply-review.mjs'
import { installApplyHandlers } from './lib/orch-apply-handlers.mjs'
import { createDelegateTask } from './lib/orch-delegate-schema.mjs'
import { enforcePlanLimits, limitReached } from './lib/orch-limit.mjs'

export { activationSpec } from './harness-seam.mjs'
export { WAIT_TOOL_NAME } from './lib/orch-apply-handlers.mjs'
export { affectedTaskIds, enforcePlanLimits, LIMIT_OPTIONS, limitReached } from './lib/orch-limit.mjs'
export { ARCHITECT_ROOT_POLICY, BOARD_WIP_LIMIT, CHILD_ORCHESTRATOR_POLICY, CHILD_POLICY, POLICY_PRESET, ROOT_COMMON_POLICY, ROOT_POLICY, computeChangeClass, inject, name, preemptActiveWork, presetOf, workingDir } from './lib/orch-policy.mjs'
export { CHILD_ORCHESTRATOR_PRESET, PRESET_IDS, ROLE_PRESETS, freezePerTurn, isAssignedChildOrchestrator, normalizeRole, presetForRole, renderBoardDebt, renderCarryForward, renderRoleCatalog, roleMatches, rootChatIdOf } from './lib/orch-roles.mjs'
export { briefLimitRefusal, claimsOverlap, contractBlock, invariantScopeRefusal, oracleRefusal, oracleSection, premiseReviewOf, promiseReviewOf, renderBrief, reviewTargetBlock, scopeClaim, scopeConflict } from './lib/orch-brief.mjs'
export { architectConsultation, canReuseAgent, childRouteFor, delegationRoute, isOpenAiRoute, isRootAgent, measuredRouteOf, probeModelRoute, reuseNoteFor, routeOfSelection } from './lib/orch-route.mjs'

export function apply(ctx, config = {}) {
  if (typeof ctx.provide === 'function') ctx.provide('orchestratorLimit', { limitReached })
  const { provider, childProvider, childModel, maxBriefChars, promptSections } = createApplyConfig(ctx, config)
  const { toolSetClaim, policySessions, policyFor, blockOf } = createApplyPolicy({ ctx })
  const definition = createDelegateTask({ ctx, provider, childProvider, childModel, maxBriefChars })
  const { reviewTool } = createReviewTool({ ctx, definition, blockOf })
  installApplyHandlers({ ctx, definition, reviewTool, provider, policyFor, promptSections })
}
