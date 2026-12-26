/**
 * PURPOSE
 *   Tell the root session that delegated a subagent when that child's turn stops without
 *   completing: the owner interrupted it by hand in the UI, it failed, or it ran out of room.
 *
 * WHY `session/event` AND NOT `subagent/end`
 *   A manual interrupt from the UI calls `subagents.interruptByUser`
 *   (`dsh-api-session-controller/lib/types/client/sessions/session.js:277-281`), which reaches
 *   `SubagentManager.interrupt` and cancels only the child's turn
 *   (`dsh-subagent/lib/index.js:1393-1408`). A child with parked inbox input stays resident
 *   after the abort, so the activation does not settle and neither `notifySettlement`
 *   (`:2182-2196`) nor `subagent/end` (`:2172`) fires. The loop does log the durable `turn/end` with
 *   `{kind: 'aborted', reason: {kind: 'user'}}` (`dsh-agent-loop/lib/index.js:814-835`), and
 *   `session/event` reaches unscoped listeners for every session.
 *
 * HOW THE ROOT IS WOKEN
 *   `ctx.subagents.rootOf(child)` is the delegating tree root and `namesOf(child).self` is the
 *   child's model-facing name. A running root takes the notice at its next step (`steer`); an
 *   idle root has no step and `inject` does not wake it (`dsh-agent-loop/lib/index.js:585-587`),
 *   so `followup` opens a turn and wakes the driver (`:579-581`). A completed turn, a stop the
 *   root asked for (`parent`) and shutdown (`disposed`) stay quiet.
 *
 * WHEN THE HARNESS ALREADY NOTIFIES
 *   A child with an empty inbox settles after the turn: `watchLocalSettlement` disposes the
 *   activation, `notifySettlement` (`:2182-2196`) tells the direct parent and `subagent/end`
 *   fires. Parked inbox input keeps it resident instead (`:2112-2118`), and that is the
 *   interrupted UX/UI child of 2026-12-15: turn 1 aborted by `user`, two parked steer messages,
 *   no settlement notice in the parent, and the child resumed only when the lead sent another
 *   message by hand. So the feed stays quiet when the child settles to its direct root, and
 *   speaks when the child stays resident or when the root is above the direct parent.
 */
import { randomUUID } from 'node:crypto'

export const NOTICE_SUMMARY_MAX_CHARS = 120
export function noticeSummary(text) {
  return text.length > NOTICE_SUMMARY_MAX_CHARS ? `${text.slice(0, NOTICE_SUMMARY_MAX_CHARS - 1)}…` : text
}

/**
 * A one-off notice for a child stopped between turns. A `notice` supersedes nothing (unlike
 * the state snapshot), and its summary is bounded like a harness notice context summary.
 */
export function childStoppedMessage(name, reason) {
  const child = `Background subagent ${String(name).replace(/\s+/g, ' ')}`
  const why = reason?.kind === 'aborted' && reason?.reason?.kind === 'user'
    ? 'was interrupted by hand before it finished'
    : reason?.kind === 'error'
      ? 'failed before it finished'
      : reason?.kind === 'max-tokens'
        ? 'ran out of room before it finished'
        : 'was stopped before it finished'
  const line = `${child} ${why}.`
  return {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text: `${line} It will do no further work unless you send it more.` }],
    source: { kind: 'state-feed', form: 'notice', summary: noticeSummary(line) },
  }
}

/** Register the child-stopped notice on the host context. */
export function watchChildStopped(ctx) {
  ctx.on('session/event', (session, event) => {
    try {
      if (event?.type !== 'turn/end') return
      const header = session?.header
      if (header === undefined) return
      if (header.origin !== 'subagent' && !(Number(header.delegationDepth ?? 0) > 0)) return
      const reason = event?.data?.reason
      if (reason === undefined || reason === null) return
      if (reason.kind === 'completed' || reason.kind === 'blocked') return
      if (reason.kind === 'aborted' && (reason.reason?.kind === 'parent' || reason.reason?.kind === 'disposed')) return
      const child = ctx.get?.('agents')?.get?.(session.id)
      if (child === undefined || child === null) return
      const subagents = ctx.get?.('subagents')
      const root = subagents?.rootOf?.(child)
      if (root === undefined || root === null || root.id === child.id) return
      const pending = (child.inbox?.nextTurn?.length ?? 0) + (child.inbox?.nextStep?.length ?? 0) > 0
      // An empty inbox settles the child and the harness tells its direct parent; only the
      // resident child (parked input) or a root above that parent is this feed's to report.
      if (!pending && session.header.parentSession === root.id) return
      const name = subagents?.namesOf?.(child)?.self ?? session.id
      const notice = childStoppedMessage(name, reason)
      if (root.status === 'running') root.steer(notice)
      else root.followup(notice)
    } catch {
      // A notice must never fail the child's turn or the root's.
    }
  })
}
