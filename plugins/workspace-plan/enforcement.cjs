'use strict'

// Workflow checks for registered tools, not a filesystem sandbox or a shell parser.
const { resolve } = require('node:path')
const { lstatSync, realpathSync } = require('node:fs')
const { active } = require('./history.cjs')
const tag = /^\[work:([a-zA-Z0-9._:-]{1,91})\](?:\s|$)/
const child = session => session.header.origin === 'subagent' || !!session.header.parentSession || session.header.delegationDepth > 0
const refusal = reason => '[Plan] ' + reason
const { inspection } = require('./inspection.cjs')

// Only a bounded replacement in ordinary documentation. Never infer low risk
// merely from the length of a line of code, a command or a configuration file.
function documentPath(file) {
  return typeof file === 'string' && /^(?:README(?:\.[\w-]+)?|CHANGELOG|docs\/(?:[\p{L}\p{N} _-]+\/)*[\p{L}\p{N} _-]+)\.(?:md|txt)$/u.test(file) &&
    !/(?:^|\/)(?:AGENTS|SKILL|CLAUDE|GEMINI)\./i.test(file)
}
function smallText(a) {
  return documentPath(a?.file_path) && !a.replace_all && !!a.old_string &&
    [a.old_string, a.new_string].every(s => typeof s === 'string' && s.length <= 800 && s.split(/[\r\n]/).length <= 12)
}
function minorEdit(exec, session, exceptions) {
  const a = exec.arguments, exception = exceptions.get(session)
  if (exec.name !== 'edit' || !smallText(a) || exception?.used ||
      (exception?.path && a.file_path !== exception.path)) return false
  const file = resolve(session.header.cwd, a.file_path)
  const info = lstatSync(file, { throwIfNoEntry:false })
  if (!info?.isFile() || info.nlink !== 1 || realpathSync(file) !== file) return false
  exceptions.set(session, { used:true })
  return true
}
function minor(session, { title, detail }, exceptions, binding) {
  if (!detail || !documentPath(title) || exceptions.has(session) || binding) {
    return { ok:false, code:'minor_denied', message:'Для изменения продукта используйте prepare. Исключение доступно только для обычной документации.' }
  }
  exceptions.set(session, { path:title })
  return { ok:true, minor:true, message:'Доступна одна небольшая правка текста через edit.' }
}

// Only one currently held work is unambiguous. Never choose by recency.
function soleWork(state, parent, createdAt) {
  if (!state) return
  let match
  for (const [work, heads] of state.heads) {
    if (!heads.some(e => e.session === parent && active.has(e.op))) continue
    if (match || heads.length !== 1 || Date.parse(heads[0].at) > createdAt) return
    match = work
  }
  return match
}
const consult = role => ['gatherer','research','tester'].includes(role)

function delegation(exec, session, state, current) {
  const args = exec.arguments ?? {}, spawn = exec.name === 'subagent'
  const text = spawn ? args.prompt : args.message
  const explicit = tag.exec(text)?.[1]
  // Replies cannot change the recipient's binding. A new task needs a new worker.
  if (!explicit && (!spawn || consult(args.agent_preset ?? 'gatherer'))) return
  const id = explicit || soleWork(state, session.id)
  if (!id || !state) return refusal('Начните поручение исполнителю с [work:ID] действующей работы в Plan.')
  if (args.cwd && resolve(session.header.cwd, args.cwd) !== resolve(session.header.cwd)) {
    return refusal('Работа относится к другому проекту.')
  }
  const heads = state.heads.get(id) ?? [], head = heads[0]
  const review = head?.op === 'submit' && (!spawn || args.agent_preset === 'tester')
  if (heads.length !== 1 || head.session !== session.id || (!active.has(head.op) && !review)) {
    return refusal('Сверьте исполнителя и состояние работы через open. Переданную сборку может проверить тестировщик.')
  }
  const { stop, row } = current({ state }, session, { work: id, ...(review && { review: head.id }) })
  if (stop || !row?.source?.trim?.() || !row.criteria?.length) return refusal(stop || 'Сначала нужны источник и критерии требования.')
}

function planAccess(exec, session, role) {
  const path = exec.arguments?.file_path
  return (exec.name === 'read' || (exec.name === 'edit' && role === 'architect' && !child(session))) &&
    typeof path === 'string' && resolve(session.header.cwd, path) === resolve(session.header.cwd, 'state/workspace/plan.json')
}

function unlinked(exec, session, role, data, selected, exceptions) {
  const { name, arguments: args } = exec
  const write = name === 'edit' || name === 'write'
  if (!write && name !== 'apply_patch' && !(name === 'bash' && !inspection(args?.command))) return
  const root = role === 'architect' && !child(session)
  if (data.key && planAccess(exec, session, role)) return
  const { event, row, ref } = selected
  if (!ref && root && minorEdit(exec, session, exceptions)) return
  if (!data.key) return refusal('Рабочего плана нет. Архитектор: workspace_event prepare, затем start.')
  if (!row?.source?.trim?.() || !row.criteria?.length || !event ||
      (!active.has(event.op) && !(name === 'bash' && ref.review && role === 'tester'))) {
    return refusal('Нужны источник, критерии и начатая работа. Сверьте open, prepare и start.')
  }
  if (child(session) && !ref.delegated && !ref.review) return refusal('Нет связи с работой родителя.')
}

module.exports = { child, tag, soleWork, consult, smallText, planAccess, unlinked, delegation, minor }
