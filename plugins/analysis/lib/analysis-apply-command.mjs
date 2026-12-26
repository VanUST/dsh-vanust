import { mirror } from '../mirror.mjs'
import { authorPlanVerdictFor } from './analysis-completion-rules.mjs'
import { name, workingDir } from './analysis-core.mjs'
export function createApplyCommand(fields) {
  const { coreOf, ctx, service, syncRoleSurface, tools } = fields
  try {
    ctx.root?.on?.('session/event', (session, event) => {
      if (event?.type !== 'agent-preset/selected') return
      let live
      try {
        live = ctx.get?.('agents')?.get?.(session?.id)
      } catch {
        live = undefined
      }
      syncRoleSurface(live, event?.data?.agentPreset)
    })
  } catch {
    // A root without the session feed still re-syncs at pre-step.
  }
  // THE PANEL'S WRITE, THROUGH THE SERVICE THAT OWNS THE RECORD. The browser cannot call the
  // `analysis_upsert` tool, and it must not edit the REQ mirror by hand (DEC-PANEL-1): the
  // command parses one JSON operation, applies the same `service.upsert` the tool uses and
  // mirrors the record into REQ, so the record stays the only writer of a requirement.
  if (typeof ctx.commands?.register === 'function') {
    ctx.commands.register({
      name: 'analysis',
      description: 'The Project state panel\'s write. {"op":"upsert","initiative":"init-panel","expectedRev":3,"patch":{...},"proofRuns":[...]} edits one Analysis Record by hand with compare-and-set; the service writes it and the REQ mirror follows. `proven` and `violated` are refused as hand-set statuses: only an accepted run (proofRuns) writes them. The owner\'s other verbs: initiative.create {initiative,title}, initiative.remove {initiative,reason,confirm,expectedRev}, requirement.remove {initiative,requirementId,reason,confirm,expectedRev}, decision {initiative,requirementId,status:"deferred"|"rejected",reason,ownerQuote,expiresAt?,expectedRev}. The panel sends document-intake commit the expectedRev its preview returned, and the owner-only verbs require the panel human origin (an agent-origin invocation is refused human_origin_required). Every verb calls the same service rule as the tools.',
      recordInput: false,
      handler: async (invocation) => {
        let op
        try {
          op = JSON.parse(invocation.rawInput)
        } catch {
          return { kind: 'error', text: 'analysis: expected a JSON operation' }
        }
        const opName = String(op?.op ?? '')
        // Every panel verb calls the same services the tools call: storage, authority and evidence stay unchanged.
        const PANEL_OPS = ['upsert', 'intake', 'document-intake', 'initiative.create', 'initiative.remove', 'requirement.remove', 'decision']
        if (!PANEL_OPS.includes(opName)) return { kind: 'error', text: 'analysis: unknown op "' + opName + '"; the panel sends ' + PANEL_OPS.join(' | ') }
        const initiative = typeof op.initiative === 'string' ? op.initiative.trim() : ''
        if (opName !== 'document-intake' && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(initiative)) return { kind: 'error', text: 'analysis: initiative is required and is the record file name' }
        // Intake rotates its own revision; upsert needs expectedRev and a patch.
        if (opName === 'upsert') {
          if (!Number.isInteger(op.expectedRev) || op.expectedRev < 0) return { kind: 'error', text: 'analysis: expectedRev is required (0 creates); re-read the record and retry' }
          if (op.patch === null || typeof op.patch !== 'object' || Array.isArray(op.patch)) return { kind: 'error', text: 'analysis: patch must be an object' }
        }
        const cwd = workingDir(invocation.agent)
        if (['agent', 'subagent'].includes(String(invocation.origin ?? invocation.agent?.origin ?? invocation.agent?.session?.origin ?? invocation.agent?.session?.header?.origin ?? invocation.agent?.session?.summary?.origin ?? '').toLowerCase()) || Number(invocation.agent?.session?.header?.delegationDepth) > 0 || invocation.agent?.session?.parentSession) { if (!(opName === 'document-intake' && op.action === 'preview')) return { kind: 'error', text: 'analysis: human_origin_required; the panel path is the owner\'s: an agent-origin call writes nothing' } }
        const refuse = (result) => ({ kind: 'error', text: 'analysis: ' + String(result.code ?? 'refused') + '; ' + String(result.message ?? 'the record refused the change') })
        // The record history keeps the write; the state journal keeps the reason and the owner's words.
        const journalDecision = async (event) => {
          const core = coreOf()
          if (core === undefined || core === null) return
          try {
            const state = typeof core.open === 'function' ? core.open(cwd) : core
            if (typeof state?.journal === 'function') await state.journal({ by: 'human', ...event })
          } catch {
            // A journal failure is named by the record's own history; it never undoes the write.
          }
        }
        if (opName === 'document-intake') {
          const result = await service.documentIntake(cwd, { action: op.action, text: op.text, initiative: initiative || undefined, expectedRev: op.expectedRev, documentHash: op.documentHash, operationId: op.operationId, core: coreOf() })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const mirrored = result.reqMirror ?? (core === undefined || core === null || result.action !== 'commit' || !result.initiative ? { ok: true, skipped: 'no-core-or-preview' } : await mirror(core, { cwd, initiative: result.initiative, record: service.read(cwd, { initiative: result.initiative }).record }))
          return { kind: 'success', text: JSON.stringify({ ...result, reqMirror: mirrored }) }
        }
        if (opName === 'initiative.create') {
          const result = service.createInitiative(cwd, { initiative, title: op.title, human: op.human, patch: op.patch })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, created: true, reqMirror: mirrored }) }
        }
        if (opName === 'initiative.remove') {
          const result = service.removeInitiative(cwd, { initiative, reason: op.reason, confirm: op.confirm === true, expectedRev: op.expectedRev })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          try { if (core !== undefined && core !== null && typeof core.regenerateViews === 'function') await core.regenerateViews(cwd) } catch { /* the journal below is the trail */ }
          await journalDecision({ code: 'initiative_removed', reason: String(op.reason), initiative })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, removedAt: result.removedAt, tombstone: result.tombstone }) }
        }
        if (opName === 'requirement.remove') {
          // A DELETE IS A DECISION, NOT A KEYSTROKE: the panel sends confirm:true from its dialog.
          if (op.confirm !== true) return { kind: 'error', text: 'analysis: confirmation_required; deleting a requirement needs confirm: true and a reason' }
          // W8-T1/W8-T2: THE OWNER'S DELETE DOOR. The panel verb reaches deleteRequirement, which
          // removes the row through the store's writer; the board closes its own rows through its
          // own update; the plan event goes through the state core's journal. The case library has
          // no service door yet (its case_deprecate/case_remove are tools), so no orphan adapter is
          // passed: the store reports the orphaned cases instead of writing docs/cases, and that
          // list is surfaced here.
          let taskboard
          try { taskboard = ctx.get('taskboard') } catch { taskboard = undefined }
          const closeTask = taskboard === undefined || taskboard === null
            ? undefined
            : (taskId) => {
              const row = typeof taskboard.get === 'function' ? taskboard.get(cwd, taskId) : undefined
              if (row === undefined) return { ok: false, code: 'not_found', message: 'the taskboard has no task ' + taskId }
              if (row.status === 'done' || row.status === 'cancelled') return { ok: true }
              return taskboard.update(cwd, {
                id: taskId,
                expectedRevision: row.revision,
                patch: { status: 'cancelled', reason: 'the owner deleted requirement ' + String(op.requirementId ?? op.id ?? '') + ': ' + String(op.reason ?? '') },
              })
            }
          // THE CASE LIBRARY MARKS ITS OWN CASES (W8-T2b): the adapter is its service door, so
          // docs/cases is written by the library's store and never by this plugin. A composition
          // without the cases service is reported as an orphan with no adapter, not silently.
          let casesService
          try { casesService = ctx.get('cases') } catch { casesService = undefined }
          const orphanCase = typeof casesService?.orphanCase === 'function'
            ? (caseId, context) => {
              try {
                return casesService.orphanCase(cwd, {
                  caseId,
                  initiative: context?.initiative,
                  requirementId: context?.requirementId,
                  reason: String(op.reason ?? ''),
                  by: 'human',
                })
              } catch (error) {
                return { ok: false, code: 'case_door_failed', message: String(error).slice(0, 200) }
              }
            }
            : undefined
          const result = service.deleteRequirement(cwd, {
            initiative,
            id: op.requirementId ?? op.id,
            reason: op.reason,
            expectedRev: op.expectedRev,
            by: 'human',
            ...(closeTask === undefined ? {} : { closeTask }),
            ...(orphanCase === undefined ? {} : { orphanCase }),
            journal: (event) => {
              journalDecision({ code: 'requirement_removed', reason: String(op.reason), initiative, requirementId: event.requirementId })
              return true
            },
          })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const fresh = service.read(cwd, { initiative })
          const mirrored = core === undefined || core === null || fresh?.record === undefined
            ? { ok: true, skipped: core === undefined || core === null ? 'no-core' : 'record-unreadable' }
            : await mirror(core, { cwd, initiative, record: fresh.record })
          return {
            kind: 'success',
            text: JSON.stringify({
              ok: true,
              initiative,
              requirementId: result.requirementId,
              rev: result.rev,
              tombstone: result.tombstone,
              closedTasks: result.closedTasks,
              orphanedCases: result.orphanedCases,
              ...(result.orphanErrors === undefined ? {} : { orphanErrors: result.orphanErrors }),
              reqMirror: mirrored,
            }),
          }
        }
        if (opName === 'decision') {
          const result = service.decideRequirement(cwd, { initiative, requirementId: op.requirementId ?? op.id, status: op.status, reason: op.reason, ownerQuote: op.ownerQuote, expiresAt: op.expiresAt, expectedRev: op.expectedRev, human: op.human })
          if (result?.ok === false) return refuse(result)
          const core = coreOf()
          const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
          await journalDecision({ code: 'requirement_decision', reason: result.reason, citation: result.ownerQuote, status: result.status, initiative, requirementId: result.requirementId })
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative, requirementId: result.requirementId, status: result.status, rev: result.rev, reqMirror: mirrored }) }
        }
        if (op?.op === 'intake') {
          // THE OWNER'S INTAKE: a draft keeps the owner's verbatim quote and the basis it came
          // from; confirmation is the service's authority check, not a second rule here.
          const action = String(op.action ?? '')
          if (!['draft', 'confirm', 'archive'].includes(action)) return { kind: 'error', text: 'analysis: intake action is draft, confirm or archive' }
          const intakeInitiative = typeof op.initiative === 'string' ? op.initiative.trim() : ''
          if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(intakeInitiative)) return { kind: 'error', text: 'analysis: initiative is required and is the record file name' }
          let intakeResult
          try {
            if (action === 'archive') intakeResult = service.archiveStale(cwd)
            // THE PANEL IS THE HUMAN DOOR: it names its origin, so an owner basis can be minted
            // here and only here (ARCH-AUTH-2). The model tool passes no origin and cannot mint it.
            else if (action === 'draft') intakeResult = service.draftRequirement(cwd, { initiative: intakeInitiative, id: op.id, text: op.text, quote: op.quote, source: op.source, capability: op.capability, acceptance: op.acceptance, human: op.human, by: 'human' })
            else intakeResult = service.confirmRequirement(cwd, { initiative: intakeInitiative, id: op.id, approval: op.approval, expectedRev: op.expectedRev, human: op.human, by: 'human' })
          } catch (error) {
            return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'intake_failed') + '; ' + (error instanceof Error ? error.message : String(error)) }
          }
          if (intakeResult?.ok === false) return { kind: 'error', text: 'analysis: ' + String(intakeResult.code ?? 'refused') + '; ' + String(intakeResult.message ?? 'the intake refused the change') }
          if (action === 'confirm') {
            const core = coreOf()
            const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative: intakeInitiative, record: intakeResult.record })
            return { kind: 'success', text: JSON.stringify({ ok: true, initiative: intakeInitiative, action, rev: intakeResult.rev, reqMirror: mirrored }) }
          }
          return { kind: 'success', text: JSON.stringify({ ok: true, initiative: intakeInitiative, action, rev: intakeResult.rev, requirement: intakeResult.requirement ?? null }) }
        }
        // THE RUN OWNS `proven` AND `violated`. The owner edits text, criteria, tier, a
        // deferral, a withdrawal or a replacement; a status the panel sends that the record did
        // not already carry is refused here, before the store sees it.
        let current
        try {
          current = service.read(cwd, { initiative })
        } catch (error) {
          return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'invalid_initiative') + '; ' + (error instanceof Error ? error.message : String(error)) }
        }
        if (current?.ok === false) return { kind: 'error', text: 'analysis: ' + String(current.code ?? 'analysis_required') + '; ' + String(current.message ?? 'the record could not be read') }
        const stored = new Map((Array.isArray(current?.record?.requirements) ? current.record.requirements : []).map((row) => [String(row.id), row]))
        for (const row of Array.isArray(op.patch.requirements) ? op.patch.requirements : []) {
          const id = String(row?.id ?? '')
          const before = stored.get(id)
          if (before === undefined) continue
          if ((row?.status === 'proven' || row?.status === 'violated') && before.status !== row.status) {
            return { kind: 'error', text: 'analysis: owner_status_forbidden; ' + row.status + ' is set by an accepted run, not by the owner' }
          }
          // A DEFERRAL NEEDS A DATE AND THE OWNER'S WORDS, also when it only moves an existing
          // deferral: the store's own rule fires on the transition, and the owner's second
          // deferral must not silently drop the quote CT-DEBT requires.
          if (row?.status === 'deferred') {
            const quote = String(row.ownerQuote ?? row.source?.quote ?? '').trim()
            if (String(row.expiresAt ?? '').trim() === '') return { kind: 'error', text: 'analysis: deferral_expires_required; a deferral is a UTC date, not an open park' }
            if (quote === '') return { kind: 'error', text: 'analysis: deferral_owner_quote_required; record the owner\'s own words' }
          }
        }
        const authored = authorPlanVerdictFor(op.patch, invocation.agent, ctx)
        if (authored.ok === false) return refuse(authored)
        let result
        try {
          result = service.upsert(cwd, {
            initiative,
            expectedRev: op.expectedRev,
            patch: authored.patch,
            proofRuns: Array.isArray(op.proofRuns) ? op.proofRuns : undefined,
            acceptHandEdit: op.acceptHandEdit === true,
            operationId: op.operationId,
            by: 'human',
          })
        } catch (error) {
          return { kind: 'error', text: 'analysis: ' + (error?.code ?? 'write_failed') + '; ' + (error instanceof Error ? error.message : String(error)) }
        }
        if (result?.ok === false) return { kind: 'error', text: 'analysis: ' + String(result.code ?? 'refused') + '; ' + String(result.message ?? 'the record refused the change') }
        // THE MIRROR FOLLOWS THE RECORD, exactly as the tool does; a mirror failure is named,
        // never turned into a lost write.
        const core = coreOf()
        const mirrored = core === undefined || core === null ? { ok: true, skipped: 'no-core' } : await mirror(core, { cwd, initiative, record: result.record })
        return { kind: 'success', text: JSON.stringify({ ok: true, initiative, rev: result.rev, reqMirror: mirrored }) }
      },
    })
  }
}
