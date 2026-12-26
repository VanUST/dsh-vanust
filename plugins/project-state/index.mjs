/**
 * PURPOSE
 *   Host row that publishes the project state core as the `ccProjectState` service, and the one
 *   command the owner's own editing goes through. The row registers no MODEL tools: the
 *   REQ/TASK operations are consumers built on this service, and keeping the row tool-free is
 *   what lets it exist before them.
 * INPUTS
 *   Plugin config (stateDir, lock options) and service calls or commands through ccProjectState.
 * OUTPUTS
 *   The ccProjectState service, regenerated projections and /state command results (or state: CODE refusals).
 * KEYWORDS
 *   project state, service, /state command, projections, REQ, TASK, journal
 *
 * SERVICE SHAPE
 *   Every method takes the workspace `cwd` first, because one host row serves every workspace
 *   the UI opens. `open(cwd)` returns the cached core for one workspace, the rest delegate:
 *   create(cwd, kind, input)      get(cwd, id)          list(cwd, kind?)
 *   update(cwd, id, patch)        link(cwd, from, to)   issueId(cwd, kind)
 *   claim(cwd, id, {owner})       release(cwd, id)      complete(cwd, id, patch)
 *   journal(cwd, event)           snapshot(cwd)         replay(cwd)           verify(cwd)
 *   regenerateViews(cwd)
 *   Each returns `{ ok: true, ... }` or `{ ok: false, code, message }`; nothing throws into a
 *   caller's turn.
 *   THE `/state` COMMAND
 *   The Project state panel has an Edit mode, and a panel may not write files: it runs
 *   `/state {"op":"edit", "id":"REQ-001", "expectedRevision":3, "patch":{...}, "release":[...]}`
 *   through the command Remote, exactly the way the Tasks panel reaches `/taskboard`. This row
 *   turns that into `ccProjectState.update` with `origin: "human"`, regenerates the projections
 *   and answers with the same `{kind, text}` shape: a refusal is `state: CODE; message` and
 *   `revision_conflict` carries the revision the file actually holds.
 *
 * CONFIG
 *   `stateDir` — directory name under the workspace (default `state`), kept for a future
 *   migration; `lockTimeoutMs`/`lockStaleMs` are passed through to the core.
 * ACCEPTS: R-PLAN, R-CONTROL
 * PROOF: node --test plugins/project-state/test/state-command.test.mjs
 */

import { createStateService, resolveProjectRoot } from './lib/core.mjs'
import { planRejectUpdate } from './lib/plan-fields.mjs'
import { clipboardDocuments, overviewDocuments } from './lib/docs-handoff.mjs'
import { createRequire } from 'node:module'
// The plugin runs in two layouts: the installed profile resolves @cc/dsh-host-kit as a package,
// a checkout resolves the sibling directory. createRequire returns the ESM namespace
// synchronously, so the call sites and the four frozen functions are unchanged.
const hostKit = (() => {
  const load = createRequire(import.meta.url)
  for (const specifier of ['@cc/dsh-host-kit', '../host-kit/index.mjs']) {
    try {
      return load(specifier)
    } catch (error) {
      if (error?.code !== 'MODULE_NOT_FOUND' && error?.code !== 'ERR_MODULE_NOT_FOUND') throw error
    }
  }
  throw new Error('@cc/dsh-host-kit is not installed next to this plugin')
})()
const { workingDir } = hostKit
export const name = '@cc/dsh-project-state'
/** The row owns no MODEL tool; it needs the command Remote for the panel's one write. */
export const inject = ['commands']
/** A TASK's status is the board's (closeRefusal): return {code,message} or null for a non-TASK edit. */
function taskStatusRefusal(ctx, task, patch) {
  if (typeof patch?.status !== 'string') return null
  if (patch.status !== 'done') {
    return {
      code: 'task_status_board_only',
      message: 'a TASK status is changed by the taskboard, not the state command; use /taskboard task_update (or task_close) so the transition passes the board checks',
    }
  }
  const board = (() => { try { return ctx.get?.('taskboard') } catch { return undefined } })()
  if (typeof board?.closeRefusal !== 'function') {
    return {
      code: 'taskboard_unavailable',
      message: 'the taskboard service is not mounted, so the board close checks cannot run; a TASK is closed by the board, not by the state command',
    }
  }
  const summary = typeof patch.resultSummary === 'string' && patch.resultSummary.trim() !== ''
    ? patch.resultSummary
    : (typeof task.resultSummary === 'string' ? task.resultSummary : '')
  const evidence = Array.isArray(patch.resultEvidence)
    ? patch.resultEvidence
    : (Array.isArray(task.resultEvidence) ? task.resultEvidence : [])
  const code = board.closeRefusal({ status: task.status, result: { summary, evidence } })
  if (typeof code === 'string' && code !== '') {
    const why = code === 'needs_review'
      ? 'a task closes only from review'
      : code === 'needs_result'
        ? 'the task has no result summary; a close needs one (needs_result)'
        : code === 'needs_evidence'
          ? 'the task has no evidence; a close needs at least one item (needs_evidence)'
          : 'the board refuses this close'
    return { code, message: `${why}; the state command cannot close a TASK - use /taskboard task_close so the board performs and checks the transition` }
  }
  return {
    code: 'task_status_board_only',
    message: 'this close would pass the board checks, but a TASK status is changed by the taskboard, not the state command; use /taskboard task_close',
  }
}
/**
 * Publish the service and the command.
 *
 * @param ctx - host context.
 * @param {object} [config] - see CONFIG.
 */
export function apply(ctx, config = {}) {
  const dirName = typeof config.stateDir === 'string' && config.stateDir.trim() !== '' ? config.stateDir.trim() : 'state'
  const cores = new Map()
  const open = (cwd) => {
    const root = typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()
    if (!cores.has(root)) {
      cores.set(root, createStateService({
        cwd: root,
        stateDir: dirName,
        lockTimeoutMs: config.lockTimeoutMs,
        lockStaleMs: config.lockStaleMs,
        now: config.now,
        logger: ctx.logger,
        // THE DEBT COMES FROM ITS OWNER. The Analysis Record counts the unproven requirements
        // (debt(cwd)); the state core only projects that answer. Asking the service keeps the
        // boundary: project-state never imports the analysis store, and a composition without
        // the analysis row gets no debt in the projections.
        debtSource: (cwd) => {
          const analysis = (() => {
            try {
              return ctx.get('analysis')
            } catch {
              return undefined
            }
          })()
          return typeof analysis?.debt === 'function' ? analysis.debt(cwd) : undefined
        },
      }))
    }
    return cores.get(root)
  }
  const delegate = (method) => (cwd, ...args) => {
    try {
      return open(cwd)[method](...args)
    } catch (error) {
      return { ok: false, code: 'service_failed', message: error instanceof Error ? error.message : String(error) }
    }
  }
  const service = {
    open,
    // THE THREE-SOURCE ANSWER, published so a launch outside the project can ask before it
    // opens a ledger. Without this delegate state-feed sees no projectRoot and writes the start
    // event into the launch directory again.
    projectRoot: (cwd) => resolveProjectRoot(typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()),
    docsClipboard: (cwd, input = {}) => clipboardDocuments({ workspace: cwd, ...input }),
    docsOverview: (cwd) => overviewDocuments({ workspace: cwd }),
    // The analysis completion gates ask the published service for the registry and plan fingerprints;
    // the per-workspace core owns the calculation, so delegate to the same cached instance as open().
    completionContext: (cwd, now) => {
      const root = typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()
      return open(root).completionContext(root, now)
    },
    create: delegate('create'),
    get: delegate('get'),
    list: delegate('list'),
    update: delegate('update'),
    link: delegate('link'),
    // A wrong link is a journal fact, not a hand edit: `update` ignores `links`, the panel
    // refuses it as `field_not_editable`, and `link` only appends. Without this delegate the
    // operation exists in the core and is invisible to the panel and every other consumer.
    unlink: delegate('unlink'),
    issueId: delegate('issueId'),
    claim: delegate('claim'),
    release: delegate('release'),
    complete: delegate('complete'),
    // A conversation-level consumer (the taskboard's owner-status override) records a waiver
    // event here; without the delegate the trail silently disappears.
    journal: delegate('journal'),
    recordReview: (cwd, event) => {
      const root = typeof cwd === 'string' && cwd !== '' ? cwd : process.cwd()
      return open(root).recordReview(event)
    },
    snapshot: delegate('snapshot'),
    regenerateViews: delegate('regenerateViews'),
    replay: delegate('replay'),
    verify: delegate('verify'),
  }
  // THE PANEL'S ONE WRITE. `recordInput: false` keeps the entity text out of the command log:
  // the payload carries a requirement's wording or a test case's description, and the command
  // Remote's input record is not the place for it (the state journal already keeps the change).
  if (typeof ctx.commands?.register === 'function') {
    ctx.commands.register({
      name: 'docs',
      description: 'Prepare project documents: {"op":"clipboard","scope":"all"|"selected","selected":[...]} or {"op":"overview"}. Reads only; writes no file, journal or chat.',
      recordInput: false,
      handler: async (invocation) => {
        let op
        try { op = JSON.parse(invocation.rawInput) } catch { return { kind: 'error', text: 'docs: expected a JSON operation' } }
        const cwd = workingDir(invocation.agent)
        if (op?.op === 'clipboard') return { kind: 'success', text: JSON.stringify(clipboardDocuments({ workspace: cwd, scope: op.scope, selected: op.selected })) }
        if (op?.op === 'overview') return { kind: 'success', text: JSON.stringify(overviewDocuments({ workspace: cwd })) }
        return { kind: 'error', text: 'docs: unknown op; use clipboard or overview' }
      },
    })
  }
  if (typeof ctx.commands?.register === 'function') {
    ctx.commands.register({
      name: 'state',
      description: 'The Project state panel\'s command. {"op":"edit","id":"REQ-001","expectedRevision":3,"patch":{...},"release":[...]} edits one entity by hand: the core writes it, the journal records origin human, and the projections are regenerated. {"op":"regenerate"} regenerates the projections and answers {ok, fresh, wrote, journal, seq, previousSeq, lag, generatedAt, files}; without new journal events it writes nothing and says fresh.',
      recordInput: false,
      handler: async (invocation) => {
        let op
        try {
          op = JSON.parse(invocation.rawInput)
        } catch {
          return { kind: 'error', text: 'state: expected a JSON operation' }
        }
        const cwd = workingDir(invocation.agent)
        // The edit is ON DISK; the projection is a convenience for the next paint, so a
        // projection failure is reported in the answer but does not undo the write.
        const finish = async (result) => {
          if (result?.ok === false) {
            const details = [result.code]
            if (typeof result.message === 'string' && result.message !== '') details.push(result.message)
            if (Number.isInteger(result.revision)) details.push(`current rev ${result.revision}`)
            return { kind: 'error', text: `state: ${details.join('; ')}` }
          }
          let viewsError = null
          try {
            const views = await service.regenerateViews(cwd)
            if (views?.ok === false) viewsError = views.message ?? views.code ?? 'views_failed'
          } catch (error) {
            viewsError = error instanceof Error ? error.message : String(error)
          }
          return { kind: 'success', text: JSON.stringify(viewsError === null ? result : { ...result, viewsError }) }
        }
        try {
          // THE PANEL'S REFRESH. It runs the same command, from the same agent, with the same
          // permission path as an edit; only the projections are written, and a repeat without
          // new journal events writes nothing at all.
          if (op?.op === 'regenerate') {
            const views = await service.regenerateViews(cwd, { skipIfFresh: true })
            if (views?.ok === false) {
              const details = [views.code ?? 'views_failed']
              if (typeof views.message === 'string' && views.message !== '') details.push(views.message)
              return { kind: 'error', text: `state: ${details.join('; ')}` }
            }
            return { kind: 'success', text: JSON.stringify(views) }
          }
          if (op?.op === 'create' || op?.op === 'reject') {
            if (op?.op === 'create') {
              if (op?.kind !== undefined && op.kind !== 'plan') return { kind: 'error', text: `state: create supports kind plan only; got "${op.kind}"` }
              const source = op?.input !== null && typeof op?.input === 'object' && !Array.isArray(op.input) ? op.input : op
              const input = { ...source, origin: 'human' }
              if (input.status === undefined) input.status = 'approved'
              return finish(await service.create(cwd, 'plan', input))
            }
            const rejectId = typeof op.id === 'string' ? op.id.trim() : ''
            if (rejectId === '') return { kind: 'error', text: 'state: reject needs id' }
            return finish(await planRejectUpdate(cwd, rejectId, op, service))
          }
          if (op?.op !== 'edit') return { kind: 'error', text: `state: unknown op "${op?.op ?? ''}"; the panel sends "create", "edit", "reject" or "regenerate"` }
          const id = typeof op.id === 'string' ? op.id.trim() : ''
          if (id === '') return { kind: 'error', text: 'state: edit needs id' }
          // THE REVISION IS REQUIRED, never defaulted: a panel that lost track of the file must
          // re-read it instead of overwriting a change an agent made meanwhile.
          if (!Number.isInteger(op.expectedRevision)) {
            return { kind: 'error', text: 'state: REVISION_REQUIRED; re-read the entity and retry' }
          }
          const patch = {
            ...(op.patch !== null && typeof op.patch === 'object' && !Array.isArray(op.patch) ? op.patch : {}),
            expectedRevision: op.expectedRevision,
            origin: 'human',
          }
          if (typeof op.body === 'string') patch.body = op.body
          if (Array.isArray(op.release)) patch.release = op.release
          if (op.change !== null && typeof op.change === 'object' && !Array.isArray(op.change)) patch.change = op.change
          if (typeof op.reason === 'string' && patch.change === undefined) patch.change = { reason: op.reason }
          // ONE DOOR FOR A TASK TRANSITION. A human edit may touch a TASK's title, scope or
          // result; its status is the board's, and the board's close rule answers first.
          if (typeof patch.status === 'string') {
            const current = await service.get(cwd, id)
            if (current?.ok !== false && current?.frontmatter?.kind === 'task') {
              const refusal = taskStatusRefusal(ctx, current.frontmatter, patch)
              if (refusal !== null) return { kind: 'error', text: `state: ${refusal.code}; ${refusal.message}` }
            }
          }
          return finish(await service.update(cwd, id, patch))
        } catch (error) {
          return { kind: 'error', text: `state: ${error instanceof Error ? error.message : String(error)}` }
        }
      },
    })
  }
  const provided = ctx.provide('ccProjectState', service)
  if (typeof provided === 'function') ctx.effect(() => provided)
  return service
}
export default { name, inject, apply }
