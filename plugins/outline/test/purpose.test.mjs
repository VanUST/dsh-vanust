/*
PROOF: the outline carries the PURPOSE line and KEYWORDS of the doc block above a declaration
Behavior: purposeFromSource() reads the contiguous block above a declaration and returns the
  one-line PURPOSE and the KEYWORDS list; a blank line before the declaration means no block;
  buildOutlineResult() attaches purpose at every depth and keywords at depth >= 2, and never
  returns a body line.
Fails when: a declaration without a block gains a field, a body leaks into the outline, keywords
  appear in the depth-1 outline, or the block scan crosses a blank line.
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
  ' *',
  ' * KEYWORDS',
  ' *   arithmetic, sums',
  ' */',
]
const SOURCE = [...BLOCK, 'export function add(left, right) {', '  const body = left + right', '  return body', '}', '', 'export function plain() {', '  return 1', '}'].join(NL)

test('the block above a declaration gives its PURPOSE line and KEYWORDS', () => {
  const lines = SOURCE.split(NL)
  const block = purposeFromSource(lines, 8)
  assert.equal(block.purpose, 'Adds two numbers and returns the sum.')
  assert.deepEqual(block.keywords, ['arithmetic', 'sums'])
  assert.equal(purposeFromSource(lines, 14), null, 'a declaration after a blank line has no block')
  assert.equal(purposeFromSource(lines, 1), null)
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
    const plain = depth1.symbols.find((symbol) => symbol.name === 'plain')
    assert.equal(added.purpose, 'Adds two numbers and returns the sum.')
    assert.equal(added.keywords, undefined, 'depth 1 carries no keywords')
    assert.equal(plain.purpose, undefined, 'a declaration without a block is unchanged')
    assert.equal(JSON.stringify(depth1).includes('const body'), false, 'a body leaked into the outline')
    const depth2 = await buildOutlineResult({ path: file, depth: 2 }, { bin, cwd: dir })
    assert.deepEqual(depth2.symbols.find((symbol) => symbol.name === 'add').keywords, ['arithmetic', 'sums'])
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
