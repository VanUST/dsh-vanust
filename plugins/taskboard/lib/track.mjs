import { WRITE_ARRAY_METHODS } from './maintenance.mjs'

export function trackBoard(board) {
  const beforeIds = board.tasks.map((task) => task?.id)
  const beforeSet = new Set(beforeIds)
  const dirty = new Set()
  let agentsDirty = false
  const rawOf = new WeakMap()
  const proxyOf = new WeakMap()

  const wrap = (value, mark) => {
    if (value === null || typeof value !== 'object') return value
    const known = proxyOf.get(value)
    if (known !== undefined) return known
    const isArray = Array.isArray(value)
    const proxy = new Proxy(value, {
      get(target, key) {
        const out = Reflect.get(target, key, target)
        if (isArray && WRITE_ARRAY_METHODS.has(key) && typeof out === 'function') {
          return (...args) => {
            mark()
            return Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
          }
        }
        return out !== null && typeof out === 'object' ? wrap(out, mark) : out
      },
      set(target, key, next) {
        mark()
        target[key] = rawOf.get(next) ?? next
        return true
      },
      deleteProperty(target, key) {
        mark()
        return Reflect.deleteProperty(target, key)
      },
    })
    proxyOf.set(value, proxy)
    rawOf.set(proxy, value)
    return proxy
  }

  const rowProxy = (row) => {
    if (row === null || typeof row !== 'object') return row
    const known = proxyOf.get(row)
    if (known !== undefined) return known
    return wrap(row, () => dirty.add(String(row.id)))
  }

  const marker = () => agentsDirty = true
  const tasks = new Proxy(board.tasks, {
    get(target, key) {
      const out = Reflect.get(target, key, target)
      if (key === 'length' || typeof key === 'symbol') return out
      if (typeof out === 'function' && WRITE_ARRAY_METHODS.has(key)) {
        return (...args) => Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
      }
      if (typeof out === 'object' && out !== null) return rowProxy(out)
      return out
    },
    set(target, key, next) {
      target[key] = rawOf.get(next) ?? next
      return true
    },
  })

  const agents = new Proxy(Array.isArray(board.agents) ? board.agents : [], {
    get(target, key) {
      const out = Reflect.get(target, key, target)
      if (key === 'length' || typeof key === 'symbol') return out
      if (typeof out === 'function' && WRITE_ARRAY_METHODS.has(key)) {
        return (...args) => {
          marker()
          return Array.prototype[key].apply(target, args.map((argument) => rawOf.get(argument) ?? argument))
        }
      }
      if (typeof out === 'object' && out !== null) return wrap(out, marker)
      return out
    },
    set(target, key, next) {
      marker()
      target[key] = rawOf.get(next) ?? next
      return true
    },
  })

  const view = new Proxy(board, {
    get(target, key) {
      if (key === 'tasks') return tasks
      if (key === 'agents') return agents
      return Reflect.get(target, key, target)
    },
    set(target, key, next) {
      if (key === 'agents') agentsDirty = true
      target[key] = next
      return true
    },
  })

  /** What the callback changed, as the event carries it: full rows, removed ids, agents, order. */
  /** The ids this frame changed: rows written through the view, plus rows it added. */
  const changedIds = () => {
    const ids = new Set(dirty)
    for (const task of board.tasks) {
      if (task !== null && typeof task === 'object' && typeof task.id === 'string' && !beforeSet.has(task.id)) ids.add(task.id)
    }
    return ids
  }

  const delta = (after) => {
    const ids = after.tasks.map((task) => task?.id)
    const afterSet = new Set(ids)
    const rows = new Map()
    for (const id of dirty) {
      const row = after.tasks.find((task) => task?.id === id)
      if (row !== undefined) rows.set(id, row)
    }
    for (const row of after.tasks) if (!beforeSet.has(row?.id)) rows.set(row?.id, row)
    const keptBefore = beforeIds.filter((id) => afterSet.has(id))
    const keptAfter = ids.filter((id) => beforeSet.has(id))
    const reordered = keptBefore.length === keptAfter.length && !keptBefore.every((id, at) => id === keptAfter[at])
    return {
      rows: [...rows.values()].map((row) => JSON.parse(JSON.stringify(row))),
      removed: beforeIds.filter((id) => !afterSet.has(id)),
      ...(agentsDirty ? { agents: JSON.parse(JSON.stringify(after.agents ?? [])) } : {}),
      ...(reordered ? { order: ids } : {}),
    }
  }

  return { view, delta, changedIds }
}
