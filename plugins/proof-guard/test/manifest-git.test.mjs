/*
PROOF: proof-guard snapshots use git blob ids, so clean files are never read into Node
Behavior: productManifest gives a clean tracked file the blob id from git's index without reading
  the file bytes; changing a large tracked binary between two snapshots is still reported by
  manifestDiff; an already-dirty tracked file that changes again between snapshots is reported too.
Fails when: a clean large file is hashed from Node memory, a large binary edit is missed, or an
  already-dirty file stops moving the manifest.
Production path: plugins/proof-guard/lib/policy.mjs (productManifest, manifestDiff).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { manifestDiff, productManifest } from '../proof-guard.mjs'

function repo() {
  const cwd = mkdtempSync(join(tmpdir(), 'proof-guard-manifest-'))
  mkdirSync(join(cwd, 'models'), { recursive: true })
  execFileSync('git', ['init', '-q'], { cwd })
  return cwd
}

function commitAll(cwd, message = 'base') {
  execFileSync('git', ['add', '-A'], { cwd })
  execFileSync('git', ['-c', 'user.email=a@b', '-c', 'user.name=A', 'commit', '-qm', message], { cwd })
}

test('a clean large tracked file keeps git index blob id, not a Node-side sha256', () => {
  const cwd = repo()
  const big = Buffer.alloc(8 * 1024 * 1024, 7)
  writeFileSync(join(cwd, 'models', 'big.bin'), big)
  commitAll(cwd)
  const index = execFileSync('git', ['ls-files', '-s', '--', 'models/big.bin'], { cwd, encoding: 'utf8' }).trim()
  const blob = index.split(/\s+/)[1]
  const manifest = productManifest(cwd)
  assert.equal(manifest['models/big.bin'], blob)
  assert.notEqual(manifest['models/big.bin'], createHash('sha256').update(big).digest('hex'))
})

test('a shell edit of a large tracked binary is reported', () => {
  const cwd = repo()
  writeFileSync(join(cwd, 'models', 'big.bin'), Buffer.alloc(8 * 1024 * 1024, 7))
  commitAll(cwd)
  const before = productManifest(cwd)
  writeFileSync(join(cwd, 'models', 'big.bin'), Buffer.alloc(8 * 1024 * 1024, 8))
  const after = productManifest(cwd)
  assert.deepEqual(manifestDiff(before, after), ['models/big.bin'])
})

test('an already-dirty tracked file that changes again is reported', () => {
  const cwd = repo()
  writeFileSync(join(cwd, 'src.txt'), 'base\n')
  commitAll(cwd)
  writeFileSync(join(cwd, 'src.txt'), 'first dirty\n')
  const before = productManifest(cwd)
  writeFileSync(join(cwd, 'src.txt'), 'second dirty\n')
  const after = productManifest(cwd)
  assert.deepEqual(manifestDiff(before, after), ['src.txt'])
})
