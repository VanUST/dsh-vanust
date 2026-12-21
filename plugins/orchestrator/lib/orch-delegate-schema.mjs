import { CHANGE_CLASSES, name } from './orch-policy.mjs'
import { PRESET_IDS } from './orch-roles.mjs'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { executeDelegate } from './orch-delegate-exec.mjs'

export function createDelegateTask(fields) {
  const definition = defineTool({
    name: 'delegate_task',
    description: `Create one task (or attach taskId), render a self-contained brief, start a child on the role preset and link its session. Roles: UX/UI, BACKEND, DEVOPS, RESEARCH, CONTEXT, REVIEWER, TESTER, DOCS; another role needs an explicit preset. DEVOPS owns the running deployment and runs one live deployment task per chat: a second is refused with devops_lane_busy. While this chat's board holds more than \${BOARD_WIP_LIMIT} unclosed tasks a NEW task is refused with board_limit and only TESTER may be delegated; the refusal names the unclosed total, how many rows wait for acceptance and the verification debt behind the limit. Attaching to an already open task with taskId stays allowed. Every task needs a basis: reqIds/reqId (an existing requirement), chore:true with choreReason (side work), or a new requirement added with capability and newRequirementWhy; a task without one is refused req_required with those three exits. The analysis plugin also refuses a new L1/L2 task with \`debt_limit\` while more than its threshold of requirements is still planned and the latest traced closure proved none; TESTER, the read-only presets and an attach always pass. A near-duplicate new role is refused unless forceRole. Pass provider/model to choose any route for any preset; omit them to use the preset's own role route (or the configured default when it has none).`,
    parameters: {
      title: { type: 'string', required: true, description: 'Short task title.' },
      role: { type: 'string', required: true, description: 'Specialist role, e.g. UX/UI, BACKEND, DEVOPS, RESEARCH, CONTEXT, REVIEWER, TESTER, DOCS. The roles this workspace already has are listed in your policy section - reuse one of those exact names; all fitting tasks belong to it.' },
      preset: { type: 'string', enum: PRESET_IDS, description: 'Tool composition for the child. Omit to derive it from the role; pass it explicitly when the role is a specialty outside the ten (e.g. a migration under preset backend). PRESENTER is a role name too: use it for a deck, a board or an animated explanation instead of DUMMY. AUDIT is not accepted as a name at all - use REVIEWER to judge a change or TESTER to measure and attack.' },
      roleDescription: { type: 'string', description: 'Optional one-line responsibility zone for a newly created specialist.' },
      objective: { type: 'string', required: true, description: 'The outcome in one paragraph, not the activity.' },
      scope: { type: 'array', items: { type: 'string' }, description: 'What the child may touch. Entries are claimed as paths (a file with its extension, a directory with its trailing slash; prose after the path is ignored), and delegate_task refuses a scope that collides with an active task\'s file.' },
      nonScope: { type: 'array', items: { type: 'string' }, description: 'What the child must not touch, with the reason.' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'How you will judge the result.' },
      oracle: { type: 'string', description: 'The executable oracle: the command or check that measures the result, quoted in the brief before any code is written. Required when no acceptance criterion is given (oracle_required).' },
      verification: { type: 'string', enum: ['proof', 'case', 'independent'], description: 'P2 verification level for the task the child owns. proof: the child runs the product and quotes it (L0). case: proof plus one case when the behaviour is worth pinning (L1). independent: another preset writes and runs the acceptance case against a wrong-product red, and every criterion must be covered (L2, or a risk trigger: contract, data, architecture, security, money, migration, concurrency). Default proof: the standard is proportional, not a full cycle for every task.' },
      criteria: { type: 'array', items: { type: 'object', properties: { id: { type: 'string', description: 'Stable id, for example AC-1.' }, text: { type: 'string', description: 'One checkable sentence.' } }, additionalProperties: false, description: 'Acceptance criteria with stable ids. A bare string gets AC-n. Required for level independent: without criteria there is nothing for a case to cover.' } },
      constraints: { type: 'array', items: { type: 'string' }, description: 'Standing rules the work must obey (no new dependency, no schema change, keep the public CLI). Rendered into the child brief with the rest of the contract.' },
      inputs: { type: 'array', items: { type: 'string' }, description: 'Files, decisions and links the child needs.' },
      timebox: { type: 'string', description: 'Optional timebox or stopping condition.' },
      parentTaskId: { type: 'string', description: 'Optional parent task id.' },
      taskId: { type: 'string', description: 'Attach this delegation to an existing task instead of creating a second one. The task must not be done, cancelled or paused, and its role must match. An attach inherits the row changeClass and reqIds when the call omits them and resolves the Analysis Record holding those requirements.' },
      reqIds: { type: 'array', items: { type: 'string' }, description: 'The existing requirements this task implements (REQ-001). Required when delegate_task CREATES the task, unless chore is true with a choreReason (side work) or the requirement is added first with capability and newRequirementWhy; an attach with taskId carries its own basis.' },
      reqId: { type: 'string', description: 'One requirement id for a single-requirement task; merged with reqIds.' },
      chore: { type: 'boolean', description: 'true when the work is justified side work rather than a requirement; needs a non-empty choreReason. A standalone review that implements no requirement is a chore with the reason stated. The third basis is a new requirement added with capability and newRequirementWhy.' },
      choreReason: { type: 'string', description: 'Why this chore is needed; required with chore:true.' },
      legacyAttach: { type: 'boolean', description: 'Explicitly continue a task that predates the analysis contour without an Analysis Record. Only valid with taskId and with no changeClass/analysisId/requirementIds/architectureImpact. Refused legacy_attach_refused when the task row carries changeClass other than L0/ops or non-empty reqIds; only a row with neither keeps the legacy.' },
      debtWaiver: { type: 'object', properties: { reason: { type: 'string', description: 'Why the work starts while the evidence debt is over the threshold.' }, by: { type: 'string', enum: ['human'], description: 'Only the owner can waive the debt gate; an agent cannot.' } }, additionalProperties: false, description: 'The owner\'s explicit waiver of debt_limit: a non-empty reason and by:"human" are both required. It removes the refusal for this ONE delegation and appends a waiver event to the state journal; it does not change the debt itself.' },
      forceRole: { type: 'boolean', description: 'Allow a role name that resembles an existing one. Use only for a genuinely different specialty; naming the work with the existing role is almost always right.' },
      cwd: { type: 'string', description: 'Optional working directory; inherits the parent cwd.' },
      priority: { type: 'string', enum: ['low', 'normal', 'high'], description: 'Task priority.' },
      class: { type: 'string', enum: ['incident', 'committed', 'improvement', 'invariant'], description: 'Incident bypasses board_limit and holds the reserved lane (two incidents, one blocker); only the owner or an agent carrying the owner\'s verbatim quote may set it. Omit for committed work.' },
      causeId: { type: 'string', description: 'The confirmed environment cause shared with the case library affected measurements. A task with an existing causeId returns that task instead of starting a second investigation.' },
      severity: { type: 'string', enum: ['blocker', 'major', 'minor'], description: 'Only with class incident; one blocker in the lane.' },
      classBy: { type: 'object', additionalProperties: false, properties: { by: { type: 'string', enum: ['owner', 'agent'] }, quote: { type: 'string' } }, description: 'Who set the class: {by:"owner"} or {by:"agent", quote:<owner verbatim words>}.' },
      classPreview: { type: 'boolean', description: 'Return ONLY the computed change class, the paths that drove it and what the call would need; creates no task and starts no child. The class is the delegation gate\'s own computeChangeClass, so a caller can write the rest of the call knowing it.' },
      changeClass: { type: 'string', enum: CHANGE_CLASSES, description: `Proportional analysis gate. ${CHANGE_CLASSES.join(', ')}: L0 = a question or a local fix with no contract/architecture change and no Analysis Record; ops = a manifest version bump (repack, restore) that changes no contract and needs no Analysis Record; L1 = a contained feature inside the existing components; L2 = a cross-component, contract or data change. L1/L2 need analysisId + requirementIds and a ready record; L0/ops pass without one. On an attach the task row changeClass wins; an explicit lighter class is refused with attach_class_refused. When the analysis service is not mounted this is ignored (legacy behaviour).` },
      analysisId: { type: 'string', description: 'The Analysis Record initiative id in docs/analysis/<initiative>.json. Required for L1/L2; the gate refuses analysis_required when it is missing or not ready, and analysis_stale when an affected requirement or the design map moved. On an attach it may be omitted: the record holding the inherited reqIds is resolved, and an ambiguous or missing holder is refused with its reason.' },
      requirementIds: { type: 'array', items: { type: 'string' }, description: 'The requirement ids this delegation implements, from the Analysis Record. The task is traced onto each one before the child starts. On an attach, omit it to inherit the task row reqIds.' },
      architectureImpact: { type: 'boolean', description: 'True when this delegation changes architecture, data or a contract. A declared true still requires the architect decision; the gate also derives escalation from a scope touching a contract, data or architecture path (G1).' },
      provider: { type: 'string', description: 'Optional child route provider, paired with model. Any provider may be named for any preset; omit it to use the preset\'s own role route (or the configured default when the preset has no role rule).' },
      model: { type: 'string', description: 'Optional child route model, paired with provider. Any model may be named for any preset, including highspeed variants; omit it to use the preset\'s own role route.' },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      return executeDelegate(args, exec, fields)
    },
  })
  return definition
}
