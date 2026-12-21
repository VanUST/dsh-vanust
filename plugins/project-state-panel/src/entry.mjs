/* The module entry: the exports the DSH loader receives from the bundled client. */
import { COUNTERS_PATH, DOCS_PATH, PANEL_ID, PLAN_MD_PATH, PLAN_PATH, STATE_CHANGED_EVENT, TASK_STATUS_CHOICES } from './core.mjs'
import { EDIT_FIELDS, EDIT_STATUS_CHOICES, activeSubagents, buildEditPatch, changeTaskStatus, chatRootOf, initialDraft, isChoreTask, parseTaskboardReply, requirementIdsOf, runLabel, runOfSessions, runTaskboard, runTitle, sortTasks, statusRank, taskCounts, taskRow, taskStatusRequest } from './store/tasks.mjs'
import { analysisRequirementRows, analysisStatusOf, deferralOverdue, loadEntity, loadWorkspace, requirementCriteriaOf, requirementEvidenceOf, requirementOwnerNeed, requirementProofState, requirementStatusOf, requirementStatusWord, requirementTierWord, shortValue } from './store/requirement-rows.mjs'
import { badgeCountsOfCounters, badgeCountsOfIndex, durationLabel, parseEntityText, relativeLabel, taskSessions, validateCounters, validatePlan } from './store/projection.mjs'
import { editAnalysisRequirement, editStateEntity, intakeConfirmRequest, intakeDraftRequest, parseAnalysisReply, parseStateReply, removeRequirement, requirementEditChanges, requirementsAfterEdit, runAnalysisCommand, runStateCommand, startRequirementWork, taskStartRequest } from './store/commands.mjs'
import { REQUIREMENT_STATUS_FILTERS, REQUIREMENT_TIER_FILTERS, RequirementCard, RequirementDelete, RequirementEvidence, RequirementRow, RequirementsMode, coverageReasonOf, filterRequirementRows, requirementCoverageOf } from './requirements.mjs'
import { TaskCard, TaskListTable, progressLabelOf, taskTerminal } from './board.mjs'
import { PlanItemCrud, PlanMdLink, PlanMode, buildLineOf, driftCountOf, driftWordOf, planProofLabel, planRequirementRow } from './plan.mjs'
import { PlanChronology, PlanGraph, buildPlanGraph, graphTone } from './plan-graph.mjs'; import { clampTitle, orderedPlanItems, planWindow } from './plan-window.mjs'
import { DocsDocument, DocsMode, docsSize } from './docs-view.mjs'; import { DocumentRegister } from './docs-register.mjs'; import { DocumentIntake } from './intake.mjs'
import { ArchitectSwitch, PanelTrigger, ProjectStatePage, applyTaskStatus } from './page.mjs'
import { OwnerStatusMode, ownerAnswers, reviewCoverage } from './owner-status.mjs'
import { selectRows } from './list-rule.mjs'
import { HistoryReview } from './entity-history.mjs'
export const inject = ['slots', 'remote', 'remote.workspaceFiles', 'remote.commands', 'uiWorkspace', 'layout']
  // The pure count/sort helpers, so the test can exercise what the UI calls instead of a copy.
export const __test = {
    statusRank, sortTasks, taskCounts, activeSubagents, taskRow, chatRootOf, taskSessions, progressLabelOf, taskTerminal, parseEntityText, TaskListTable, TaskCard,
    loadWorkspace, loadEntity, relativeLabel, durationLabel,
    // THE ROW'S CURRENT RUN (OV-4): the state, the duration label and the tooltip behind it.
    runOfSessions, runLabel, runTitle,
    requirementIdsOf, TASK_STATUS_CHOICES, taskStatusRequest, parseTaskboardReply, changeTaskStatus, runTaskboard,
    isChoreTask,
    // THE REQUIREMENT MODEL AND ITS ONE WRITE. A test proves the row the analysis record
    // produces, the owner's edit each control builds, and that the write is one /analysis
    // upsert with the record's revision - not a /state edit of the mirror.
    analysisRequirementRows, filterRequirementRows, requirementOwnerNeed, analysisStatusOf,
    RequirementsMode, RequirementRow, RequirementCard, RequirementDelete, removeRequirement, PlanMode, PlanItemCrud, PlanGraph, PlanChronology, buildPlanGraph, graphTone, buildLineOf, planWindow, orderedPlanItems, clampTitle,
    // THE PLAN IS READ, NOT DERIVED: the validator, the line the projection alone draws and
    // the human-plan reference. There is no group rule in this file to test.
    validatePlan, planRequirementRow, planProofLabel, PlanMdLink, PLAN_PATH, PLAN_MD_PATH,
    // THE BADGE'S PROJECTION: the validator, the two number maps and the file it polls.
    validateCounters, badgeCountsOfCounters, badgeCountsOfIndex, COUNTERS_PATH, PanelTrigger,
    REQUIREMENT_STATUS_FILTERS, REQUIREMENT_TIER_FILTERS,
    requirementEditChanges, requirementsAfterEdit, editAnalysisRequirement, runAnalysisCommand, parseAnalysisReply,
    intakeDraftRequest, intakeConfirmRequest, taskStartRequest, startRequirementWork,
    DocsMode, DocsDocument, DocumentRegister, docsSize, DOCS_PATH, DocumentIntake,
    requirementCriteriaOf, requirementEvidenceOf, requirementCoverageOf, coverageReasonOf, RequirementEvidence,
    requirementStatusOf, requirementStatusWord, requirementTierWord, requirementProofState,
    driftWordOf, driftCountOf, deferralOverdue, shortValue,
    // The hand-edit surface of TASK and TEST: what the Edit tab builds and what it sends.
    EDIT_FIELDS, EDIT_STATUS_CHOICES, initialDraft, buildEditPatch, parseStateReply, editStateEntity, runStateCommand,
    applyTaskStatus, STATE_CHANGED_EVENT, OwnerStatusMode, ownerAnswers, reviewCoverage, selectRows, HistoryReview,
}
export function apply(ctx) {
    ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
      inject: () => ({ remote: ctx.remote, layout: ctx.layout, uiWorkspace: ctx.uiWorkspace }),
    }, ProjectStatePage))
    ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
      name: 'conversation.session.header.actions',
      id: 'project-state',
      order: 15,
      inject: (sessionId) => ({ layout: ctx.layout, sessionId, remote: ctx.remote, uiWorkspace: ctx.uiWorkspace }),
    }, PanelTrigger))
    ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
      name: 'conversation.session.header.actions',
      id: 'architect-switch',
      order: 16,
      inject: (sessionId) => ({ sessionId, remote: ctx.remote, uiWorkspace: ctx.uiWorkspace }),
    }, ArchitectSwitch))
}

