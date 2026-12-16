#!/usr/bin/env node
/**
 * PURPOSE
 *   Repair a taskboard file that outgrew Node's string limit by splitting it without losing tasks or events.
 * INPUTS
 *   The oversized taskboard file and its path; incident repair arguments.
 * OUTPUTS
 *   A repaired taskboard file and a report of the repair; exit 1 on failure.
 * KEYWORDS
 *   taskboard, repair, string limit, incident, migration
 */
/*
INCIDENT REPAIR — the taskboard file outgrew Node's string limit.

WHAT HAPPENED
  Every task row stored `baseline`: the content hash of EVERY file that was already dirty in the
  worktree when the row was created (`startBase` -> `dirtyBaseline`). In this workspace the tree
  has thousands of uncommitted files, so one row carried ~1.8 MB; 826 rows made `.dsh/taskboard.json`
  larger than V8's maximum string (~512 MB), and `readFileSync(..., 'utf8')` threw
  `Cannot create a string longer than 0x1fffffe8 characters`. The board could no longer be read.

WHAT THIS SCRIPT DOES
  1. Folds the JOURNAL (`.dsh/taskboard.events.ndjson`) — the store's source of truth — back into
     the board. Journal events carry only the rows they changed, so each line is parseable even
     when the snapshot is not.
  2. Sets every row's `baseline` to `null`. The close then uses the coarse `git-base` measure
     (all changed paths, filtered by the task's own scope); the row stays small.
  3. Moves the old board, snapshot and journal into `.dsh/repair-<timestamp>/` (nothing is deleted).
  4. Writes the compact export and rebuilds the journal genesis and the snapshot through the store
     itself (`writeExport` + `migrate`), so the format has one owner.
  5. Re-loads the board and prints the task count and the export size.

HOW TO RUN
  Stop the dsh web server first (it caches the store and must not write while this runs):

    node scripts/repair-taskboard-size.mjs              # dry run: fold and print, write nothing
    node scripts/repair-taskboard-size.mjs --apply      # repair, keeping a backup directory

  Then restart the server.
*/
import { createReadStream, existsSync, mkdirSync, renameSync, statSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { basename, join, resolve } from 'node:path'
import { createStore } from '../plugins/taskboard/lib/store.mjs'
const apply = process.argv.includes('--apply')
const cwd = resolve(process.env.DSH_PROJECT_ROOT || process.cwd())
const dir = join(cwd, '.dsh')
const paths = {
  board: join(dir, 'taskboard.json'),
  snapshot: join(dir, 'taskboard.snapshot.json'),
  events: join(dir, 'taskboard.events.ndjson'),
  legacy: join(dir, 'taskboard-journal.ndjson'),
}
const bytes = (file) => (existsSync(file) ? statSync(file).size : 0)
/**
 * Fold the journal into one board. A line that does not parse is the torn tail of a killed write;
 * it is counted and skipped. Every row that still carries a baseline gets `baseline: null`.
 */
async function foldJournal(file) {
  const tasks = new Map()
  let agents = []
  let revision = 0
  let version = 1
  let events = 0
  let skipped = 0
  const input = createReadStream(file, { encoding: 'utf8' })
  const lines = createInterface({ input, crlfDelay: Infinity })
  for await (const line of lines) {
    if (line.trim() === '') continue
    let event
    try {
      event = JSON.parse(line)
    } catch {
      skipped += 1
      continue
    }
    events += 1
    if (Number.isSafeInteger(event.revision)) revision = event.revision
    if (Number.isSafeInteger(event.version)) version = event.version
    if (Array.isArray(event.agents)) agents = event.agents
    if (Array.isArray(event.rows)) {
      for (const row of event.rows) {
        if (row === null || typeof row !== 'object' || typeof row.id !== 'string') continue
        // THE BLOAT. The baseline map is what made a row megabytes; null means "coarse measure".
        row.baseline = null
        tasks.set(row.id, row)
      }
    }
    if (Array.isArray(event.removed)) for (const id of event.removed) tasks.delete(id)
  }
  return { board: { version, revision, tasks: [...tasks.values()], agents }, events, skipped }
}
async function main() {
  const before = Object.fromEntries(Object.entries(paths).map(([name, file]) => [name, bytes(file)]))
  console.log(JSON.stringify({ cwd, before }, null, 2))
  if (before.events === 0) {
    throw new Error(`the journal ${paths.events} is missing or empty; this repair rebuilds from the journal, so stop and inspect .dsh/ before deleting anything`)
  }
  const { board, events, skipped } = await foldJournal(paths.events)
  if (board.tasks.length === 0) throw new Error('the journal folded to zero tasks; refusing to write an empty board')
  console.log(JSON.stringify({ events, skippedLines: skipped, tasks: board.tasks.length, revision: board.revision, version: board.version }, null, 2))
  if (!apply) {
    console.log('dry run: nothing written. Pass --apply to repair (a backup directory is kept).')
    return
  }
  const backup = join(dir, `repair-${new Date().toISOString().replace(/[:.]/g, '-')}`)
  mkdirSync(backup, { recursive: true })
  for (const file of Object.values(paths)) {
    if (existsSync(file)) renameSync(file, join(backup, basename(file)))
  }
  const store = createStore({ boardPath: paths.board, logger: { warn: (message) => console.warn(message) } })
  store.writeExport(board)
  const migrated = store.migrate()
  const loaded = store.load()
  const tasks = Array.isArray(loaded?.board?.tasks) ? loaded.board.tasks.length : -1
  console.log(JSON.stringify({ backup, exportBytes: store.exportSize(), tasks, migrated, source: loaded?.source ?? null }, null, 2))
  if (tasks !== board.tasks.length) throw new Error(`the rebuilt board reads ${tasks} tasks, expected ${board.tasks.length}; the backup is in ${backup}`)
  console.log('repaired: restart the dsh web server so the running process loads the compact board')
}
main().catch((error) => {
  console.error('repair-taskboard-size: ' + (error instanceof Error ? error.message : String(error)))
  process.exit(1)
})
