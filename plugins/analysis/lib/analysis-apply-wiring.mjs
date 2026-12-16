import { createService } from '../store.mjs'
import { verdictSeamFromCases } from './analysis-verdict-gate.mjs'
import { mirror } from '../mirror.mjs'
export function createApplyWiring(fields) {
  const { config, ctx } = fields
  const service = createService({
    dir: config.dir,
    historyLimit: config.historyLimit,
    // case and run. The record never re-implements the rule and never reads a `runBy` itself; a
    independence: (cwd, query) => {
      try {
        const cases = ctx.get?.('cases')
        return typeof cases?.runVerdict === 'function' ? cases.runVerdict(cwd, query) : undefined
      } catch {
        return undefined
      }
    },
    verdict: verdictSeamFromCases(ctx),
    completionContext: (cwd, now) => ctx.get?.('ccProjectState')?.completionContext?.(cwd, now),
    // CT-AUTHORITY: this composition exposes no message history, so a message reference stays
    // unresolved and reads as a proposal. Deliberately not faked from the quote or the file path.
  }, ctx.logger)
  const provided = ctx.provide('analysis', service)
  ctx.effect(() => provided)
  // The project state core is OPTIONAL: a composition without project-state keeps the old
  // analysis behaviour (no mirroring, no duplicate gate).
  const coreOf = () => {
    try {
      return ctx.get?.('ccProjectState')
    } catch {
      return undefined
    }
  }

  // THE REQ REGISTER IS A PROJECTION OF THE RECORD, AND A CLOSE MUST NOT LEAVE IT BEHIND.
  // A task close writes the proof synchronously through the store (the board's lifecycle is
  // synchronous), so the derived REQ row and the views are refreshed immediately after, one
  // chain per workspace. A caller that needs the projection settled (the task_close tool does)
  // awaits `whenMirrored`; a caller that does not keeps the synchronous answer.
  const mirrorChains = new Map()
  const mirrorOne = async (cwd, initiative) => {
    const core = coreOf()
    if (core === undefined || core === null) return { ok: true, skipped: 'no-core' }
    let read
    try {
      read = service.read(cwd, { initiative })
    } catch (error) {
      return { ok: false, code: error?.code ?? 'invalid_initiative', message: error instanceof Error ? error.message : String(error) }
    }
    if (read?.ok !== true || read.exists !== true) {
      return { ok: false, code: read?.code ?? 'analysis_required', message: read?.message ?? `no Analysis Record "${initiative}" to mirror` }
    }
    return mirror(core, { cwd, initiative, record: read.record })
  }
  /**
   * Refresh the REQ rows (and the views) of the named initiatives, serialized per workspace.
   * The chain is what keeps an older read from overwriting a newer proof: a second call runs
   * only after the first has finished.
   */
  const refreshMirror = (cwd, initiatives) => {
    const list = [...new Set((Array.isArray(initiatives) ? initiatives : [initiatives])
      .map((value) => String(value ?? '').trim())
      .filter((value) => value !== ''))]
    if (list.length === 0) return Promise.resolve({ ok: true, results: [] })
    const previous = mirrorChains.get(cwd) ?? Promise.resolve()
    const run = previous.catch(() => undefined).then(async () => {
      const results = []
      for (const initiative of list) results.push({ initiative, ...(await mirrorOne(cwd, initiative)) })
      return { ok: results.every((entry) => entry.ok !== false), results }
    })
    mirrorChains.set(cwd, run)
    run.catch(() => undefined).finally(() => {
      if (mirrorChains.get(cwd) === run) mirrorChains.delete(cwd)
    })
    return run
  }
  /** Wait until every scheduled mirror write for this workspace has finished. */
  const whenMirrored = async (cwd) => {
    for (;;) {
      const pending = mirrorChains.get(cwd)
      if (pending === undefined) return { ok: true }
      const result = await pending.catch((error) => ({ ok: false, message: error instanceof Error ? error.message : String(error) }))
      if (mirrorChains.get(cwd) === pending) return result
    }
  }
  // The store keeps the ONE writer of trace[].tasks[].evidence. This wrapper adds only the
  // projection refresh the close used to skip: a write that PROVED a requirement schedules the
  // same mirror an analysis_upsert runs, so state/req/<REQ>.md and index.json stop lagging.
  const storeRecordEvidence = service.recordEvidence
  service.recordEvidence = (cwd, input = {}) => {
    const result = storeRecordEvidence(cwd, input)
    if (result?.ok === true && input?.dryRun !== true && Array.isArray(result.proven) && result.proven.length > 0) {
      const initiatives = [...new Set(result.proven
        .map((id) => String(id).slice(0, String(id).lastIndexOf('/')))
        .filter((id) => id !== ''))]
      refreshMirror(cwd, initiatives).then((mirrored) => {
        if (mirrored.ok === false) {
          const failed = mirrored.results.filter((entry) => entry.ok === false).map((entry) => `${entry.initiative}: ${entry.code ?? 'mirror_failed'}`)
          ctx.logger?.warn?.(`analysis: the REQ mirror after a close failed (${failed.join('; ')}); the record is written and the projection can be regenerated`)
        }
      }).catch((error) => {
        ctx.logger?.warn?.(`analysis: the REQ mirror after a close threw: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
    return result
  }
  service.refreshMirror = refreshMirror
  service.whenMirrored = whenMirrored

  const out = () => ({
    schema: { type: 'json' },
    render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
  })

/**
 * E-W2b: EVERY MUTATION ANSWER NAMES THE CURRENT REVISION, so the next call always has the
 * expectedRev it must carry. A success answers with the revision it just wrote; a refusal names
 * the revision the record is at (the store already reports it as currentRev).
 */
  return { coreOf, mirrorChains, mirrorOne, out, provided, refreshMirror, service, storeRecordEvidence, whenMirrored }
}
