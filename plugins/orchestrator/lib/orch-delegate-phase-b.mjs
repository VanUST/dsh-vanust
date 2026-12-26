import { architectConsultation } from './orch-route.mjs'
import { CHANGE_CLASSES, computeChangeClass } from './orch-policy.mjs'
import { briefLimitRefusal, invariantScopeRefusal, oracleRefusal } from './orch-brief.mjs'
import { roleMatches } from './orch-roles.mjs'
import { noteRefusal } from './orch-route.mjs'
export async function delegatePhaseB(fields) {
  const { args, ctx, analysisService, attachId, chatId, childCwd, childRoute, knownAgent, legacyAttach, maxBriefChars, parent, preset, premiseReview, refuseScopeCollision, role, taskCwd, taskboard } = fields
  let analysisGate = fields.analysisGate
      const attached = attachId === '' ? undefined : taskboard.get(taskCwd, attachId)
      if (attachId !== '' && attached === undefined) throw new Error(`delegate_task: no task "${attachId}" in this workspace`)
      // B4: an attach by taskId keeps the row's title; a new task still needs one.
      if (attachId === '' && (typeof args.title !== 'string' || args.title.trim() === '')) {
        return { ok: false, code: 'title_required', message: 'delegate_task: title is required when creating a new task; pass taskId to attach to an existing task without a title' }
      }
      const attachedClass = typeof attached?.changeClass === 'string' ? attached.changeClass : ''
      const attachedReqIds = Array.isArray(attached?.reqIds) ? attached.reqIds : []
      if (legacyAttach && attached !== undefined && ((attachedClass !== '' && attachedClass !== 'L0' && attachedClass !== 'ops') || attachedReqIds.length > 0)) {
        return { ok: false, code: 'legacy_attach_refused', message: `delegate_task: legacyAttach cannot continue task "${attachId}" whose row carries changeClass ${attachedClass || 'none'} and reqIds ${attachedReqIds.join(', ') || 'none'}; a task with a class other than L0/ops or requirements goes through the analysis gate` }
      }
      const explicitClass = typeof args.changeClass === 'string' ? args.changeClass : undefined
      if (attached !== undefined && attachedClass !== '' && explicitClass !== undefined && CHANGE_CLASSES.includes(explicitClass) && CHANGE_CLASSES.includes(attachedClass) && CHANGE_CLASSES.indexOf(explicitClass) < CHANGE_CLASSES.indexOf(attachedClass)) return { ok: false, code: 'attach_class_refused', message: `delegate_task: task "${attachId}" carries changeClass ${attachedClass}; an attach cannot lower it to ${explicitClass}` }
      const gateClass = attached !== undefined && attachedClass !== '' ? attachedClass : explicitClass
      const gateRequirements = Array.isArray(args.requirementIds) ? args.requirementIds : (attached !== undefined ? attachedReqIds : [])
      // INVARIANT MIGRATIONS (ARCH-MIGRATION-1 / B19): the class is admitted only with measured
      // green cases for the affected requirements and with no docs/cases edit in the diff. Both
      // refusals happen before a task row or a child exists.
      if (args.class === 'invariant' && attachId === '' && legacyAttach === false) {
        const caseEdit = invariantScopeRefusal(args.scope)
        if (caseEdit !== null) return caseEdit
        if (analysisService === undefined || typeof analysisService.invariant !== 'function') {
          return { ok: false, code: 'invariant_unproven', message: 'delegate_task: an invariant migration needs measured green cases, but the analysis service is not mounted; no task was created' }
        }
        const measured = analysisService.invariant(taskCwd, {
          initiative: typeof args.analysisId === 'string' ? args.analysisId.trim() : '',
          requirementIds: Array.isArray(args.requirementIds) ? args.requirementIds : [],
        })
        if (measured?.ok !== true) {
          return { ok: false, code: measured?.code === 'invariant_unproven' ? 'invariant_unproven' : 'invariant_unproven', message: typeof measured?.message === 'string' ? measured.message : 'delegate_task: the invariant migration has no measured green case; no task was created' }
        }
      }
      if (analysisService !== undefined && typeof analysisService.gate === 'function') {
        const gated = analysisService.gate(taskCwd, {
          initiative: typeof args.analysisId === 'string' ? args.analysisId.trim() : '',
          requirementIds: gateRequirements,
          architectureImpact: args.architectureImpact === true,
          changeClass: gateClass,
          resolveRequirementRecord: attachId !== '',
          role,
          preset,
          legacyAttach,
          ...(args.debtWaiver === undefined ? {} : { waiver: args.debtWaiver }),
        })
        if (gated?.ok !== true) {
          return {
            ok: false,
            code: typeof gated?.code === 'string' && gated.code !== '' ? gated.code : 'analysis_required',
            message: typeof gated?.message === 'string' && gated.message !== ''
              ? gated.message
              : 'delegate_task: the analysis gate refused this delegation; no task was created and no child was started.',
            ...(Array.isArray(gated?.findings) && gated.findings.length > 0 ? { findings: gated.findings } : {}),
            ...(gated?.rev === undefined ? {} : { analysisRev: gated.rev }),
          }
        }
        analysisGate = gated
      }
      // EVIDENCE DEBT IS A GATE, NOT A SENTENCE IN THE FEED. The Analysis Record owns the
      // number; this call reads it live, so a stale projection cannot let a new task through.
      // The refusal is BEFORE any taskboard write: no row and no child. An attach finishes what
      // is open, the checkers accept work and the read-only presets read, so none of them waits
      // for the debt. A waiver is the owner's explicit decision and leaves a journal entry.
      if (analysisService !== undefined && typeof analysisService.debt === 'function') {
        const debtAttach = typeof args.taskId === 'string' && args.taskId.trim() !== ''
        const debtExemptPresets = new Set(['tester', 'research', 'gatherer'])
        const debtExempt = debtAttach || debtExemptPresets.has(preset) || gateClass === 'L0' || gateClass === 'ops'
        if (!debtExempt) {
          let closedTaskIds = []
          try {
            closedTaskIds = taskboard.list(taskCwd, { chatId })
              .filter((task) => task !== null && typeof task === 'object' && (task.status === 'done' || task.status === 'cancelled'))
              .sort((left, right) => String(right.updatedAt ?? '').localeCompare(String(left.updatedAt ?? '')))
              .map((task) => task.id)
          } catch {
            closedTaskIds = []
          }
          let evidenceDebt
          try {
            evidenceDebt = analysisService.debt(taskCwd, { closedTaskIds })
          } catch {
            evidenceDebt = undefined
          }
          if (evidenceDebt?.ok === true
            && Number.isInteger(evidenceDebt.count)
            && evidenceDebt.count > evidenceDebt.threshold
            && evidenceDebt.lastTracedClosure?.proved !== true) {
            const waiver = args.debtWaiver
            const waiverReason = waiver !== null && typeof waiver === 'object' && typeof waiver.reason === 'string' ? waiver.reason.trim() : ''
            const waiverBy = waiver !== null && typeof waiver === 'object' && typeof waiver.by === 'string' ? waiver.by.trim().toLowerCase() : ''
            if (waiver !== undefined && (waiverReason === '' || waiverBy !== 'human')) {
              return {
                ok: false,
                code: 'debt_waiver_invalid',
                message: 'delegate_task: debtWaiver needs a non-empty reason and by:"human"; an agent cannot waive the evidence-debt gate. No task was created and no child was started.',
              }
            }
            if (waiver === undefined) {
              const oldest = evidenceDebt.items.slice(0, 3)
                .map((item) => `${item.initiative}/${item.requirementId}: ${item.text}`)
                .join('; ')
              throw new Error(`delegate_task: debt_limit - ${evidenceDebt.count} requirements are still planned (unproven), more than the threshold of ${evidenceDebt.threshold}, and the latest traced task close proved none. The three oldest: ${oldest}. Two ways out: prove one with its evidence, or defer it with a reason. The owner can waive this ONE delegation with debtWaiver {reason, by:"human"}. While the debt is over the threshold a NEW L1/L2 task is refused; an attach, TESTER and the read-only presets pass.`)
            }
            const state = (() => {
              try {
                return ctx.get('ccProjectState')
              } catch {
                return undefined
              }
            })()
            if (typeof state?.journal !== 'function') {
              return {
                ok: false,
                code: 'debt_waiver_unrecorded',
                message: 'delegate_task: the evidence-debt waiver could not be recorded (ccProjectState.journal is not mounted); no task was created and no child was started.',
              }
            }
            const recorded = await state.journal(taskCwd, {
              code: 'debt_limit',
              reason: waiverReason,
              by: 'human',
              count: evidenceDebt.count,
              threshold: evidenceDebt.threshold,
              role,
            })
            if (recorded?.ok === false) {
              return {
                ok: false,
                code: 'debt_waiver_unrecorded',
                message: `delegate_task: the evidence-debt waiver was not recorded (${recorded.code ?? 'journal_failed'}); no task was created and no child was started.`,
              }
            }
          }
        }
      }
      // DEC-002 IS A GATE HERE, NOT A SENTENCE IN THE POLICY. A declared architectureImpact still
      // consults, AND the gate derives escalation from the scope itself (G1): a scope that touches a
      // contract, data or architecture path is L2 by computeChangeClass and consults even when the
      // flag is omitted, while a single local file (L0) without the flag walks past. The declared
      // changeClass is not the trigger; the scope-derived class is. A delegation with a record in
      // scope must carry the architect's decision before a task row exists.
      const derivedConsultation = computeChangeClass({ scope: args.scope }) === 'L2'
      if (analysisGate?.analysisRequired === true && (args.architectureImpact === true || derivedConsultation)) {
        const consulted = architectConsultation(analysisService, taskCwd, analysisGate.initiative, (analysisGate.requirements ?? []).map((requirement) => requirement?.id).filter((requirementId) => typeof requirementId === 'string' && requirementId !== ''))
        if (consulted.ok !== true) {
          return {
            ok: false,
            code: consulted.code ?? 'architect_consult_required',
            message: consulted.message,
            ...(analysisGate.rev === undefined ? {} : { analysisRev: analysisGate.rev }),
          }
        }
      }

      // One piece of work is one row. The root usually creates the task first and then
      // delegates it; attaching keeps that pair from becoming two near-duplicate tasks.
      // Tasks belong to a chat now, so a task id from somebody else's board is refused
      // here, before a child is started against work this chat cannot see.
      let task
      // The same oracle predicate (oracleRefusal) reads a NEW task from the call and an ATTACH
      // from its row; the path only decides where the state comes from.
      if (attachId === '' && legacyAttach === false) {
        const newOracleGap = oracleRefusal(args, { acceptance: args.acceptance, criteria: args.criteria })
        if (newOracleGap !== null) return newOracleGap
      }
      if (attachId !== '') {
        const existing = attached
        const owner = typeof existing.chatId === 'string' && existing.chatId !== '' ? existing.chatId : existing.parentSessionId
        if (typeof owner === 'string' && owner !== '' && owner !== chatId) {
          throw new Error(`delegate_task: task "${attachId}" belongs to another chat's board; open a task in this chat instead`)
        }
        if (existing.status === 'done' || existing.status === 'cancelled') {
          throw new Error(`delegate_task: task "${attachId}" is ${existing.status}; open a new task instead`)
        }
        if (existing.status === 'paused') throw new Error(`delegate_task: task "${attachId}" is paused; resume it before delegating`)
        if (typeof existing.role === 'string' && existing.role !== '' && !roleMatches(existing.role, role)) {
          throw new Error(`delegate_task: task "${attachId}" already belongs to role "${existing.role}"; delegate it to that role or open a new task`)
        }
        // E-W4: AN ATTACH ADDS A REFERENCE, IT IS NOT A REWRITE. The row's title, objective and
        // acceptance stay the row's: the call's own words are the brief's context, not a new
        // contract, and an attach cannot silently respecify work another row was accepted
        // against. Scope and constraints may still be stated by the call, and the two gates read
        // what is actually about to be written.
        const contract = {
          ...(Array.isArray(args.scope) && args.scope.length > 0 ? { scope: args.scope } : {}),
          ...(Array.isArray(args.nonScope) && args.nonScope.length > 0 ? { nonScope: args.nonScope } : {}),
          ...(Array.isArray(args.constraints) && args.constraints.length > 0 ? { constraints: args.constraints } : {}),
        }
        // THE TWO GATES READ WHAT IS ABOUT TO BE WRITTEN, not the row it replaces: a call that
        // states its own scope or acceptance is judged on that statement.
        refuseScopeCollision(Array.isArray(contract.scope) ? contract.scope : existing.scope, existing.id)
        // THE ORACLE GATE READS THE ROW OR THE CALL'S ACCEPTANCE (REQ-012 / EX-2). An attach to a
        // row with no oracle, no acceptance and no criteria is refused exactly like a new task.
        const attachedOracleGap = oracleRefusal(args, {
          acceptance: Array.isArray(existing.acceptance) ? existing.acceptance : [],
          criteria: Array.isArray(existing.criteria) ? existing.criteria : [],
        })
        if (attachedOracleGap !== null) return attachedOracleGap
        const updated = taskboard.update(taskCwd, {
          id: existing.id,
          expectedRevision: existing.revision,
          chatId,
          patch: {
            status: 'active',
            role,
            preset,
            priority: args.priority,
            // open -> active is refused by the ledger without an owner; the role is the
            // owner until linkChild replaces it with the child session.
            owner: { kind: 'agent', label: role },
            ...contract,
          },
        })
        if (updated?.ok !== true) {
          const code = typeof updated?.code === 'string' && updated.code !== '' ? updated.code : 'taskboard_refused'
          // THE BOARD'S OWN REASON IS THE ANSWER. A refusal that names no row - dependency_open
          // names the task the new one waits for - is handed to the root as the board wrote it,
          // so the next step (wait for that task, or close it) is visible without a second read.
          const reason = typeof updated?.message === 'string' && updated.message !== '' ? ` ${updated.message}` : ''
          noteRefusal(taskboard, taskCwd, existing.id, code)
          return { ok: false, code, message: `delegate_task: the taskboard refused to attach task "${attachId}" (${code}); no child was started. The task was left untouched or blocked with that code.${reason}` }
        }
        task = updated.task
      } else {
        refuseScopeCollision(args.scope, '')
        // A CONTRACT THAT CANNOT BE SENT WHOLE IS REFUSED BEFORE A ROW EXISTS. The row is the
        // only source of the brief, so preview it from the same fields the create would store;
        // a refusal leaves no task row and no child.
        const preview = {
          id: 'PLAN-preview',
          title: args.title,
          role,
          objective: typeof args.objective === 'string' ? args.objective : '',
          scope: Array.isArray(args.scope) ? args.scope : [],
          nonScope: Array.isArray(args.nonScope) ? args.nonScope : [],
          acceptance: (Array.isArray(args.acceptance) ? args.acceptance : []).map((entry) => (typeof entry === 'string' ? { text: entry } : entry)),
          verification: args.verification,
          criteria: Array.isArray(args.criteria) ? args.criteria : [],
          constraints: Array.isArray(args.constraints) ? args.constraints : [],
        }
        const tooLong = briefLimitRefusal(preview, args, maxBriefChars)
        if (tooLong !== null) return tooLong
        task = taskboard.create(taskCwd, {
          title: args.title,
          role,
          preset,
          objective: args.objective,
          scope: args.scope,
          nonScope: args.nonScope,
          acceptance: args.acceptance,
          ...(typeof args.verification === 'string' && args.verification !== '' ? { verification: args.verification } : {}),
          ...(Array.isArray(args.criteria) ? { criteria: args.criteria } : {}),
          ...(Array.isArray(args.constraints) ? { constraints: args.constraints } : {}),
          parentId: args.parentTaskId,
          parentSessionId: parent.id,
          chatId,
          priority: args.priority,
          ...(typeof args.causeId === 'string' && args.causeId.trim() !== '' ? { causeId: args.causeId.trim() } : {}),
          ...(typeof args.class === 'string' ? { class: args.class } : {}),
          ...(typeof args.changeClass === 'string' ? { changeClass: args.changeClass } : {}),
          ...(typeof args.severity === 'string' ? { severity: args.severity } : {}),
          ...(args.classBy !== null && typeof args.classBy === 'object' ? { classBy: args.classBy } : {}),
          // THE BASIS OF THE TASK. The board refuses a row that implements no requirement and
          // is not a justified chore (`req_required`), and delegate_task used to pass neither
          // a requirement nor a chore reason: a review of existing code could not be
          // delegated at all, and the refusal read like a full board. The rule stays the
          // board's; this call now carries what the root stated.
          reqIds: Array.isArray(args.reqIds) ? args.reqIds : [],
          reqId: typeof args.reqId === 'string' ? args.reqId : '',
          chore: args.chore === true,
          choreReason: typeof args.choreReason === 'string' ? args.choreReason : '',
          // The task is created before the child exists: it is open, not active. linkChild
          // moves it when the child is really running.
          status: 'open',
        }, 'orchestrator')
        // A REFUSED CREATE HAS NO ROW. `board_full` (the cap) used to fall through to a
        // brief and a child for a task that does not exist - the whole delegation ran
        // against `undefined`. The refusal is the result; nothing is spawned.
        if (task?.ok === false || typeof task?.id !== 'string') {
          const code = typeof task?.code === 'string' && task.code !== '' ? task.code : 'taskboard_refused'
          // THE BOARD'S OWN REASON IS THE ANSWER. This sentence used to blame the row cap for
          // every refusal, so a `req_required` refusal sent the root hunting for a row to
          // free while the board was not full. The board's message names the missing basis;
          // only the cap adds the advice about freeing a row.
          const reason = typeof task?.message === 'string' && task.message !== '' ? ` ${task.message}` : ''
          const advice = code === 'board_full'
            ? ' Free a row (task_close / task_cancel) or delegate onto an existing task with taskId.'
            : ''
          return { ok: false, code, message: `delegate_task: the taskboard refused to create the task (${code}); no child was started.${reason}${advice}` }
        }
      }
  return { __seam: true, analysisGate, analysisService, attachId, chatId, childCwd, childRoute, knownAgent, parent, preset, premiseReview, role, task, taskCwd, taskboard }
}
