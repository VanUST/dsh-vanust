/*
PURPOSE
  Build a disposable copy of the project's current (old-format) state ledger so the H02
  acceptance drivers never write the workspace; hash every source file (state/views/ is a derived
  projection the core regenerates by design) to prove preview and compatible reading write nothing.
INPUTS
  root resolved from this file's location (the tree under test), state/, docs/analysis/.
OUTPUTS
  { dir, stateDir, originalState, originalHashes } and hashTree(dir).
KEYWORDS  H02, copy, old project, hashes, fixture
*/
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { createHash } from 'node:crypto'

export const ROOT = resolve(import.meta.dirname, '../../..')

export function makeFixture(tag = 'h02') {
  const dir = mkdtempSync(join(tmpdir(), `${tag}-`))
  cpSync(join(ROOT, 'state'), join(dir, 'state'), { recursive: true })
  if (existsSync(join(ROOT, 'docs/analysis'))) cpSync(join(ROOT, 'docs/analysis'), join(dir, 'docs/analysis'), { recursive: true })
  const originalState = join(dir, '.original-state')
  cpSync(join(dir, 'state'), originalState, { recursive: true })
  const stateDir = join(dir, 'state')
  return { dir, stateDir, originalState, originalHashes: hashTree(stateDir) }
}

export function hashTree(dir) {
  const out = {}
  const walk = (path) => {
    for (const name of readdirSync(path)) {
      const full = join(path, name)
      const st = statSync(full)
      if (st.isDirectory()) { if (!name.endsWith('.lock') && name !== 'views') walk(full); continue }
      if (name.endsWith('.lock')) continue
      out[relative(dir, full)] = createHash('sha256').update(readFileSync(full)).digest('hex')
    }
  }
  walk(dir)
  return Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)))
}

export function sameTree(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function planRecordPlan(initiatives, model, cases = []) {
  const options = { complete: true, generatedAt: '2026-12-16T00:00:00.000Z', inputs: { analysis: 'a'.repeat(64), cases: 'b'.repeat(64), mirrors: 'c'.repeat(64) }, problems: [] }
  return { initiatives, model, cases, options }
}
