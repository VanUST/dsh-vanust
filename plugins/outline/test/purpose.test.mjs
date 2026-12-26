/*
PROOF: the outline carries the one module-level PURPOSE block once, without a block per symbol
Behavior: purposeFromSource() reads the module-level four-field block above the module entry
  and returns one PURPOSE line and the KEYWORDS list; a block below imports is not the module
  block, and a file without one means no block. buildOutlineResult() attaches purpose once at
  depth 1, keywords once at depth >= 2, and never returns a body line.
Fails when: a declaration block is read as the module block, a body leaks into the outline,
  keywords appear in the depth-1 outline, or a module purpose is repeated per symbol.
Production path: plugins/outline/outline.mjs - purposeFromSource, attachPurposes, buildOutlineResult.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { buildOutlineResult, purposeFromSource, resolveOutlineBin } from '../outline.mjs'

const NL = String.fromCharCode(10)
const BLOCK = [
  '/**',
  ' * PURPOSE',
  ' *   Adds two numbers and returns the sum.',
  ' * INPUTS',
  ' *   Two numbers.',
  ' * OUTPUTS',
  ' *   Their sum.',
  ' * KEYWORDS',
  ' *   arithmetic, sums',
  ' */',
]
const SOURCE = [...BLOCK, "import { readFileSync } from 'node:fs'", '', '/** Adds two numbers. */', 'export function add(left, right) {', '  const body = left + right', '  return body', '}', '', 'export function plain() {', '  return 1', '}'].join(NL)

test('the module block above the entry gives its PURPOSE line and KEYWORDS', () => {
  const block = purposeFromSource(SOURCE.split(NL))
  assert.equal(block.purpose, 'Adds two numbers and returns the sum.')
  assert.deepEqual(block.keywords, ['arithmetic', 'sums'])
  assert.equal(purposeFromSource(['import { readFileSync } from "node:fs"', '', ...BLOCK, 'export function add() {}']), null, 'a block below the entry is not the module block')
  assert.equal(purposeFromSource([]), null)
})
test('a body is never returned and keywords stay out of the depth-1 outline', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'purpose-'))
  const file = join(dir, 'probe.mjs')
  writeFileSync(file, SOURCE)
  try {
    const resolved = resolveOutlineBin({})
    assert.notEqual(resolved, null, 'the outline binary is not on this machine, so the integration half cannot run here')
    const bin = resolved.bin
    const depth1 = await buildOutlineResult({ path: file, depth: 1 }, { bin, cwd: dir })
    const added = depth1.symbols.find((symbol) => symbol.name === 'add')
    assert.equal(depth1.purpose, 'Adds two numbers and returns the sum.')
    assert.equal(depth1.keywords, undefined, 'depth 1 carries no keywords')
    assert.equal(added.purpose, undefined, 'no symbol repeats the module purpose')
    assert.equal(JSON.stringify(depth1).includes('const body'), false, 'a body leaked into the outline')
    const depth2 = await buildOutlineResult({ path: file, depth: 2 }, { bin, cwd: dir })
    assert.deepEqual(depth2.keywords, ['arithmetic', 'sums'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
