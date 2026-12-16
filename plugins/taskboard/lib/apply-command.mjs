import { workingDir } from './model.mjs'
import { name } from './model.mjs'

export function registerApplyCommand(fields) {
  const { ctx, service } = fields
  ctx.commands.register({
    name: 'taskboard',
    description: 'Apply one JSON operation to the workspace task ledger (used by the Tasks panel and the Project state panel).',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation.rawInput)
      } catch {
        return { kind: 'error', text: 'taskboard: expected a JSON operation' }
      }
      const cwd = workingDir(invocation.agent)
      try {
        // THE FIRST ACTION AFTER A LOST BOARD FINDS ITS ROW: the load-time restore is awaited,
        // so `get`/`update` do not answer not_found for a row the journal still holds.
        await service.whenRestored(cwd)
        // `owner-status` mirrors the row and writes the state journal before it answers, so
        // this one op is awaited; the others keep their synchronous result.
        const result = await service.applyOp(cwd, op, 'human', invocation.agent?.id)
        // A CLOSE THAT PROVED A REQUIREMENT HAS A REGISTER ROW TO CATCH UP. The trace write is
        // synchronous and the REQ mirror is scheduled right after it; the panel reads
        // state/req/<REQ>.md for its card, so this door waits for the same drain the tool does.
        if (op?.op === 'close' || op?.op === 'batch') await service.flushMirror(cwd, { views: false })
        if (result?.ok === false) {
          const details = []
          if (result.code) details.push(result.code)
          // A refusal may carry one readable sentence for the human (the panel shows this
          // text verbatim); the code alone does not say what to do about a full board.
          if (typeof result.message === 'string' && result.message !== '') details.push(result.message)
          if (result.task?.revision !== undefined) details.push(`current rev ${result.task.revision}`)
          if (Array.isArray(result.errors)) details.push(...result.errors)
          return { kind: 'error', text: `taskboard: ${details.join('; ')}` }
        }
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: `taskboard: ${error.message}` }
      }
    },
  })
}
