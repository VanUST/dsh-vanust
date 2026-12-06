#!/usr/bin/env node
/*
PROOF: the workflow edges behave as the rules declare, and the two blind spots the task asks
about are measured: the board ceiling, the dependency chain and its cycle, scope overlap, and the
boundaries check against a dynamic import and a package name held in a string.
Behavior: the board refuses a new task at the cap and still links an open task at the cap; a task
  with an open dependency does not start and starts once the dependency closes; a dependency cycle
  refuses the start without hanging; scope conflict is a named file or a directory containing it,
  and two different files of one directory do not conflict unless the directory is claimed; the
  boundaries gate catches a static harness import but not a dynamic one nor a package name in a
  string (the blind spot is reported, not hidden).
Fails when: the cap lets one more task in, an attach at the cap is refused, a blocked start passes,
  a cycle hangs, two files of one directory conflict, or the boundaries gate is silent about a
  static harness import.
Production path: plugins/taskboard/taskboard.mjs (create cap, dependencyRefusal, linkChild),
  plugins/orchestrator/orchestrator.mjs (scopeConflict) and scripts/check-boundaries.mjs.
*/
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply } from '../../../plugins/taskboard/taskboard.mjs'
import { scopeConflict } from '../../../plugins/orchestrator/orchestrator.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
let failures = 0
const check = (ok, label, detail) => {
  console.log((ok ? 'ok   ' : 'FAIL ') + label + (detail === undefined ? '' : ' - ' + detail))
  if (!ok) failures += 1
}
const plugin = (dir, options = {}) => {
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register() { return () => {} } },
    commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, 'taskboard.json'), linksFile: join(dir, 'links.json'), lockWaitMs: 1000, ...options })
  return registry.get('taskboard')
}
const work = (dir) => ({ title: 'work', role: 'BACKEND', preset: 'backend', chatId: 'chat-1', parentSessionId: 'root' })

// 1. The board ceiling: exactly at the limit, one over, and the attach at the cap.
const capDir = mkdtempSync(join(tmpdir(), 'edge-cap-'))
const cap = plugin(capDir, { maxTasks: 2 })
const first = cap.create(capDir, { ...work(capDir), title: 'first' })
const second = cap.create(capDir, { ...work(capDir), title: 'second' })
check(typeof first?.id === 'string' && typeof second?.id === 'string', 'two tasks fit at the limit')
const third = cap.create(capDir, { ...work(capDir), title: 'third' })
check(third?.ok === false && third?.code === 'board_full' && third?.active === 2 && third?.cap === 2,
  'the task one over the limit is refused', JSON.stringify({ ok: third?.ok, code: third?.code, active: third?.active, cap: third?.cap }))
const attachAtCap = cap.linkChild(capDir, { id: first.id, sessionId: 'child-cap', chatId: 'chat-1', parentSessionId: 'root' })
check(attachAtCap?.ok === true, 'an open task takes a child at the cap', JSON.stringify({ ok: attachAtCap?.ok, code: attachAtCap?.code }))

// 2. The dependency chain: blocked while open, starts after the close, and a cycle refuses.
const depDir = mkdtempSync(join(tmpdir(), 'edge-dependency-'))
const dep = plugin(depDir)
const blocker = dep.create(depDir, { ...work(depDir), title: 'blocker' })
const waiting = dep.create(depDir, { ...work(depDir), title: 'waiting', dependsOn: [blocker.id] })
check(typeof waiting?.id === 'string', 'a task with a dependency is created', JSON.stringify({ ok: waiting?.ok, code: waiting?.code }))
const blockedStart = dep.update(depDir, { id: waiting.id, chatId: 'chat-1', patch: { status: 'active' } })
check(blockedStart?.ok === false && blockedStart?.code === 'dependency_open',
  'the start waits for the open dependency', JSON.stringify({ ok: blockedStart?.ok, code: blockedStart?.code }))
dep.update(depDir, { id: blocker.id, chatId: 'chat-1', patch: { status: 'review', result: { summary: 'done', evidence: ['node x'] } } })
const closed = dep.close(depDir, { id: blocker.id, chatId: 'chat-1', parentSessionId: 'root', result: { summary: 'done', evidence: ['node x'] } })
check(closed?.ok === true, 'the dependency closes', JSON.stringify({ ok: closed?.ok, code: closed?.code }))
const startsAfter = dep.update(depDir, { id: waiting.id, chatId: 'chat-1', patch: { status: 'active' } })
check(startsAfter?.ok === true && startsAfter?.task?.status === 'active', 'the waiting task starts after the dependency closes', JSON.stringify({ ok: startsAfter?.ok, code: startsAfter?.code }))
const cycleA = dep.create(depDir, { ...work(depDir), title: 'cycle a' })
const cycleB = dep.create(depDir, { ...work(depDir), title: 'cycle b', dependsOn: [cycleA.id] })
dep.update(depDir, { id: cycleA.id, chatId: 'chat-1', patch: { dependsOn: [cycleB.id] } })
const cycleStart = dep.update(depDir, { id: cycleA.id, chatId: 'chat-1', patch: { status: 'active' } })
check(cycleStart?.ok === false && cycleStart?.code === 'dependency_open', 'a dependency cycle refuses the start without hanging', JSON.stringify({ ok: cycleStart?.ok, code: cycleStart?.code }))

// 3. Scope overlap: a file against a directory, a directory against a nested file, and two
//    different files of one directory with only files claimed.
const fileHolder = [{ id: 'task-file', role: 'BACKEND', scope: ['plugins/x/a.mjs'] }]
const dirHolder = [{ id: 'task-dir', role: 'BACKEND', scope: ['plugins/x/'] }]
check(scopeConflict(['plugins/x/a.mjs'], fileHolder)?.task?.id === 'task-file', 'the same file conflicts with the same file')
check(scopeConflict(['plugins/x/'], fileHolder)?.task?.id === 'task-file', 'a directory claim conflicts with a file claim')
check(scopeConflict(['plugins/x/a.mjs'], dirHolder)?.task?.id === 'task-dir', 'a file claim conflicts with a directory claim')
check(scopeConflict(['plugins/x/b.mjs'], fileHolder) === undefined, 'two different files of one directory do not conflict when only files are claimed')

// 6. The boundaries check: a static harness import is caught; a dynamic import and a package name
//    held in a string are the blind spots to confirm or refute.
const fixture = mkdtempSync(join(tmpdir(), 'edge-boundaries-'))
mkdirSync(join(fixture, 'plugins', 'foreign'), { recursive: true })
writeFileSync(join(fixture, 'plugins', 'foreign', 'static.mjs'), "import { types } from '@deepseek-ai/dsh-subagent/lib/types.js'\n")
writeFileSync(join(fixture, 'plugins', 'foreign', 'dynamic.mjs'), "const target = '@deepseek-ai/dsh-subagent/lib/types.js'\nconst loaded = await import(target)\n")
writeFileSync(join(fixture, 'plugins', 'foreign', 'string.mjs'), "export const packageName = '@deepseek-ai/dsh-subagent'\n")
const gate = spawnSync(process.execPath, [join(ROOT, 'scripts', 'check-boundaries.mjs'), '--check', '--json', '--root', fixture], { cwd: ROOT, encoding: 'utf8' })
let report = null
try {
  report = JSON.parse(gate.stdout)
} catch {
  report = null
}
const files = new Set((report?.open ?? []).map((finding) => finding.file))
check(files.has('plugins/foreign/static.mjs'), 'the boundaries gate catches the static harness import', JSON.stringify([...files]))
check(files.has('plugins/foreign/dynamic.mjs') === false, 'the dynamic import is a blind spot (not caught)', JSON.stringify([...files]))
check(files.has('plugins/foreign/string.mjs') === false, 'the package name in a string is a blind spot (not caught)', JSON.stringify([...files]))

console.log("not driven: (4) attaching a detachment to another role's task and (5) the case gate author/criterion rules; both are tool handlers, not free functions.")

if (failures > 0) {
  console.error(`workflow edges: ${failures} check(s) failed`)
  process.exit(1)
}
console.log('workflow edges: all driven checks passed')
