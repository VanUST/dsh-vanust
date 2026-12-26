/*
PURPOSE   R-H57 (CPU) / R-H60 (OOM) independent acceptance: productManifest of proof-guard
          snapshots a clean tracked large binary by the git index blob id without reading its
          bytes into Node, bounded by time and RSS; manifestDiff still reports a changed large
          binary and an already-dirty file changed again; runtime/owned exceptions and the 4000
          entry limit are preserved.
INPUTS    a temporary git repository with a 128 MiB tracked binary, 4005 small tracked files,
          excluded runtime/owned files, and the real plugins/proof-guard/lib/policy.mjs of the
          tree under test (old tree for the wrong-product red).
OUTPUTS   exit 0 with ok true and CASE_SUMMARY metrics ok 1, time/RSS and coveredCriterionIds
          AC-1..AC-3; exit 1 at the first failed expectation.
KEYWORDS  H17, R-H57, R-H60, proof-guard, productManifest, manifestDiff, blob, RSS, CPU, AC-1, AC-2, AC-3
*/
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { closeSync, mkdirSync, mkdtempSync, openSync, rmSync, writeFileSync, writeSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { manifestDiff, productManifest } from '../../../plugins/proof-guard/lib/policy.mjs'

const root = resolveRoot()
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''
const BIG_BYTES = 128 * 1024 * 1024
const MAX_CLEAN_MS = 2000
const MAX_DIRTY_MS = 8000
const MAX_RSS_DELTA = 80 * 1024 * 1024

function resolveRoot() {
  return fileURLToPath(new URL('../../..', import.meta.url))
}

function writeLarge(path, fill, bytes = BIG_BYTES) {
  const fd = openSync(path, 'w')
  const chunk = Buffer.alloc(1024 * 1024, fill)
  let left = bytes
  try {
    while (left > 0) {
      const n = Math.min(left, chunk.length)
      writeSync(fd, chunk, 0, n)
      left -= n
    }
  } finally {
    closeSync(fd)
  }
}

function git(cwd, args, options = {}) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, ...options })
}

function measure(cwd) {
  const rssBefore = process.memoryUsage().rss
  const start = performance.now()
  const manifest = productManifest(cwd)
  const elapsedMs = performance.now() - start
  const rssDelta = process.memoryUsage().rss - rssBefore
  return { manifest, elapsedMs, rssDelta }
}

const cwd = mkdtempSync(join(tmpdir(), 'h17-proof-guard-'))
try {
  git(cwd, ['init', '-q'])
  mkdirSync(join(cwd, 'models'), { recursive: true })
  mkdirSync(join(cwd, 'state'), { recursive: true })
  mkdirSync(join(cwd, '.dsh'), { recursive: true })
  mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
  mkdirSync(join(cwd, 'tests'), { recursive: true })
  mkdirSync(join(cwd, 'zz-bulk'), { recursive: true })
  writeLarge(join(cwd, 'models', 'big.bin'), 7)
  writeFileSync(join(cwd, 'src.txt'), 'base\n')
  writeFileSync(join(cwd, 'state', 'ledger.md'), 'runtime ledger\n')
  writeFileSync(join(cwd, '.dsh', 'scratch.txt'), 'runtime scratch\n')
  writeFileSync(join(cwd, 'docs', 'cases', 'owned.txt'), 'owned case data\n')
  writeFileSync(join(cwd, 'tests', 'owned.txt'), 'owned test data\n')
  for (let i = 0; i < 4005; i += 1) writeFileSync(join(cwd, 'zz-bulk', `f${String(i).padStart(4, '0')}.txt`), `bulk ${i}\n`)
  git(cwd, ['add', '-A'])
  git(cwd, ['-c', 'user.email=h17@example.invalid', '-c', 'user.name=H17', 'commit', '-qm', 'base'])

  const indexLine = git(cwd, ['ls-files', '-s', '--', 'models/big.bin']).trim()
  const indexBlob = indexLine.split(/\s+/)[1]
  assert.match(indexBlob, /^[0-9a-f]{40}$/, 'the index gives the big binary a git blob id')

  // AC-1: a clean 128 MiB tracked binary is represented by its index blob id, not read into Node.
  const clean = measure(cwd)
  assert.ok(clean.manifest !== null, 'productManifest returns a manifest for a git workspace')
  assert.equal(clean.manifest['models/big.bin'], indexBlob, `a clean large file uses the git index blob id instead of Node sha256 (elapsedMs=${clean.elapsedMs.toFixed(1)}, rssDeltaBytes=${clean.rssDelta})`)
  assert.ok(clean.elapsedMs < MAX_CLEAN_MS, `clean snapshot time is bounded (${clean.elapsedMs.toFixed(1)}ms < ${MAX_CLEAN_MS}ms)`)
  assert.ok(clean.rssDelta < MAX_RSS_DELTA, `clean snapshot RSS growth is bounded (${clean.rssDelta} bytes < ${MAX_RSS_DELTA})`)

  // AC-1/AC-3: runtime and owned-root exceptions and the 4000-entry limit are preserved.
  for (const excluded of ['state/ledger.md', '.dsh/scratch.txt', 'docs/cases/owned.txt', 'tests/owned.txt']) {
    assert.equal(Object.hasOwn(clean.manifest, excluded), false, 'the manifest excludes ' + excluded)
  }
  assert.equal(Object.keys(clean.manifest).length, 4000, 'the manifest keeps the 4000-entry limit')
  assert.ok(Object.hasOwn(clean.manifest, 'zz-bulk/f0000.txt'), 'the limit keeps the first bulk entries')
  assert.ok(Object.hasOwn(clean.manifest, 'zz-bulk/f3997.txt'), 'the limit includes the last kept bulk entry')
  assert.equal(Object.hasOwn(clean.manifest, 'zz-bulk/f3998.txt'), false, 'the limit cuts later bulk entries')

  // AC-2: changing the large binary between two snapshots is reported by manifestDiff.
  writeLarge(join(cwd, 'models', 'big.bin'), 8)
  const afterBig = measure(cwd)
  assert.deepEqual(manifestDiff(clean.manifest, afterBig.manifest), ['models/big.bin'], 'a large binary edit between snapshots is reported')
  assert.notEqual(afterBig.manifest['models/big.bin'], indexBlob, 'the changed large file no longer carries the original index blob id')
  assert.ok(afterBig.elapsedMs < MAX_DIRTY_MS, `snapshot after the large edit is time-bounded (${afterBig.elapsedMs.toFixed(1)}ms < ${MAX_DIRTY_MS}ms)`)
  assert.ok(afterBig.rssDelta < MAX_RSS_DELTA, `snapshot after the large edit bounds Node RSS growth (${afterBig.rssDelta} bytes < ${MAX_RSS_DELTA})`)

  // AC-2: an already-dirty tracked file that changes again between snapshots is reported too.
  writeFileSync(join(cwd, 'src.txt'), 'first dirty\n')
  const dirtyBefore = productManifest(cwd)
  writeFileSync(join(cwd, 'src.txt'), 'second dirty\n')
  const dirtyAfter = productManifest(cwd)
  assert.deepEqual(manifestDiff(dirtyBefore, dirtyAfter), ['src.txt'], 'an already-dirty file changed again is reported')
  assert.notEqual(dirtyBefore['src.txt'], dirtyAfter['src.txt'], 'the already-dirty file hash moves')

  if (control !== '') throw new Error('unexpected negative control for the H17 live case: ' + control)
  const metrics = {
    ok: 1,
    bigMiB: BIG_BYTES / (1024 * 1024),
    cleanMs: Math.round(clean.elapsedMs * 100) / 100,
    cleanRssDelta: clean.rssDelta,
    afterBigMs: Math.round(afterBig.elapsedMs * 100) / 100,
    afterBigRssDelta: afterBig.rssDelta,
    manifestEntries: Object.keys(clean.manifest).length,
  }
  console.log(JSON.stringify({
    ok: true,
    check: 'h17-proof-guard',
    root,
    big: { bytes: BIG_BYTES, indexBlob, manifestHash: clean.manifest['models/big.bin'], cleanMs: metrics.cleanMs, cleanRssDelta: metrics.cleanRssDelta },
    afterBig: { diff: manifestDiff(clean.manifest, afterBig.manifest), ms: metrics.afterBigMs, rssDelta: metrics.afterBigRssDelta },
    dirty: { diff: manifestDiff(dirtyBefore, dirtyAfter) },
    entries: metrics.manifestEntries,
  }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} finally {
  rmSync(cwd, { recursive: true, force: true })
}
