// Run the three delegate_task execute phases in the original order, across the two seams.
import { delegatePhaseA } from './orch-delegate-phase-a.mjs'
import { delegatePhaseB } from './orch-delegate-phase-b.mjs'
import { delegatePhaseC } from './orch-delegate-phase-c.mjs'

export async function executeDelegate(args, exec, fields) {
  const deps = { args, exec, ctx: fields.ctx, provider: fields.provider, childProvider: fields.childProvider, childModel: fields.childModel, maxBriefChars: fields.maxBriefChars }
  const a = await delegatePhaseA(deps)
  if (a === null || typeof a !== 'object' || a.__seam !== true) return a
  const b = await delegatePhaseB({ ...deps, analysisGate: a.analysisGate, analysisService: a.analysisService, attachId: a.attachId, chatId: a.chatId, childCwd: a.childCwd, childRoute: a.childRoute, knownAgent: a.knownAgent, legacyAttach: a.legacyAttach, parent: a.parent, preset: a.preset, premiseReview: a.premiseReview, refuseScopeCollision: a.refuseScopeCollision, role: a.role, taskCwd: a.taskCwd, taskboard: a.taskboard })
  if (b === null || typeof b !== 'object' || b.__seam !== true) return b
  return await delegatePhaseC({ ...deps, analysisGate: b.analysisGate, analysisService: b.analysisService, attachId: b.attachId, chatId: b.chatId, childCwd: b.childCwd, childRoute: b.childRoute, knownAgent: b.knownAgent, parent: b.parent, preset: b.preset, premiseReview: b.premiseReview, role: b.role, task: b.task, taskCwd: b.taskCwd, taskboard: b.taskboard })
}
