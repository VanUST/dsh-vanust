import { h, useEffect, useState } from './core.mjs'
import { runTaskboard } from './store/tasks.mjs'

const classes = { committed: 'Planned', improvement: 'Improvement', invariant: 'Invariant', incident: 'Incident' }
const split = value => value.split('\n').map(line => line.trim()).filter(Boolean)

export function TaskEditor({ remote, sessionId, boardId, onReload }) {
  const [task, setTask] = useState(null)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [action, setAction] = useState('update')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let cancelled = false
    runTaskboard(remote, sessionId, { op: 'get', id: boardId }).then(reply => {
      if (cancelled) return
      const row = reply.payload?.task
      if (!Number.isSafeInteger(row?.revision)) return setNotice('Could not read the task from the board: ' + (reply.code ?? boardId))
      setTask(row)
    })
    return () => { cancelled = true }
  }, [remote, sessionId, boardId, version])
  if (!task) return h('p', { role: 'status' }, notice || 'Loading task…')
  const terminal = ['cancelled', 'accepted', 'done', 'closed'].includes(task.status)
  const save = async event => {
    event.preventDefault()
    const request = { op: action, id: boardId, expectedRevision: task.revision }
    if (action === 'update') {
      const patch = { title: task.title.trim(), objective: task.objective, dependsOn: task.dependsOn ?? [], reqIds: task.reqIds ?? [] }
      if (task.class) Object.assign(patch, { class: task.class, classBy: { by: 'owner' }, severity: task.class === 'incident' ? task.severity || 'minor' : null })
      if (task.result?.summary || task.result?.evidence?.length) patch.result = task.result
      request.patch = patch
    } else if (action === 'cancel') request.reason = task.reason.trim()
    else request.result = task.result
    setBusy(true)
    const reply = await runTaskboard(remote, sessionId, request)
    setBusy(false)
    if (!reply.ok) return setNotice((reply.message || 'The board refused the change') + ' (' + reply.code + ')')
    setAction('update')
    setTask(null)
    setNotice('The board saved the change.')
    setVersion(value => value + 1)
    onReload()
  }
  const field = (label, key, required, list, result) => {
    const value = (result ? task.result : task)?.[key]
    return h('label', { className: 'ps-field' }, label, h(key === 'title' ? 'input' : 'textarea', {
      required, defaultValue: list ? value?.join('\n') : value, maxLength: key === 'title' ? 200 : undefined,
      onChange: event => {
        const next = list ? split(event.target.value) : event.target.value
        setTask(result ? { ...task, result: { ...task.result, [key]: next } } : { ...task, [key]: next })
      },
    }))
  }
  return h('form', { className: 'ps-form', onSubmit: save },
    h('p', { role: 'status' }, notice),
    h('code', null, task.id),
    h('fieldset', { disabled: busy, className: 'ps-form' },
      action === 'cancel' ? field('Reason for cancellation', 'reason', true) : h('div', { className: 'ps-form' },
        action === 'update' && h('div', { className: 'ps-form' },
          field('Task title', 'title', true), field('Objective', 'objective'),
          h('label', { className: 'ps-field' }, 'Task class', h('select', { value: task.class ?? 'committed', onChange: event => setTask({ ...task, class: event.target.value }) },
            Object.entries(classes).map(([id,label]) => h('option', { key: id, value: id }, label)))),
          task.class === 'incident' && h('label', { className: 'ps-field' }, 'Severity', h('select', { value: task.severity ?? 'minor', onChange: event => setTask({ ...task, severity: event.target.value }) },
            ['minor','major','blocker'].map(id => h('option', { key: id }, id)))),
          field('Dependencies, one per line', 'dependsOn', false, true), field('Requirements, one per line', 'reqIds', false, true)),
        field('Result', 'summary', action === 'close', false, true),
        field('Evidence, one per line', 'evidence', action === 'close', true, true)),
      h('div', { className: 'ps-rowbtns' },
        h('button', { type: 'submit', className: 'ps-btn primary' }, action === 'update' ? 'Save task' : action === 'close' ? 'Confirm closure' : 'Confirm cancellation'),
        action !== 'update' ? h('button', { type: 'button', className: 'ps-btn', onClick: () => setAction('update') }, 'Back') : !terminal && [
          h('button', { type: 'button', key: 'close', className: 'ps-btn', onClick: () => setAction('close') }, 'Close task'),
          h('button', { type: 'button', key: 'cancel', className: 'ps-btn', onClick: () => setAction('cancel') }, 'Cancel task')])) )
}
