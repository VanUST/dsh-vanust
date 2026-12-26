import { briefLimitRefusal, renderBrief } from './orch-brief.mjs'
import { renderCarryForward } from './orch-roles.mjs'
import { canReuseAgent, reuseNoteFor, routeOfSelection } from './orch-route.mjs'
import { preemptActiveWork } from './orch-policy.mjs'
import { noteRefusal } from './orch-route.mjs'
import { activationSpec } from '../harness-seam.mjs'

export async function delegatePhaseC(fields) {
  const { args, exec, ctx, provider, childProvider, childModel, maxBriefChars, analysisGate, analysisService, attachId, chatId, childCwd, childRoute, knownAgent, parent, preset, premiseReview, role, task, taskCwd, taskboard } = fields

      const subagentProvider = ctx.subagents.getProvider(provider)
      if (subagentProvider === undefined) {
        taskboard.update(taskCwd, {
          id: task.id,
          expectedRevision: task.revision,
          chatId,
          patch: { status: 'blocked', reason: `subagent provider "${provider}" is not registered`, result: { risks: [`subagent provider "${provider}" is not registered`] } },
        })
        throw new Error(`delegate_task: subagent provider "${provider}" is not registered`)
      }
      // Without preset support the child inherits the orchestrator's composition - no
      // shell, no write tool - and the task fails after the brief promised work. Refuse
      // before a child exists, for the same reason the provider check is here.
      if (subagentProvider.capabilities?.agentPreset !== true) {
        taskboard.update(taskCwd, {
          id: task.id,
          expectedRevision: task.revision,
          chatId,
          patch: { status: 'blocked', reason: `subagent provider "${provider}" cannot select the "${preset}" preset`, result: { risks: [`subagent provider "${provider}" cannot select the "${preset}" preset`] } },
        })
        throw new Error(`delegate_task: subagent provider "${provider}" cannot select a preset, so the child would inherit the orchestrator tool set; use a provider that supports agentPreset`)
      }

      // AN INCIDENT PREEMPTS THE ACTIVE WORK AFTER THE ROW EXISTS, and the pause writes the
      // checkpoint the interrupted child resumes from. No new start path: pause interrupts the
      // linked child through the same runtime, and resume is a new turn on the durable session.
      const preempted = args.class === 'incident'
        ? preemptActiveWork(taskboard, taskCwd, { chatId, parentSessionId: parent.id, incidentId: task.id })
        : []

      // THE TASK IS TRACED BEFORE THE CHILD EXISTS. The Analysis Record is the only trace
      // store (the taskboard stays a lifecycle ledger), so the delegating path writes the
      // task id onto each named requirement. A refused trace blocks the task and returns;
      // a child must never work for a requirement the record does not know about.
      let analysisLink
      if (analysisGate?.analysisRequired === true) {
        const requirementIds = (analysisGate.requirements ?? []).map((requirement) => requirement.id)
        const linked = analysisService.linkTask(taskCwd, {
          initiative: analysisGate.initiative,
          requirementIds,
          taskId: task.id,
          role,
          expectedRev: analysisGate.rev,
        })
        if (linked?.ok !== true) {
          const code = typeof linked?.code === 'string' && linked.code !== '' ? linked.code : 'analysis_conflict'
          try {
            const current = taskboard.get(taskCwd, task.id)
            taskboard.update(taskCwd, {
              id: task.id,
              expectedRevision: current?.revision ?? task.revision,
              chatId,
              patch: { status: 'blocked', reason: `analysis trace refused: ${code}`, result: { risks: [`analysis trace refused: ${code}`] } },
            })
          } catch {
            // The task update is best-effort; the refusal below is the answer.
          }
          return {
            ok: false,
            code,
            message: `delegate_task: the Analysis Record "${analysisGate.initiative}" refused the task trace (${code}); no child was started. Update the trace with analysis_upsert and try again.`,
          }
        }
        analysisLink = linked
      }

      // A CONTRACT THAT CANNOT BE SENT WHOLE IS REFUSED, NOT SHORTENED. The child would otherwise
      // judge fewer criteria than the row states; the searchable code is `brief_too_long`.
      const tooLong = briefLimitRefusal(task, args, maxBriefChars)
      if (tooLong !== null) return { ...tooLong, taskId: task.id }
      const brief = renderBrief(task, args, maxBriefChars)
      const roleBrief = `You are the persistent ${role} specialist for this workspace. Responsibility: ${typeof args.roleDescription === 'string' && args.roleDescription.trim() !== '' ? args.roleDescription.trim() : role}. Your tool set is the ${preset} preset: if the work needs something that is not in it, stop and report that instead of improvising around it. Stay in this role across every task you receive; do not spawn subagents. Each new message is a separate task brief. Use task_note/task_get for the task you are handling; the orchestrator owns acceptance.`
      const agentOptions = subagentProvider.capabilities?.agentOptions === true
        ? { provider: childRoute.provider, model: childRoute.model, reasoningEffort: typeof childRoute.reasoningEffort === 'string' && childRoute.reasoningEffort !== '' ? childRoute.reasoningEffort : 'high' }
        : undefined
      if (agentOptions === undefined && (childRoute.provider !== childProvider || childRoute.model !== childModel)) {
        throw new Error(`delegate_task: subagent provider "${provider}" does not accept a model override; omit provider/model to use its own route`)
      }
      // A role's existing session is reusable only when it was created with the same tool
      // set. An older row predates the role presets (or was created under another one), and
      // reusing it would run this brief on a composition the brief does not describe: the
      // 2026-11-10 probe caught a "research" brief landing in a cordis session with a shell
      // and a write tool. Re-create instead, and say why.
      // The task id is what makes a row busy: the same task resumes its own session, another
      // task needs a fresh one. One rule, inside canReuseAgent/reuseNoteFor, never here.
      let childId = canReuseAgent(knownAgent, preset, task.id) ? knownAgent.sessionId : ''
      let reused = false
      let reuseNote = reuseNoteFor(knownAgent, role, preset, task.id)
      let childBrief = brief
      try {
        exec.signal.throwIfAborted()
        // Leave the intent on the timeline BEFORE the child starts. A delegation that dies
        // between creation and spawn used to leave a task that said only "Created" - the
        // signature measured in ~/tasks/3d on 2026-10-30, which reads like work in progress.
        try {
          const noted = taskboard.note(taskCwd, { id: task.id, chatId, text: `Delegating to ${role}${attachId === '' ? '' : ' (attached task)'}` })
          // THE FIRST WRITE PROVES THE ROW IS OURS. A note refused with `other_chat` or
          // `not_found` means the link would be refused moments later, after a child already
          // exists; stopping here is the only point where "no child" can still be true.
          if (noted?.ok === false) {
            const code = typeof noted.code === 'string' && noted.code !== '' ? noted.code : 'taskboard_refused'
            noteRefusal(taskboard, taskCwd, task.id, code)
            return { ok: false, code, message: `delegate_task: the taskboard refused the delegation note on task "${task.id}" (${code}); no child was started. Open a task in this chat instead.` }
          }
        } catch {
          // A diagnostic note is never control flow.
        }
        if (typeof childId === 'string' && childId !== '') {
          if (preset === 'architect') {
            // A STORED ARCHITECT SESSION MAY STILL RUN THE OLD DEEPSEEK SELECTION. Choose the
            // owner route before the brief reaches it; if the session cannot be switched,
            // refuse instead of continuing the work on the wrong model.
            const live = ctx.get?.('agents')?.get?.(childId)
            // A sleeping session has no live Agent yet: the message wakes it and role-model
            // selects Astra on agent/created before the first request. A live session without
            // select, or a failed select, is a named refusal before the brief is delivered.
            if (live !== undefined && live !== null) {
              if (typeof live.model?.select !== 'function') {
                return { ok: false, code: 'architect_unavailable', message: `delegate_task: architect_unavailable - the permanent architect session ${childId} cannot select its owner route ${childRoute.provider}/${childRoute.model}/${childRoute.reasoningEffort ?? 'xhigh'}; no brief was delivered` }
              }
              try {
                live.model.select({ provider: childRoute.provider, model: childRoute.model, reasoningEffort: typeof childRoute.reasoningEffort === 'string' && childRoute.reasoningEffort !== '' ? childRoute.reasoningEffort : 'xhigh' })
              } catch (error) {
                return { ok: false, code: 'architect_unavailable', message: `delegate_task: architect_unavailable - the permanent architect session ${childId} could not select ${childRoute.provider}/${childRoute.model}/${childRoute.reasoningEffort ?? 'xhigh'}: ${error instanceof Error ? error.message : String(error)}; no brief was delivered` }
              }
            }
          }
          try {
            await ctx.subagents.sendMessage(parent, childId, [{ type: 'text', text: brief }], { signal: exec.signal })
            reused = true
            taskboard.touchAgent(taskCwd, { sessionId: childId, status: 'active', taskId: task.id })
          } catch (error) {
            // A specialist session belongs to the chat that created it: the subagent runtime
            // only delivers to a direct child, so a role's earlier session is unreachable from
            // here. Report it instead of calling the role asleep, and carry its results in.
            reuseNote = error instanceof Error ? error.message : String(error)
            childId = undefined
          }
        }
        if (!reused) {
          let carryForward = ''
          if (knownAgent !== undefined) {
            try {
              // The role's history is cross-chat on purpose: carry-forward must show what
              // this specialist did in earlier chats, which is exactly what a chat board hides.
              carryForward = renderCarryForward(taskboard.list(taskCwd, { all: true }), role)
            } catch {
              carryForward = ''
            }
          }
          childBrief = carryForward === '' ? brief : renderBrief(task, args, maxBriefChars, { carryForward })
          // THE FACTS OF THE DELEGATION, NOT THE SPEC SHAPE: harness-seam.mjs builds the
          // activation object both pinned harness contracts read (see that module).
          const activation = await ctx.subagents.startActivation(activationSpec({
            maxDepth: 2,
            role,
            preset,
            prompt: `${roleBrief}\n\n${childBrief}`,
            parent,
            route: provider,
            signal: exec.signal,
            ...(childCwd === taskCwd ? {} : { cwd: childCwd }),
            ...(agentOptions === undefined ? {} : { agentOptions }),
          }))
          childId = activation.childId
          // The ledger is the last word on identity: it refuses a label whose preset is already
          // recorded, and a child started against a row it refused is the orphan this path
          // exists to prevent. forceRole is passed through because the refusal above already
          // decided the switch was deliberate.
          const registered = taskboard.registerAgent(taskCwd, { role, label: role, sessionId: childId, taskId: task.id, chatSessionId: chatId, preset, route: childRoute, force: args.forceRole === true })
          if (registered?.ok === false) {
            try { ctx.subagents.interrupt?.(childId, { kind: 'ancestor', agent: parent }) } catch { /* reported, not hidden */ }
            taskboard.update(taskCwd, {
              id: task.id,
              expectedRevision: taskboard.get(taskCwd, task.id)?.revision ?? task.revision,
              chatId,
              patch: { status: 'blocked', reason: `role "${role}" already runs the ${registered.recorded} composition`, result: { risks: [`role "${role}" is recorded with preset ${registered.recorded}, not ${preset}`] } },
            })
            return { ok: false, code: registered.code ?? 'preset_conflict', message: `delegate_task: the taskboard refused to register role "${role}" with preset "${preset}" (${registered.code ?? 'preset_conflict'}: recorded ${registered.recorded}); the child was interrupted. Delegate under the role that owns this work, or pass forceRole: true.` }
          }
          if (reuseNote !== undefined) {
            try {
              ctx.logger?.warn?.(`delegate_task: role "${role}" re-created in this chat (${reuseNote})`)
            } catch {
              // A logger that cannot log must not fail the delegation.
            }
          }
        }
        const linked = taskboard.linkChild(taskCwd, { id: task.id, sessionId: childId, label: role, role, chatId })
        if (linked?.ok !== true) {
          const code = typeof linked?.code === 'string' && linked.code !== '' ? linked.code : 'taskboard_refused'
          // The child exists but the ledger would not record it. Stop it: a child working for
          // a task that does not know it exists is the orphan this whole path is about.
          try { ctx.subagents.interrupt?.(childId, { kind: 'ancestor', agent: parent }) } catch { /* a child that cannot be stopped is reported, not hidden */ }
          const reason = typeof linked?.message === 'string' && linked.message !== '' ? ` ${linked.message}` : ''
          noteRefusal(taskboard, taskCwd, task.id, code)
          return { ok: false, code, message: `delegate_task: the taskboard refused to link child "${childId}" to task "${task.id}" (${code}); the child was interrupted and no work was started.${reason}` }
        }
        // THE FIRST REQUEST CAN BEAT THE LINK. The listener below sees every header AFTER this
        // point, but `startActivation` has already resumed a child that may have logged its first
        // request before the link existed. The recorded selection is the same fact the header
        // carries (`modelSelection.lastUsed`), so read it once here: a row is never left saying
        // "not measured" about a child that has already asked a model.
        try {
          const childSession = ctx.get?.('agents')?.get?.(childId)?.session
          const selection = ctx.get?.('sessionProjections')?.snapshot?.(childSession, ['modelSelection'])?.values?.modelSelection?.lastUsed
          const measured = routeOfSelection(selection)
          const current = measured === null ? undefined : taskboard.get(taskCwd, task.id)
          if (current !== undefined && current?.route === undefined) {
            taskboard.update(taskCwd, { id: task.id, expectedRevision: current.revision, measured: true, patch: { route: measured } })
          }
        } catch {
          // A composition without the projection service keeps the event path; the next header
          // writes the route, and this read is an optimisation of the first one.
        }
        return {
          ok: true,
          taskId: task.id,
          childId,
          role,
          preset,
          reused,
          title: task.title,
          // E-W4: an attach returns the NEW revision so the next call has its expectedRevision;
          // a create answers with the open row's revision, which is what the board now holds.
          revision: taskboard.get(taskCwd, task.id)?.revision ?? task.revision,
          status: 'active',
          // The route the child was started on and who chose it: 'orchestrator' (an explicit
          // provider/model), 'role-rule' (@cc/dsh-role-model's rule for the preset), 'role-fallback'
          // (the rule's fallback, because the primary's provider has no credential record - with
          // `cause: 'provider-unavailable'`) or 'default' (the configured child route). Recorded
          // in the parent session with the result.
          route: { provider: childRoute.provider, model: childRoute.model, source: childRoute.source, ...(childRoute.cause === undefined ? {} : { cause: childRoute.cause }) },
          ...(analysisGate?.analysisRequired === true
            ? {
                analysisId: analysisGate.initiative,
                requirementIds: (analysisGate.requirements ?? []).map((requirement) => requirement.id),
                analysisClass: analysisGate.class,
                ...(analysisLink?.rev === undefined ? {} : { analysisRev: analysisLink.rev }),
              }
            : {}),
          ...(reuseNote === undefined ? {} : { roleRecreated: true, roleNote: reuseNote, carriedResults: knownAgent !== undefined }),
          ...(premiseReview === null || premiseReview === undefined ? {} : { premiseReview }),
        }
      } catch (error) {
        // The task must not be left saying only "Created". The local revision was taken
        // before the timeline note above, so the compare-and-set below is read fresh; if it
        // still refuses, the reason goes into a note rather than disappearing.
        try {
          const current = taskboard.get(taskCwd, task.id)
          const patched = taskboard.update(taskCwd, {
            id: task.id,
            expectedRevision: current?.revision ?? task.revision,
            chatId,
            patch: { status: 'blocked', reason: `child start failed: ${error.message}`, result: { risks: [`child start failed: ${error.message}`] } },
          })
          taskboard.note(taskCwd, {
            id: task.id,
            chatId,
            text: patched?.ok === true
              ? `Delegation failed and the task was marked blocked: ${error.message}`
              : `Delegation failed; the status could not be set to blocked (${patched?.code ?? 'unknown'}): ${error.message}`,
          })
        } catch {
          // The task update is best-effort; the original failure is the one to report.
        }
        throw error
      }
}
