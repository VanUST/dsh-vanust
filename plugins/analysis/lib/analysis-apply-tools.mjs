import { defineTool } from '@deepseek-ai/dsh-tools'
import { humanFieldProblem, name, presetOf, refused, workingDir } from './analysis-core.mjs'
import { authorPlanVerdictFor } from './analysis-completion-rules.mjs'
import { analysisSchema } from './analysis-schema.mjs'
import { mirror, precheck, precheckEvidence } from '../mirror.mjs'

export function createApplyTools(fields) {
  const { coreOf, ctx, metaOf, out, readSelected, service, withRevision } = fields
  const readTool = defineTool({
    name: 'analysis_read',
    description: 'Read one Analysis Record from docs/analysis/<initiative>.json, or list the records when initiative is omitted. Returns the revision, status, semantic fingerprint and whether it still matches (with the recognised legacy version when the stored hash is an earlier algorithm), ambiguousOwnership when legacy data ownership needs resolution, the completeness check and the proven/deferred completion summary. Call it before reusing an analysis in a new chat: the file, not the conversation, is the state.',
    parameters: {
      initiative: { type: 'string', description: 'Initiative id (kebab-case, e.g. "analysis-before-decomposition"). Omit to list every record with its status and staleness.' },
      selector: { type: 'string', enum: ['meta', 'requirements', 'trace', 'human', 'replay'], description: 'Read a compact view of one record instead of the whole file: meta (rev, status, debt, provable N/M, requirement ids with statuses, check counts), requirements (one row per requirement), trace (one row per requirement with its tasks and evidence counts), human (the human layer) or replay (current requirements plus removed requirement tombstones, each marked deleted). Needs initiative. Small enough to read a 30 KB record without loading it.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        if (args.initiative === undefined || args.initiative === '') return service.list(cwd)
        if (typeof args.selector === 'string' && args.selector !== '') return readSelected(cwd, args.initiative, args.selector)
        return service.read(cwd, { initiative: args.initiative })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const metaTool = defineTool({
    name: 'analysis_meta',
    description: 'One small answer about one Analysis Record: revision, status, the evidence debt the record carries (the same store count the delegation gate names), provable N of M (requirements whose basis the record itself verifies; a message or document basis is resolved against the session at the proof and is counted separately), every requirement id with its status, and the check error/warning counts. Read-only: nothing is written and the record is not created.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; the record file in docs/analysis/.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return metaOf(workingDir(exec.agent), args.initiative)
      } catch (error) {
        return refused(error)
      }
    },
  })

  const debtTool = defineTool({
    name: 'analysis_debt',
    description: 'The evidence debt the delegation gate reads, from the same store count: how many requirements still owe proof, the threshold that refuses a delegation, the oldest items first (the refusal names the three oldest), and the next expiry. Read-only. Omit initiative for the whole workspace.',
    parameters: {
      initiative: { type: 'string', description: 'Limit the answer to one record; omit for the workspace.' },
      limit: { type: 'integer', description: 'How many oldest items to name (default 10).' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const debt = service.debt(cwd)
        if (debt?.ok !== true) return debt
        const items = Array.isArray(debt.items) ? debt.items : []
        const filtered = typeof args.initiative === 'string' && args.initiative !== '' ? items.filter((item) => item.initiative === args.initiative) : items
        const limit = Number.isInteger(args.limit) && args.limit > 0 ? args.limit : 10
        return {
          ok: true,
          count: filtered.length,
          threshold: debt.threshold,
          items: filtered.slice(0, limit).map((item) => ({
            initiative: item.initiative,
            requirementId: item.requirementId,
            status: item.status,
            tier: item.tier,
            createdAt: item.createdAt,
            ...(item.expiresAt === undefined ? {} : { expiresAt: item.expiresAt }),
          })),
          nextExpiry: debt.nextExpiry ?? null,
        }
      } catch (error) {
        return refused(error)
      }
    },
  })

  const schemaTool = defineTool({
    name: 'analysis_schema',
    description: 'Read the Analysis Record schema with no record and no write: the shape the write validator accepts (record, requirement, trace row, trace task, decision, source kinds and keys), the enums and the content limits, the fields only the owner may write and the refusal an agent gets for each, and one worked example. The shape is derived from the same validator the writes use, so it cannot drift from it; the read is pure (no file is read or written).',
    parameters: {},
    output: out(),
    execute() {
      try {
        return analysisSchema()
      } catch (error) {
        return refused(error)
      }
    },
  })

  const upsertTool = defineTool({
    name: 'analysis_upsert',
    description: 'Create or edit one Analysis Record with compare-and-set. The patch may carry title, requestedSolution, businessOutcome, process, requirements [{id,kind,text,acceptance,status,capability,newRequirementWhy,reason}], architecture, data, decisions, contracts, trace and links. A new or rewritten requirement needs capability; a new one on an existing record also needs newRequirementWhy. An agent patch may name only requirements[].status, trace, the human layer and proofRuns; the architect role may additionally write the plan fields title, requestedSolution, businessOutcome, process, architecture, sizing and decisions. Any other field is refused owner_only_field. Prove a requirement only with proofRuns [{requirementId, taskId, caseId, runId}] - an independent measured run over a basis the record can act on (independent_evidence_required). An unknown key is invalid_record; a hand-edited record needs acceptHandEdit. Requirements mirror into REQ.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; also the file name in docs/analysis/.' },
      expectedRev: { type: 'integer', description: 'The revision you read. Required for an existing record; omit or 0 for a new one.' },
      patch: { type: 'object', additionalProperties: true, description: 'Fields to create or replace. businessOutcome/process/architecture/sizing/designRef merge one level; requirements merge by id and trace by requirementId (omitted fields stay; an unnamed row stays; a new row appends). Other arrays replace; retire a requirement by status, not by dropping it.' },
      proofRuns: { type: 'array', description: 'The direct door to proven: {requirementId, taskId, caseId, runId} per requirement, with the task traced to it. The run must be the case library\'s independent measurement of this task. Without one the write is refused independent_evidence_required.', items: { type: 'object', additionalProperties: false, properties: { requirementId: { type: 'string', required: true }, taskId: { type: 'string', required: true }, caseId: { type: 'string', required: true }, runId: { type: 'string', required: true } } } },
      resolveImpacts: { type: 'json', description: "Optional: 'all' or an array of pending impact ids to resolve after updating the record." },
      acceptHandEdit: { type: 'boolean', description: 'Acknowledge a hand edit of the record file.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer required on a new record or a change of a record that has it: {what, why, status, fromYou}; at most 500 characters; linted against the generated language rules.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
      waiver: { type: 'object', additionalProperties: false, description: 'Explicit waiver of evidence_required: {reason, by: "human"}; written to the state journal.', properties: { reason: { type: 'string' }, by: { type: 'string' } } },
      allowDuplicate: { type: 'boolean', description: 'Accept a new requirement that looks like an existing REQ; duplicateReview carries the reason.' },
      duplicateReview: { type: 'string', description: 'The reason the duplicate candidates were reviewed and the new requirement is still distinct (required with allowDuplicate:true).' },
      by: { type: 'string', enum: ['agent', 'human'], description: 'Kept for compatibility; this tool writes with agent origin. The owner writes through the panel, which is the only human origin (CT-WRITE).' },
    },
    output: out(),
    async execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const core = coreOf()
        // THE PATCH ROW IS PARTIAL (CT-WRITE): an agent's allowed edit names requirements[].status
        // and nothing else, while the precheck below reads the requirement the record will carry.
        // Merge the patch row over the stored one before the precheck, so the execution-state
        // write is judged against the acceptance, text and basis that stay in place.
        const storedRequirements = new Map()
        if (typeof args.initiative === 'string' && args.initiative !== '') {
          try {
            const stored = service.read(cwd, { initiative: args.initiative })
            for (const row of stored?.ok === true ? stored.record?.requirements ?? [] : []) storedRequirements.set(row.id, row)
          } catch {
            // An unreadable record is the service's own refusal to make; the precheck keeps
            // reading the patch rows as they came.
          }
        }
        const patchRequirements = Array.isArray(args.patch?.requirements)
          ? args.patch.requirements.map((row) => (row !== null && typeof row === 'object' && storedRequirements.has(row.id) ? { ...storedRequirements.get(row.id), ...row } : row))
          : []
        const gate = await precheck(core, {
          cwd,
          initiative: args.initiative,
          requirements: patchRequirements,
          allowDuplicate: args.allowDuplicate === true,
          duplicateReview: args.duplicateReview,
        })
        if (gate.ok === false) return gate
        // CT-INDEPENDENCE: proofRuns ARE the evidence for a direct transition to proven, and the
        // record admits them through the same rule a close uses. The older TEST gate below is for
        // a caller that brought neither proofRuns nor a run.
        const proofRuns = Array.isArray(args.proofRuns) ? args.proofRuns : []
        // FR11: a requirement marked proven needs a TEST with a passed red→green pair; the
        // record is not written when that evidence is missing (the REQ keeps its status).
        const evidence = proofRuns.length > 0 ? { ok: true } : await precheckEvidence(core, { cwd, initiative: args.initiative, requirements: patchRequirements })
        if (evidence.ok === false) {
          // FR8: an explicit waiver is the only way past the evidence gate, and it is recorded.
          if (args.waiver === undefined) return withRevision(evidence, { cwd, initiative: args.initiative })
          // CT-INDEPENDENCE: an exception cannot carry a direct transition to proven. proofRuns are
          // the only door, so the refusal comes before anything is written - the journal included.
          if (patchRequirements.some((requirement) => requirement?.status === 'proven')) {
            return { ok: false, code: 'independent_evidence_required', message: 'a waiver cannot mark a requirement proven: pass proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run; a self-check or an unknown run proves nothing' }
          }
          if (args.waiver === null || typeof args.waiver !== 'object' || typeof args.waiver.reason !== 'string' || args.waiver.reason.trim() === '' || args.waiver.by !== 'human') {
            return { ok: false, code: 'waiver_required', message: 'evidence_required is waived only with {reason, by: "human"}; both fields are required' }
          }
          const state = typeof core.open === 'function' ? core.open(cwd) : core
          if (typeof state.journal === 'function') await state.journal({ code: 'evidence_required', reason: String(args.waiver.reason).slice(0, 1000), by: 'human', initiative: args.initiative, requirementId: evidence.requirementId })
        }
        const human = humanFieldProblem(args.human, cwd)
        if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
        const authored = authorPlanVerdictFor(args.patch, exec.agent, ctx)
        if (authored.ok === false) return withRevision(authored, { cwd, initiative: args.initiative })
        const result = service.upsert(cwd, {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          patch: authored.patch,
          proofRuns,
          human: args.human,
          resolveImpacts: args.resolveImpacts,
          acceptHandEdit: args.acceptHandEdit === true,
          by: 'agent',
          role: presetOf(exec.agent, ctx),
        })
        if (result?.ok === false || core === undefined || core === null) return withRevision(result, { cwd, initiative: args.initiative })
        // Mirror AFTER the record is safely on disk: the record is the justification, the REQ
        // register is derived from it; a mirror failure is reported, never rolled back into a
        // lost analysis write.
        const mirrored = await mirror(core, { cwd, initiative: args.initiative, record: result.record })
        // THE MODEL'S COPY IS A SUMMARY, NOT THE RECORD. The full record is 10-15 KB per call
        // and the caller just wrote it; what it needs back is the revision, the verdicts and
        // the REQ mirror. `analysis_read` returns the record when a caller really needs it.
        const record = result.record ?? null
        return withRevision({
          ok: result.ok === true,
          created: result.created === true,
          rev: result.rev,
          status: record?.status ?? result.status,
          title: record?.title,
          counts: {
            requirements: Array.isArray(record?.requirements) ? record.requirements.length : 0,
            trace: Array.isArray(record?.trace) ? record.trace.length : 0,
            decisions: Array.isArray(record?.decisions) ? record.decisions.length : 0,
            components: Array.isArray(record?.architecture?.components) ? record.architecture.components.length : 0,
          },
          readiness: result.readiness,
          check: result.check,
          completion: result.completion,
          pendingImpacts: Array.isArray(record?.pendingImpacts) ? record.pendingImpacts.map((impact) => ({ id: impact.id, change: impact.change })) : [],
          reqMirror: mirrored,
          recordHint: 'call analysis_read for the full record',
        }, { cwd, initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error))
      }
    },
  })

  const deltaTool = defineTool({
    name: 'analysis_delta',
    description: 'Change ONE field of ONE requirement row without resending the row: pass initiative, the requirement id, the fields to change and expectedRev. The write goes through the store\'s requirement-row delta path: the stored row merges field by field (omitted fields stay), a revision that moved is refused stale with the current rev and nothing is written, and an oversized field refuses by name with the record intact. This tool writes with AGENT origin, so it may carry execution state only (status); text, criteria and basis are the owner\'s fields, written from the panel. The answer carries the new revision (or the current one on a refusal) for the next call.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id; the record file in docs/analysis/.' },
      id: { type: 'string', required: true, description: 'The requirement id whose field changes.' },
      fields: { type: 'object', additionalProperties: true, required: true, description: 'The fields to change; merged onto the stored row, omitted fields stay. An agent may change status; any other field is refused owner_only_field.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision you read; the answer carries the next one.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        const cwd = workingDir(exec.agent)
        const fields = args.fields !== null && typeof args.fields === 'object' && !Array.isArray(args.fields) ? args.fields : {}
        const result = service.upsert(cwd, {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          by: 'agent',
          patch: { requirements: [{ id: args.id, ...fields, expectedRev: args.expectedRev }] },
        })
        if (result?.ok === false) return withRevision({ ...result, requirementId: args.id }, { cwd, initiative: args.initiative })
        const row = (result?.record?.requirements ?? []).find((entry) => entry.id === args.id)
        return withRevision({
          ok: true,
          initiative: result?.initiative ?? args.initiative,
          rev: result?.rev,
          requirementId: args.id,
          changed: Object.keys(fields),
          status: row?.status,
        })
      } catch (error) {
        return withRevision(refused(error), { cwd, initiative: args.initiative })
      }
    },
  })

  const intakeTool = defineTool({
    name: 'analysis_intake',
    description: 'Intake from ONE owner message: action draft records a DRAFT requirement with the verbatim owner quote and its basis (source: kind owner/message/document/proposal; an owner basis is the words the owner sent, with quoteHash and capturedAt, and only the panel submission from the owner mints it; a document names path, sha256 and section; a proposal carries no approval yet); action confirm removes the draft flag only when the basis is an approval the record can check (otherwise authority_required, the draft stays) and mirrors the REQ; action archive runs the auto-archive; action prove records proofRuns [{requirementId, taskId, caseId, runId}] through the same evidence check analysis_upsert uses and marks each open requirement proven in one revision, refusing with every reason when a run is not admissible. confirm and archive are the owner actions in the panel, so this tool refuses them with human_origin_required; draft and prove are the agent work. A draft is a record flag, not a status.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Analysis Record initiative.' },
      action: { type: 'string', enum: ['draft', 'confirm', 'archive', 'resolve', 'prove'], required: true, description: 'draft | confirm | archive | resolve | prove.' },
      capability: { type: 'string', description: 'The capability the draft states (draft): what the user or caller gets and what stays true after the code is reworked; required, together with acceptance.' },
      acceptance: { type: 'array', items: { type: 'string' }, description: 'Acceptance criteria of the draft (draft): at least one is required.' },
      expectedRev: { type: 'number', description: 'The revision the caller read (resolve, prove).' },
      resolveImpacts: { type: 'string', description: "resolve: 'all' — resolve every pending impact mechanically and re-ready the record when readiness is ok; authors no field." },
      proofRuns: { type: 'array', description: 'prove: the direct door to proven, {requirementId, taskId, caseId, runId} per requirement, with the task traced to it. The run must be the case library\'s independent measurement of this task; an inadmissible run is refused with every reason and nothing is written.', items: { type: 'object', additionalProperties: false, properties: { requirementId: { type: 'string', required: true }, taskId: { type: 'string', required: true }, caseId: { type: 'string', required: true }, runId: { type: 'string', required: true } } } },
      id: { type: 'string', description: 'Draft requirement id (confirm) or the id to give the new draft.' },
      text: { type: 'string', description: 'The owner\'s message, in the owner\'s words (draft).' },
      quote: { type: 'string', description: 'The verbatim owner quote (draft); required and stored as source.quote.' },
      source: { type: 'object', additionalProperties: true, description: 'The basis (draft): {kind:"owner", by:"owner", quote, quoteHash, capturedAt} | {kind:"message", message:{sessionId,messageId}} | {kind:"document", message:{sessionId,messageId}, document:{path,sha256,section}} | {kind:"proposal"}. A document is checked from its bytes: the section must still be there and the file must still hash to sha256. An owner basis is the owner\'s quote alone (quoteHash is sha256 of the stored quote bytes) and is minted only by the owner\'s panel submission; the same source sent through this tool is stored as a proposal plus a draft.' },
      approval: { type: 'object', additionalProperties: true, description: 'The owner\'s separate approval of a proposal (confirm): {message:{sessionId,messageId}}. It is bound to the draft text and its criteria; without a resolvable approval the draft stays a draft.' },
      human: { type: 'object', additionalProperties: false, description: 'Human layer for the changed record: {what, why, status, fromYou}.', properties: { what: { type: 'string' }, why: { type: 'string' }, status: { type: 'string' }, fromYou: { type: 'string' } } },
    },
    output: out(),
    async execute(args, exec) {
      const cwd = workingDir(exec.agent)
      try {
        // THE INTAKE ACTIONS HAVE AN ORIGIN (CT-WRITE): draft is the agent's work - it records the
        // owner's words as a proposal or a basis the owner sent - while confirm and archive are the
        // owner's acts in the panel. This tool is the agent door, so it refuses them by name.
        if (args.action === 'archive') {
          return withRevision({ ok: false, code: 'human_origin_required', message: 'archive is the owner\'s action: the panel runs the auto-archive; an agent cannot trigger it' })
        }
        // B2/F2: THE MECHANICAL RESOLVE. The orchestrator clears pending impacts and authors no
        // field: {action:'resolve', initiative, expectedRev, resolveImpacts:'all'}. The store
        // re-readies the record only when the last execution-state impact is resolved, readiness
        // is ok and no owner-authored field moved; a patch with an authored field is still
        // refused owner_only_field by analysis_upsert.
        if (args.action === 'resolve') {
          if (args.resolveImpacts !== 'all') return withRevision({ ok: false, code: 'invalid_resolve', message: "resolve needs resolveImpacts: 'all'; the orchestrator resolves pending impacts and authors no field" }, { cwd, initiative: args.initiative })
          if (!Number.isSafeInteger(args.expectedRev)) return withRevision({ ok: false, code: 'needs_revision', message: 'resolve needs expectedRev: the revision you read' }, { cwd, initiative: args.initiative })
          return withRevision(service.upsert(cwd, { initiative: args.initiative, expectedRev: args.expectedRev, patch: {}, resolveImpacts: 'all', human: args.human, by: 'agent' }), { cwd, initiative: args.initiative })
        }
        if (args.action === 'draft') {
          const human = humanFieldProblem(args.human, cwd)
          if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
          return withRevision(service.draftRequirement(cwd, { initiative: args.initiative, id: args.id, text: args.text, quote: args.quote, source: args.source, capability: args.capability, acceptance: args.acceptance, human: args.human }), { cwd, initiative: args.initiative })
        }
        // THE ORCHESTRATOR'S PROOF DOOR (astra design): proofRuns through the same store admission
        // analysis_upsert uses, with no owner-authored field in the patch. A bad run is refused
        // with all reasons and the record is not written.
        if (args.action === 'prove') {
          if (!Array.isArray(args.proofRuns) || args.proofRuns.length === 0) {
            return withRevision({ ok: false, code: 'proof_runs_required', message: 'prove needs proofRuns [{requirementId, taskId, caseId, runId}] naming an independent measured run' }, { cwd, initiative: args.initiative })
          }
          const result = service.upsert(cwd, { initiative: args.initiative, expectedRev: args.expectedRev, patch: {}, proofRuns: args.proofRuns, human: args.human, by: 'agent' })
          if (result?.ok === true) {
            const core = coreOf()
            if (core !== undefined && core !== null) await mirror(core, { cwd, initiative: args.initiative, record: result.record })
          }
          return withRevision(result, { cwd, initiative: args.initiative })
        }
        if (args.action === 'confirm') {
          const human = humanFieldProblem(args.human, cwd)
          if (!human.ok) return withRevision(human, { cwd, initiative: args.initiative })
          const result = service.confirmRequirement(cwd, { initiative: args.initiative, id: args.id, approval: args.approval, human: args.human, by: 'agent' })
          // THE CORE IS OPTIONAL AND THERE IS NO `core` IN THIS SCOPE: the accessor is coreOf().
          // Naming an undefined binding made every SUCCESSFUL confirmation throw after the write.
          const core = coreOf()
          if (result?.ok === true && core !== undefined && core !== null) {
            await mirror(core, { cwd, initiative: args.initiative, record: result.record })
          }
          return withRevision(result, { cwd, initiative: args.initiative })
        }
        return withRevision({ ok: false, code: 'intake_action_invalid', message: 'action must be draft, confirm, archive, resolve or prove' })
      } catch (error) {
        return withRevision(refused(error), { cwd, initiative: args.initiative })
      }
    },
  })

  const clarityTool = defineTool({
    name: 'clarity_signal',
    description: 'Record ONE owner clarity observation: mark a record address (a file path or a requirement id) as unclear with the owner\'s verbatim quote. Appends to state/clarity.ndjson; it changes no requirement status, task or proof. Use it when the owner says a record is unclear.',
    parameters: {
      address: { type: 'string', required: true, description: 'The record address: docs/analysis/<id>.json, an initiative/requirement id, a case id or a task id.' },
      quote: { type: 'string', required: true, description: 'The owner\'s verbatim words; do not paraphrase.' },
      by: { type: 'string', description: 'Who said it: owner (default) or the root session acting on the owner\'s words.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.claritySignal(workingDir(exec.agent), { address: args.address, quote: args.quote, by: args.by }), { cwd: workingDir(exec.agent) })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const checkTool = defineTool({
    name: 'analysis_check',
    description: 'Run the completeness checker over one Analysis Record: readiness (missing business outcome, solution, process, acceptance, ownership, contract impact, trace) apart from completion (requirements without tasks or evidence). Read-only; returns findings with paths.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id to check.' },
      forCompletion: { type: 'boolean', description: 'Also enforce the completion gate: every requirement proven with evidence or closed by a recorded decision (deferred/withdrawn/superseded/rejected).' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return service.check(workingDir(exec.agent), { initiative: args.initiative, forCompletion: args.forCompletion === true })
      } catch (error) {
        return refused(error)
      }
    },
  })

  const impactTool = defineTool({
    name: 'analysis_impact',
    description: 'Record that a requirement, component, contract, data item or invariant changed, and return what the change affects: requirement ids, process ids, component ids, contract/data ids and the task ids already traced to them. It reopens the record as draft and records a pending impact, so the next L1/L2 delegation is refused analysis_stale until the record is updated and resolveImpacts clears it. Call this before continuing after any mid-work change.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id whose analysis must absorb the change.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision you read; a stale one is refused.' },
      change: { type: 'string', required: true, description: 'One sentence naming what changed.' },
      requirementId: { type: 'string', description: 'The requirement that changed, when the change is requirement-level.' },
      kind: { type: 'string', enum: ['requirement', 'process', 'component', 'contract', 'data', 'invariant', 'architecture', 'design'], description: 'What kind of thing changed. Default requirement.' },
      targetId: { type: 'string', description: 'The component/contract/data/invariant id that changed, when the change is not requirement-level.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.impact(workingDir(exec.agent), {
          initiative: args.initiative,
          expectedRev: args.expectedRev,
          change: args.change,
          requirementId: args.requirementId,
          kind: args.kind,
          targetId: args.targetId,
        }), { cwd: workingDir(exec.agent), initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error), { cwd: workingDir(exec.agent), initiative: args.initiative })
      }
    },
  })

  const changeTool = defineTool({
    name: 'analysis_change',
    description: 'Change one requirement in ONE atomic operation: text, criteria and status together with the owner\'s verbatim quote. Returns the impact report (tasks, cases, runs, criteria that disappear, cases whose criterion vanished and will stop being evidence) and the revision; any refusal writes nothing. proven and violated cannot be set here.',
    parameters: {
      initiative: { type: 'string', required: true, description: 'Initiative id.' },
      requirementId: { type: 'string', required: true, description: 'Requirement id in the record.' },
      expectedRev: { type: 'integer', required: true, description: 'The revision the caller read.' },
      ownerQuote: { type: 'string', required: true, description: 'The owner\'s verbatim words that justify the change.' },
      mode: { type: 'string', enum: ['change', 'refactor'], description: 'change (default) is a respecification: criteria may change and the requirement returns to unverified. refactor keeps the criterion set and needs green runs before and after (afterRuns).' },
      taskId: { type: 'string', description: 'Task whose trace carries the after run (refactor); defaults to the first task with evidence.' },
      afterRuns: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { caseId: { type: 'string' }, runId: { type: 'string' }, coveredCriterionIds: { type: 'array', items: { type: 'string' } } } }, description: 'Refactor only: the green case runs measured after the change.' },
      text: { type: 'string', description: 'New requirement text; omit to keep it.' },
      criteria: { type: 'array', items: { type: 'object', additionalProperties: false, properties: { id: { type: 'string' }, text: { type: 'string' } } }, description: 'The new criteria with ids; a changed set returns the requirement to unverified.' },
      status: { type: 'string', description: 'New status other than proven/violated; a criteria change forces unverified.' },
      reason: { type: 'string', description: 'Optional why, recorded in the change.' },
      observation: { type: 'string', description: 'The observed fact behind the change, for the owner package.' },
      options: { type: 'array', items: { type: 'string' }, description: 'The variants put to the owner.' },
      recommendation: { type: 'string', description: 'The architect recommendation to the owner.' },
      price: { type: 'string', description: 'What the change costs.' },
    },
    output: out(),
    execute(args, exec) {
      try {
        return withRevision(service.change(workingDir(exec.agent), {
          initiative: args.initiative,
          requirementId: args.requirementId,
          expectedRev: args.expectedRev,
          ownerQuote: args.ownerQuote,
          text: args.text,
          criteria: args.criteria,
          status: args.status,
          reason: args.reason,
          observation: args.observation,
          options: args.options,
          recommendation: args.recommendation,
          price: args.price,
          mode: args.mode,
          taskId: args.taskId,
          afterRuns: args.afterRuns,
        }), { cwd: workingDir(exec.agent), initiative: args.initiative })
      } catch (error) {
        return withRevision(refused(error), { cwd: workingDir(exec.agent), initiative: args.initiative })
      }
    },
  })

  return { changeTool, checkTool, clarityTool, debtTool, deltaTool, impactTool, intakeTool, metaTool, readTool, schemaTool, upsertTool }
}
