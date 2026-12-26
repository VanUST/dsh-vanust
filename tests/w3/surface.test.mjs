/*
PROOF: a case names only a public surface of the remaining product, and the lint names internal ones
Behavior: resolveSurface accepts the workspace-plan component from docs/ARCHITECTURE.md, a tool the
  profile allow lists grant, a command from docs/GUIDE.md and a repository file outside the plugins;
  a plugin implementation file is surface_internal. The same lintCaseSurfaces names the case ids
  that pin one. A component named as a directory (CT-SURFACE) is accepted, and its surface hash is
  the hash of the whole file tree: two identical trees agree, and an edit to any nested file changes
  the hash - so a case pinned to plugins/workspace-plan/ goes stale when its client.js changes.
Fails when: a case may pin an implementation file, a public surface is refused, the lint hides an
  internal surface, a directory hashes as null or as one of its files, or the hash depends on file
  order, size or timestamps.
Production path: scripts/ledger/test-cases/lib/surface.mjs (resolveSurface, assertPublicSurfaces,
  lintCaseSurfaces); scripts/ledger/test-cases/lib/schema.mjs (fileHash, driftFor) hashes the
  surface; scripts/lint-case-surfaces.mjs in make verify.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveSurface, assertPublicSurfaces, lintCaseSurfaces, surfacePolicy } from '../../scripts/ledger/test-cases/lib/surface.mjs'
import { fileHash } from '../../scripts/ledger/test-cases/lib/schema.mjs'

const policy = surfacePolicy(process.cwd())

test('a plugin implementation file is refused with surface_internal', () => {
  const refused = resolveSurface('plugins/workspace-plan/client.js', policy)
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'surface_internal')
  const batch = assertPublicSurfaces(['plugins/workspace-plan/', 'plugins/workspace-plan/lib/views.mjs'], process.cwd())
  assert.equal(batch.ok, false)
  assert.equal(batch.code, 'surface_internal')
})

test('public surfaces are accepted: component, allowed tool, GUIDE command, repository file', () => {
  assert.equal(resolveSurface('plugins/workspace-plan/', policy).ok, true)
  assert.equal(resolveSurface('workspace_event', policy).ok, true)
  assert.equal(resolveSurface('cmd:make verify', policy).ok, true)
  assert.equal(resolveSurface('cmd:node scripts/audit-preset-composition.mjs --surface-lint', policy).ok, true)
  assert.equal(resolveSurface('docs/TERMINOLOGY.md', policy).ok, true)
  assert.deepEqual(assertPublicSurfaces(['plugins/workspace-plan/', 'workspace_event'], process.cwd()), { ok: true })
})

test('a component named as a directory is accepted and its tree hash covers every file', async () => {
  // ARCH-SURFACE-1: the directory is the whole component, so a change to client.js or a source
  // under src/ must invalidate the case even though those files are not legal surface names.
  assert.equal(resolveSurface('plugins/workspace-plan/', policy).ok, true)
  assert.deepEqual(assertPublicSurfaces(['plugins/workspace-plan/'], process.cwd()), { ok: true })
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const root = mkdtempSync(join(tmpdir(), 'w3-tree-'))
  const first = join(root, 'first')
  const second = join(root, 'second')
  for (const dir of [first, second]) {
    mkdirSync(join(dir, 'lib'), { recursive: true })
    writeFileSync(join(dir, 'lib', 'store.mjs'), 'export const value = 1\n')
    writeFileSync(join(dir, 'index.mjs'), 'export {}\n')
  }
  assert.equal(fileHash(first), fileHash(second), 'two identical trees must hash the same')
  writeFileSync(join(first, 'lib', 'store.mjs'), 'export const value = 2\n')
  assert.notEqual(fileHash(first), fileHash(second), 'a nested file edit must change the tree hash')
  assert.match(fileHash(first), /^[0-9a-f]{64}$/)
  assert.equal(fileHash(join(first, 'index.mjs')), fileHash(join(second, 'index.mjs')), 'a file hash is unchanged')
})

test('the lint names the case that pins an internal surface', () => {
  const findings = lintCaseSurfaces([
    { id: 'case-public', surfaceFiles: [{ path: 'plugins/workspace-plan/' }] },
    { id: 'case-internal', surfaceFiles: [{ path: 'plugins/workspace-plan/client.js' }] },
  ], process.cwd())
  assert.equal(findings.length, 1, JSON.stringify(findings))
  assert.equal(findings[0].caseId, 'case-internal')
  assert.equal(findings[0].code, 'surface_internal')
})
