'use strict'

// Only the chat command can select a chore. Never infer it from message text,
// earlier turns, project files or a specialist's brief.
const { randomUUID } = require('node:crypto')
const { child } = require('./enforcement.cjs')

function registerChore(ctx) {
  const pending = new WeakMap(), active = new WeakSet()
  function clear(session) {
    pending.delete(session)
    active.delete(session)
  }
  ctx.inject?.(['commands'], scope => {
    scope.commands.register({
      name: 'chore',
      description: 'Выполнить одну задачу без плана',
      input: { hint: 'Что сделать?' },
      recordInput: false,
      handler({ agent, rawInput }) {
        const { session } = agent
        if (child(session)) return { kind:'error', text:'Введите /chore в основном чате.' }
        if (agent.status !== 'idle' || agent.inbox?.nextStep?.length || agent.inbox?.nextTurn?.length) {
          return { kind:'error', text:'Дождитесь ответа агента и повторите /chore.' }
        }
        const text = rawInput.trim()
        if (!text) {
          if (pending.delete(session)) return { kind:'success', text:'Вернул обычный порядок работы.' }
          pending.set(session, null)
          return { kind:'success', text:'Напишите задачу следующим сообщением. Агент выполнит её без плана. Для отмены повторите /chore.' }
        }
        const id = randomUUID()
        pending.set(session, id)
        try {
          agent.followup({ id, role:'user', source:{kind:'user'}, content:[{type:'text', text}] })
        } catch (error) {
          pending.delete(session)
          throw error
        }
        return { kind:'success', text:'Одна задача без плана.' }
      },
    })
  })
  ctx.on('session/event', (session, event) => {
    if (event.type === 'turn/end') clear(session)
  })
  for (const event of ['agent/disposed', 'agent/error']) ctx.on(event, ({agent}) => clear(agent.session))

  // Use only inputs claimed by the loop, not synthetic context added by plugins.
  function enter(session, step, claimed, result) {
    const inputs = claimed.filter(m => m.source?.kind === 'user')
    if (step === 1 || inputs.length) active.delete(session)
    if (step !== 1 || !pending.has(session)) return result
    const id = pending.get(session)
    pending.delete(session)
    if (inputs.length !== 1 || !inputs[0].id || (id && inputs[0].id !== id) ||
        !result.messages.some(m => m.id === inputs[0].id && m.source?.kind === 'user')) return result
    active.add(session)
    const notice = { id:randomUUID(), role:'user', source:{kind:'workspace-plan', chore:true},
      content:[{type:'text', text:'Команда /chore действует только для этой задачи. Выполните её сами, без планирования и записей в план. Не продолжайте прежние поручения. Права доступа и ограничения не меняются.'}] }
    return { ...result, messages:[notice, ...result.messages] }
  }
  return { enter, active: session => active.has(session) }
}

module.exports = { registerChore }
