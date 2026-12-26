import { useEffect, useRef } from './core.mjs'
import { readJson } from './store/projection.mjs'
import { loadEntity } from './store/requirement-rows.mjs'
import { runTaskboard } from './store/tasks.mjs'

// A child session can serve several tasks. Only the TASK file's boardId identifies
// the route of this task. Read just the files in view and reuse them in the drawer.
async function boardRoutes(remote, sessionId, signal) {
  const read = await readJson(remote, sessionId, '.dsh/taskboard.rows.json', signal)
  let tasks = read.value?.tasks
  if (!Array.isArray(tasks) && !signal.aborted) {
    tasks = (await runTaskboard(remote, sessionId, { op: 'list', all: true })).payload?.tasks
  }
  const routes = new Map()
  for (const task of Array.isArray(tasks) ? tasks : []) {
    const route = task?.route
    if (typeof task?.id !== 'string' || !task.id || typeof route?.model !== 'string' || !route.model.trim()) continue
    routes.set(task.id, {
      model: route.model,
      provider: typeof route.provider === 'string' ? route.provider : '',
      reasoningEffort: typeof route.reasoningEffort === 'string' ? route.reasoningEffort : undefined,
    })
  }
  return routes
}

export function useVisibleTasks({ remote, sessionId, data, setData, view, filter, hideChores }) {
  const root = useRef(null)
  useEffect(() => {
    if (!root.current || !sessionId || data.sessionId !== sessionId || typeof IntersectionObserver === 'undefined') return
    const controller = new AbortController()
    const { signal } = controller
    const routes = boardRoutes(remote, sessionId, signal)
    const observer = new IntersectionObserver(async entries => {
      const visible = entries.filter(entry => entry.isIntersecting)
      if (!visible.length) return
      const tasks = await Promise.all(visible.map(async ({ target }) => {
        observer.unobserve(target)
        const id = target.dataset.taskId
        const cached = data.entities.get(id)
        if (cached?.body !== undefined) return cached
        return loadEntity(remote, sessionId, id, 'task', signal).catch(() => null)
      }))
      const byId = await routes
      if (signal.aborted) return
      setData(previous => {
        if (previous.runs !== data.runs || previous.sessionId !== sessionId) return previous
        const entities = new Map(previous.entities)
        for (const task of tasks) {
          if (!task?.frontmatter) continue
          const current = entities.get(task.id)
          const entity = current?.body !== undefined ? current : task
          const route = byId.get(entity.frontmatter.boardId)
          entities.set(task.id, { ...entity, route })
        }
        return { ...previous, entities }
      })
    })
    for (const element of root.current.querySelectorAll('[data-task-id]')) observer.observe(element)
    return () => { controller.abort(); observer.disconnect() }
  }, [remote, sessionId, data.runs, view, filter, hideChores])
  return root
}
