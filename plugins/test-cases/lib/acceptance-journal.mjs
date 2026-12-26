// The executor lookup in the project journal: which preset a task row names.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function text(value) {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** The YAML frontmatter block of one journal record, or null. */
export function frontmatterOf(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source)
  return match === null ? null : match[1]
}

/** One scalar frontmatter value, unquoted; null when absent. */
export function scalarOf(block, name) {
  const line = new RegExp('^' + name + ':\\s*(.*)$', 'm').exec(block)
  return line === null ? null : text(line[1].trim().replace(/^["']|["']$/g, ''))
}

/**
 * The preset recorded in the journal row of a task: `state/task/<id>.md`, or the record whose
 * frontmatter carries this `boardId`.
 *
 * A CLOSED TASK CAN LEAVE THE BOARD and keep its journal row; the board is a projection of that
 * journal, so its row is the second source for the same fact. Only the implementer preset is read
 * here, and an absent or unreadable row is null: the gate stays fail closed.
 */
export function journalTaskPreset(workspace, taskId) {
  const id = text(taskId)
  if (id === null) return null
  const dir = join(workspace, 'state', 'task')
  const sourceOf = (path) => {
    try {
      return readFileSync(path, 'utf8')
    } catch {
      return null
    }
  }
  const direct = sourceOf(join(dir, id + '.md'))
  if (direct !== null) {
    const block = frontmatterOf(direct)
    if (block !== null) {
      const preset = scalarOf(block, 'preset')
      if (preset !== null) return preset
    }
  }
  // The board id is the frontmatter field; the file is named after the journal id (TASK-883).
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  for (const name of names) {
    if (!name.endsWith('.md')) continue
    const source = sourceOf(join(dir, name))
    if (source === null) continue
    const block = frontmatterOf(source)
    if (block === null || scalarOf(block, 'boardId') !== id) continue
    return scalarOf(block, 'preset')
  }
  return null
}

/**
 * Why an acceptance case is refused, in the order it is reported.
 *
 * The FIRST reason is the specific fact; a generic "not verified" is last, because a closer who
 * reads "its status is not verified" about a case whose surface moved learns nothing.
 */
