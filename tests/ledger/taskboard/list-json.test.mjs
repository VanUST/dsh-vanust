/*
PROOF: task_list compact rows serialize for rows of any age
Behavior: the list projection of an old row (no class/checkpoint/break) contains no undefined or NaN,
  so the task_list result is lossless JSON; a row WITH checkpoint/break keeps those fields.
Fails when: summary emits class: undefined (or any raw optional field), making task_list fail with
  "value is not lossless JSON" while task_get still works.
Production path: scripts/ledger/taskboard/service.mjs (summary, service.list).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bindBoard as apply } from '../../../scripts/ledger/taskboard/service.mjs'

function board(rows) {
  const dir = mkdtempSync(join(tmpdir(), 'taskboard-list-json-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  writeFileSync(join(dir, '.dsh', 'taskboard.json'), JSON.stringify({ version: 1, revision: 7, tasks: rows }, null, 2) + '\n')
  const registry = new Map()
  const ctx = {
    logger: { warn() {}, info() {} }, provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} }, on() {}, get() { return undefined },
    tools: { register() { return () => {} } }, commands: { register() { return () => {} } },
  }
  apply(ctx, { file: join(dir, '.dsh', 'taskboard.json'), linksFile: join(dir, '.dsh', 'taskboard.links.json'), lockWaitMs: 1000 })
  return { dir, service: registry.get('taskboard') }
}

function badPath(value, path = 'row') {
  if (value === undefined) return path
  if (typeof value === 'number' && Number.isNaN(value)) return path + ' (NaN)'
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index += 1) {
      const found = badPath(value[index], path + '[' + index + ']')
      if (found !== '') return found
    }
    return ''
  }
  if (value !== null && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      const found = badPath(value[key], path + '.' + key)
      if (found !== '') return found
    }
  }
  return ''
}

test('an old row without class/checkpoint/break still serializes in task_list', () => {
  const old = { id: 'task-old', chatId: 'chat-1', title: 'old row', status: 'done', role: 'BACKEND', preset: 'backend', priority: 'normal', childSessionIds: [], revision: 3, updatedAt: '2026-01-01T00:00:00.000Z' }
  const young = { ...old, id: 'task-young', class: 'committed', checkpoint: { step: 1, total: 2 }, break: { question: 'q', options: ['a'], recommendation: 'a' } }
  const { service } = board([old, young])
  const rows = service.list(process.cwd(), { all: true })
  for (const row of rows) assert.equal(badPath(row), '', 'row ' + row.id + ' has a non-serializable field at ' + badPath(row))
  assert.doesNotThrow(() => JSON.stringify(rows))
  assert.equal(rows.find((row) => row.id === 'task-old').class, 'committed')
  assert.equal(rows.find((row) => row.id === 'task-young').break.recommendation, 'a')
})
