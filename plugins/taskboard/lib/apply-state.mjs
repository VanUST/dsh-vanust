import { resolve } from 'node:path'
import { hashOfFile, pathInScope, taskScopePaths, worktreePaths } from './workspace.mjs'
import { CHANGE_CLASSES, describeBlocker, implementerPresetOf, taskId, verificationOf } from './model.mjs'
import { measureBudget as taskBudget } from './budget.mjs'
export function createApplyState(fields) {
  const { config, coreOf, createService, ctx, flushViews, logger, mirrorCheck, mirrorQueue, mirrorResults, rootOf, scheduleMirror } = fields
  /**
   * THE JOURNAL AS A READ-ONLY SOURCE FOR THE BOARD'S LOAD PASS (CT-RESTORE). The board is a view
   * of the journal; when its own file lost the row, the load pass brings the open TASK back.
   * `journalTasks` lists one summary row per TASK - enough to pick the open ones and to skip the
   * closed - and `journalTask` reads the fields the board row needs (the objective body, scope,
   * acceptance, steps, result). A TASK with no `boardId` was never on a board, and a done or
   * cancelled one is closed by its own status: neither is restorable. Nothing here writes.
   */
  const stateOf = (cwd) => {
    const core = coreOf()
    if (core === undefined || core === null) return undefined
    const state = typeof core.open === 'function' ? core.open(cwd) : core
    return state === null || state === undefined ? undefined : state
  }
  const journalTasks = async (cwd) => {
    const state = stateOf(cwd)
    if (state === undefined || typeof state.list !== 'function') return []
    const listed = await state.list('task')
    return Array.isArray(listed?.rows) ? listed.rows : []
  }
  const journalTask = async (cwd, id) => {
    const state = stateOf(cwd)
    if (state === undefined || typeof state.get !== 'function') return null
    try {
      const record = await state.get(id)
      if (record === null || record === undefined || record.ok === false) return null
      const frontmatter = record.frontmatter
      if (frontmatter === null || typeof frontmatter !== 'object') return null
      return { frontmatter, body: typeof record.body === 'string' ? record.body : '' }
    } catch {
      return null
    }
  }
  const service = createService(config, ctx.logger, {
    rootOf,
    /**
     * FR8: the waiver trail. A gate that accepted an explicit waiver writes the code, the
     * reason and the human into the state journal; without a core the waive is a no-op.
     */
    waive(cwd, code, waiver, meta = {}) {
      const core = coreOf()
      if (core === undefined || core === null) return
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state === null || state === undefined || typeof state.journal !== 'function') return
      Promise.resolve(state.journal({ code, reason: String(waiver?.reason ?? ''), by: 'human', ...meta })).catch(() => {})
    },
    /**
     * THE OWNER'S TRAIL. `owner-status` is the one write the lifecycle does not gate, so it is
     * the one write that always leaves a journal record: code, from, to, reason, board id and
     * the TASK id. Awaitable on purpose - the command reports success only after the record is
     * on disk. Without a state core this is a no-op (the board still has its own timeline).
     */
    recordOwnerStatus(cwd, event) {
      const core = coreOf()
      if (core === undefined || core === null) return undefined
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state === null || state === undefined || typeof state.journal !== 'function') return undefined
      return state.journal({ code: 'owner_status_override', by: 'human', ...event })
    },
    /** Write one architect review or reply into the common state journal. */
    recordReview(cwd, event) {
      const core = coreOf()
      if (core === undefined || core === null) return { ok: false, code: 'review_journal_unavailable' }
      const state = typeof core.open === 'function' ? core.open(cwd) : core
      if (state === null || state === undefined || typeof state.recordReview !== 'function') return { ok: false, code: 'review_journal_unavailable' }
      return Promise.resolve(state.recordReview(event))
    },
    /**
     * THE CLASS AT CLOSE comes from the same classifier the delegation used; the optional
     * service keeps the board free of a second list of contract/data paths.
     *
     * WHAT IS MEASURED IS THIS ROW'S WORK, NOT THE WORKTREE. The diff against `baseCommit` is
     * narrowed to files inside the declared scope; when the row recorded a baseline, the files
     * whose bytes differ from it are the only ones the row changed, so an out-of-scope edit of
     * this row still raises the class while a file that was already dirty when the row started
     * (another task's work) is ignored. Without a baseline - a very dirty tree drops it past the
     * cap - only the scope can attribute a file: in-scope changes set the class, anything outside
     * cannot raise it, and the row still cannot claim L0 after changing something. An empty scope
     * is a NAMED outcome (`scope_required`), never a silent L2 read off the whole tree.
     */
    classifyChange(task, cwd) {
      try {
        const provider = ctx.get('changeClass')
        if (provider === undefined || provider === null || typeof provider.classify !== 'function') return undefined
        const base = typeof task?.baseCommit === 'string' ? task.baseCommit : ''
        // No recorded base, or git cannot answer: the claimed scope is the fallback and its
        // source is reported, so the refusal says how it was measured.
        const fromScope = () => ({ class: provider.classify({ scope: task?.scope, files: task?.scope }), source: 'scope', baseCommit: base || null, files: Array.isArray(task?.scope) ? task.scope : [] })
        if (base === '') return fromScope()
        const paths = worktreePaths(cwd, base)
        if (paths === null) return fromScope()
        const baseline = task?.baseline !== null && typeof task?.baseline === 'object' ? task.baseline : null
        // THE FILES THIS ROW CHANGED. With a baseline that is every file whose bytes moved since
        // the row started; without one no file can be attributed beyond the declared scope.
        const changed = baseline === null
          ? null
          : paths.filter((path) => !Object.prototype.hasOwnProperty.call(baseline, path) || hashOfFile(cwd, path) !== baseline[path])
        const own = taskScopePaths(task?.scope)
        if (own.length === 0) {
          // AN EMPTY SCOPE IS A NAMED RESULT, NEVER A WHOLE-TREE L2. A baseline attributes the
          // work, so those files are measured and the missing scope is named; with no baseline
          // nothing can be attributed, and a dirty tree is refused by name instead of being read
          // as if every changed file were this row's (the false L2 this task exists to remove).
          if (changed !== null) {
            return {
              class: changed.length > 0 ? provider.classify({ files: changed }) : 'L0',
              source: 'scope-empty',
              baseCommit: base,
              files: changed,
              ignored: paths.length - changed.length,
            }
          }
          if (paths.length === 0) {
            return { class: 'L0', source: 'scope-empty', baseCommit: base, files: [], ignored: 0 }
          }
          return {
            class: 'L1',
            source: 'scope-empty',
            baseCommit: base,
            files: [],
            ignored: paths.length,
            refusal: {
              ok: false,
              code: 'scope_required',
              message: `task "${task.id}" names no path in its scope and the worktree differs from ${base.slice(0, 12)}; the board will not guess which changed files are the task's. Declare the scope (task_update scope) so the class is measured over the task's own files.`,
            },
          }
        }
        if (changed === null) {
          // ONLY THE SCOPE CAN ATTRIBUTE FILES. The baseline was dropped (the dirty tree was
          // past its cap), so files outside the scope are foreign: they cannot turn this row
          // into L2, but a row that changed anything cannot claim L0 either.
          const scoped = paths.filter((path) => own.some((entry) => pathInScope(path, entry)))
          const measured = scoped.length > 0 ? provider.classify({ files: scoped }) : 'L0'
          const actual = measured === 'L0' && paths.length > scoped.length ? 'L1' : measured
          return { class: actual, source: 'git-base', baseCommit: base, files: scoped, ignored: paths.length - scoped.length }
        }
        // THE BASELINE ATTRIBUTES. In-scope files set the class; a file this row changed OUTSIDE
        // its scope still raises it - writing outside the declared scope is not a lighter change
        // - while files that were already dirty stay out of the measure.
        const scoped = changed.filter((path) => own.some((entry) => pathInScope(path, entry)))
        const outside = changed.filter((path) => !own.some((entry) => pathInScope(path, entry)))
        // B2: the class is measured by changed ∩ the task's scope. A file outside the scope is not
        // this task's change; the scope still gates it elsewhere and the count is reported.
        const actual = scoped.length > 0 ? provider.classify({ files: scoped }) : 'L0'
        return { class: actual, source: 'git-baseline', baseCommit: base, files: changed, ignored: paths.length - changed.length, outside: outside.length }
      } catch {
        return undefined
      }
    },
    measureBudget(task, cwd) { return taskBudget(task, cwd) },
    mirror: scheduleMirror,
    mirrorActive: () => coreOf() !== undefined,
    // The register check rides the board's own load path, once per workspace and process.
    onLoad: (cwd) => {
      mirrorCheck(cwd).catch((error) => {
        ctx.logger?.warn?.(`taskboard: the startup register check failed: ${error instanceof Error ? error.message : String(error)}`)
      })
    },
    // The load-time restore reads the journal through these; the board never writes it.
    journalTasks,
    journalTask,
    /**
     * WHAT THE RUNTIME HOLDS, per linked child: `'running'`, `'idle'`, `'gone'`, or `undefined`
     * when it cannot answer.
     *
     * `agents.get` is the loaded-session registry of THIS process and `agents.list()` is its
     * roster; a child in neither is not working here - it died with its process or the Host
     * restarted, and no `subagent/end` will ever arrive for it. Without a roster the absence
     * proves nothing (a minimal or fake registry answers only for the ids it holds), so the
     * answer is `undefined` and the caller stays fail-closed.
     */
    childLiveness(childId) {
      if (typeof childId !== 'string' || childId === '') return undefined
      try {
        const agents = ctx.get('agents')
        if (agents === undefined || agents === null || typeof agents.get !== 'function') return undefined
        const agent = agents.get(childId)
        if (agent !== undefined && agent !== null) return agent.status === 'running' ? 'running' : 'idle'
        if (typeof agents.list !== 'function') return undefined
        const roster = agents.list()
        if (!Array.isArray(roster)) return undefined
        return roster.some((entry) => entry?.id === childId) ? 'idle' : 'gone'
      } catch {
        return undefined
      }
    },
    // The task list says who is working NOW; a task can stay `active` long after its child
    // stopped, so the status alone cannot answer it. `agents.list()`/`get()` is the runtime's
    // live view; an absent service leaves the fields out instead of guessing.
    liveSession(childId) {
      try {
        const agent = ctx.get('agents')?.get(childId)
        return agent === undefined ? false : agent.status === 'running'
      } catch {
        return undefined
      }
    },
    // WHEN THE SESSION WAS CREATED, from the runtime's own header (createdAt, epoch ms). A
    // role session outlives one task, so this is not the run's start: the link-time startedAt
    // is. A session the runtime no longer holds answers undefined and the board keeps what the
    // link captured.
    sessionStartedAt(childId) {
      try {
        const createdAt = ctx.get('agents')?.get(childId)?.session?.header?.createdAt
        return Number.isSafeInteger(createdAt) && createdAt >= 0 ? new Date(createdAt).toISOString() : undefined
      } catch {
        return undefined
      }
    },
    interrupt(childId, parentSessionId) {
      const subagents = ctx.get('subagents')
      if (subagents === undefined || typeof subagents.interrupt !== 'function') throw new Error('subagent service is unavailable')
      if (typeof parentSessionId !== 'string' || parentSessionId === '') throw new Error('no parent session to authorize the interrupt')
      const agents = ctx.get('agents')
      let parent = agents?.get(parentSessionId)
      // A legacy task may not know its parent, and the human panel can act from another chat.
      // The child's live session knows its direct creator, so use that exact agent when the
      // recorded address does not resolve. This is still an agent in the child's ancestry; the
      // chat check above already decided whether this caller may act on the task.
      if (parent === undefined) {
        const actualParentId = agents?.get(childId)?.session?.header?.parentSession
        if (typeof actualParentId === 'string' && actualParentId !== '') parent = agents?.get(actualParentId)
      }
      // THE RUNTIME'S AUTHORITY IS A TAGGED UNION, NOT AN AGENT OBJECT. DSH 0.2.1-rc.2
      // admits {kind:'ancestor', agent} for a live agent in the target's ancestry and
      // {kind:'user', parentSessionId} for the human/client path. Passing the Agent itself
      // made every live child UNAUTHORIZED, so cancel/pause/close always returned
      // interrupt_failed - measured by scripts/taskboard-close-stop-proof.mjs.
      subagents.interrupt(childId, parent === undefined
        ? { kind: 'user', parentSessionId }
        : { kind: 'ancestor', agent: parent })
    },
    /**
     * The case gate, when the test-cases plugin is mounted.
     *
     * The service is looked up on every close instead of injected: a profile without the row
     * keeps the legacy behaviour, and a case library that cannot be read fails CLOSED (a gate
     * that cannot see its evidence must not answer "green").
     *
     * THE IMPLEMENTER'S PRESET TRAVELS WITH THE QUESTION. Independence is a comparison: the
     * author of the acceptance case and the session that ran it must not be the preset that did
     * the work. That preset is a property of THIS row (`preset`, or the orchestrator for an
     * inline task), so the taskboard reads it and hands it over instead of letting the case
     * library guess from the closing session. A row with a role and no recorded preset leaves it
     * unknown, and the case gate then refuses: an unknown implementer is not an independent one.
     */
    beforeClose(cwd, id, closing) {
      let cases
      try {
        cases = ctx.get('cases')
      } catch {
        cases = undefined
      }
      if (cases === undefined || cases === null || typeof cases.gateForTask !== 'function') return undefined
      let implementerPreset
      let caseIds
      let caseAuthorOnly = false
      let verification = ''
      let criteria = []
      try {
        // THE ROW AS IT WILL BE WRITTEN, when the caller hands it over: a close may carry its own
        // corrections (criteria, level), and the gate must count the corrected row, not the one
        // still on disk.
        const task = closing !== undefined && closing !== null ? closing : service.get(cwd, id)
        // A task that does not exist is not this gate's refusal to make: the close reports
        // `not_found` itself, with the board as the evidence.
        if (task === undefined || task === null) return undefined
        // P2: the level decides whether a case is evidence at all. `proof` and `case` close on
        // the owner's own proof, and no case is owed; `independent` counts criteria coverage.
        // A row without a level keeps the pre-P2 behaviour (the case gate decides), so an old
        // board and an old library read exactly as they did.
        verification = verificationOf(task.verification)
        criteria = Array.isArray(task.criteria) ? task.criteria : []
        if (verification === 'proof' || verification === 'case') return undefined
        implementerPreset = implementerPresetOf(task) || undefined
        // THE ROW OWNS THE LINK. An array (even an empty one) is passed as the truth about which
        // cases this task owes; an absent field is a row written before the link existed, and the
        // case library falls back to its scan by linkedTaskId.
        if (Array.isArray(task.caseIds)) caseIds = task.caseIds
        // The narrow case-author exception: every scope path is a case-library path. A product
        // file anywhere keeps the ordinary independence rule.
        const scopePaths = taskScopePaths(task.scope)
        caseAuthorOnly = scopePaths.length > 0 && scopePaths.every((path) => path === 'docs/cases' || path.startsWith('docs/cases/'))
      } catch {
        implementerPreset = undefined
        caseIds = undefined
      }
      let gate
      try {
        gate = cases.gateForTask(cwd, id, {
          implementerPreset,
          ...(caseIds === undefined ? {} : { caseIds }),
          ...(verification === '' ? {} : { verification }),
          ...(criteria.length === 0 ? {} : { criteria }),
          ...(caseAuthorOnly ? { caseAuthorOnly: true } : {}),
        })
      } catch (error) {
        return { ok: false, code: 'cases_unreadable', message: `the case library could not be read: ${error?.message ?? error}` }
      }
      if (gate === undefined || gate === null || gate.ok !== false) return undefined
      // AN UNREADABLE FILE IS REFUSED BY NAME. The case library reports it instead of dropping it
      // (a deleted requirement must not look like a satisfied one), and the close says which file
      // and why, because "cases not green" over a file nobody can read is not actionable.
      const broken = Array.isArray(gate.errors) ? gate.errors : []
      if (broken.length > 0) {
        const files = broken.map((entry) => `${entry.id} (${entry.code})`)
        return {
          ok: false,
          code: 'cases_unreadable',
          message: `the case library holds case file(s) that cannot be read: ${files.join(', ')}; a file that cannot be read cannot be judged, so the task cannot be accepted`,
          blockers: Array.isArray(gate.blockers) ? gate.blockers : [],
          errors: broken,
          evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
        }
      }
      // P2: a level that demands criteria coverage is refused as a CONTRACT problem, not as a
      // case problem: the message names the criterion and the file the owner must record or fix.
      if (gate.code === 'CRITERIA_UNCOVERED' || gate.code === 'CRITERIA_REQUIRED') {
        return {
          ok: false,
          code: gate.code,
          message: gate.message,
          ...(Array.isArray(gate.coverage) ? { coverage: gate.coverage } : {}),
          blockers: Array.isArray(gate.blockers) ? gate.blockers : [],
          evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
        }
      }
      const names = Array.isArray(gate.blockers) ? gate.blockers.map(describeBlocker) : []
      return {
        ok: false,
        code: 'cases_not_green',
        message: `linked automated acceptance case(s) are not acceptable evidence: ${names.join('; ') || 'unknown'}; a case closes a task only when the run measured it, another preset wrote and ran it, and its test file still matches`,
        blockers: gate.blockers,
        evidence: Array.isArray(gate.evidence) ? gate.evidence : [],
      }
    },
    /**
     * B2: the requirement statuses a close needs to know whether needs_run applies (a deferred
     * or otherwise closed requirement owes no run). Read through the analysis service, the owner
     * of the record; a composition without it returns undefined and keeps the old gate.
     */
    requirementStatuses(cwd, ids) {
      let analysis
      try {
        analysis = ctx.get('analysis')
      } catch {
        analysis = undefined
      }
      if (analysis === undefined || analysis === null || typeof analysis.list !== 'function' || typeof analysis.read !== 'function') return undefined
      const wanted = new Set((Array.isArray(ids) ? ids : []).filter((id) => typeof id === 'string' && id !== ''))
      if (wanted.size === 0) return {}
      const statuses = {}
      try {
        const listed = analysis.list(cwd)
        for (const row of Array.isArray(listed?.records) ? listed.records : []) {
          if (row?.ok === false || typeof row?.id !== 'string') continue
          const read = analysis.read(cwd, { initiative: row.id })
          if (read?.ok !== true || read.record === null || typeof read.record !== 'object') continue
          for (const requirement of Array.isArray(read.record.requirements) ? read.record.requirements : []) {
            if (wanted.has(requirement?.id)) statuses[requirement.id] = requirement.status
          }
        }
      } catch {
        return undefined
      }
      return statuses
    },
    /**
     * The accepted run references travel to the Analysis Record, the ONE writer of
     * `trace[].tasks[].evidence` (ARCH-EVIDENCE-1). The board never writes that field itself
     * and never turns text into evidence. Without the analysis row this is a no-op, so a
     * composition that keeps board-only tasks behaves exactly as before.
     */
    recordEvidence(cwd, { taskId, runs, dryRun, implementerPreset } = {}) {
      let analysis
      try {
        analysis = ctx.get('analysis')
      } catch {
        analysis = undefined
      }
      if (analysis === undefined || analysis === null || typeof analysis.recordEvidence !== 'function') return undefined
      try {
        return analysis.recordEvidence(cwd, { taskId, runs, ...(typeof implementerPreset === 'string' && implementerPreset !== '' ? { implementerPreset } : {}), ...(dryRun === true ? { dryRun: true } : {}) })
      } catch (error) {
        return { ok: false, code: 'evidence_unreadable', message: `the Analysis Record could not be read: ${error instanceof Error ? error.message : String(error)}` }
      }
    },
  })
  /**
   * The analysis side of the same drain: a close that PROVED a requirement schedules the REQ
   * mirror (state/req + views) right after the trace write. Awaiting it here is what lets the
   * close tool answer only when the register row matches the record.
   */
  const flushAnalysis = async (cwd) => {
    let analysis
    try {
      analysis = ctx.get('analysis')
    } catch {
      analysis = undefined
    }
    if (analysis === undefined || analysis === null || typeof analysis.whenMirrored !== 'function') return undefined
    return analysis.whenMirrored(cwd)
  }
  service.flushMirror = async (cwd, options = {}) => {
    await (mirrorQueue.get(cwd) ?? Promise.resolve())
    // THE REGISTER ROW IS PART OF THE CLOSE. The analysis mirror runs after the trace write;
    // draining it here means a caller that awaits flushMirror sees the REQ status the record
    // just proved, not the one from before the close.
    try {
      await flushAnalysis(cwd)
    } catch (error) {
      ctx.logger?.warn?.(`taskboard: the analysis mirror drain failed: ${error instanceof Error ? error.message : String(error)}`)
    }
    // The default keeps the old contract: a caller that drained the mirror sees the projections
    // of its own write. The model tools pass `views: false` and let the coalescer decide.
    if (options.views !== false) await flushViews(cwd)
    return mirrorResults.get(cwd) ?? null
  }
  const board = ctx.provide('taskboard', service)
  ctx.effect(() => board)
  ctx.on('subagent/end', (info) => {
    try {
      service.childEnded(info?.id, info)
    } catch (error) {
      ctx.logger.warn(`taskboard: could not settle child ${info?.id}: ${error.message}`)
    }
  })

  const out = (value) => ({
    schema: { type: 'json' },
    render: (_args, result) => [{ type: 'text', text: JSON.stringify(result) }],
  })

  /**
   * The `scope` a write tool may honour. Only a ROOT session may widen a write to another
   * chat's task: the workspace ledger is shared, but a child must never edit outside the
   * chat it works in. The refusal is a named code so the model can correct itself.
   */
  const workspaceScope = (args, exec) => {
    if (args?.scope !== 'workspace') return {}
    const id = typeof exec?.agent?.id === 'string' ? exec.agent.id : ''
    const root = typeof rootOf === 'function' && id !== '' ? rootOf(id) : id
    if (id !== '' && root !== '' && root !== id) {
      return { refused: { ok: false, code: 'workspace_scope_child', message: 'a child session cannot write outside its own chat; ask the orchestrator to record this' } }
    }
    return { scope: 'workspace' }
  }

  return { board, flushAnalysis, journalTask, journalTasks, out, service, stateOf, workspaceScope }
}
