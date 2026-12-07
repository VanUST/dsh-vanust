/*
PROOF: a case surface is public before it is written, and the lint names internal legacy surfaces
Behavior: resolveSurface accepts a component path from docs/ARCHITECTURE.md, a tool in the profile
  allow lists, and a command from docs/GUIDE.md; a plugin lib path is surface_internal. The same
  lintCaseSurfaces names the offending case ids. A component named as a directory (CT-SURFACE) is
  accepted, and its surface hash is the hash of the whole file tree: two identical trees agree, and
  an edit to any nested file changes the hash - so a case pinned to plugins/analysis/ goes stale
  when plugins/analysis/store.mjs changes.
Fails when: a case may pin an implementation file, a public component is refused, the lint hides
  an internal legacy surface, a directory hashes as null or as one of its files, or the hash depends
  on file order, size or timestamps.
Production path: plugins/test-cases/lib/surface.mjs (resolveSurface, assertPublicSurfaces,
  lintCaseSurfaces), called by case_record/case_update; plugins/test-cases/lib/schema.mjs (fileHash,
  driftFor) hashes the surface; scripts/lint-case-surfaces.mjs in make verify.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveSurface, assertPublicSurfaces, lintCaseSurfaces, surfacePolicy } from '../../plugins/test-cases/lib/surface.mjs'
import { fileHash } from '../../plugins/test-cases/lib/schema.mjs'

const policy = surfacePolicy(process.cwd())

test('an internal implementation file is refused with surface_internal', () => {
  const refused = resolveSurface('plugins/taskboard/lib/store.mjs', policy)
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'surface_internal')
  const batch = assertPublicSurfaces(['plugins/taskboard/taskboard.mjs', 'plugins/test-cases/lib/runner.mjs'], process.cwd())
  assert.equal(batch.ok, false)
  assert.equal(batch.code, 'surface_internal')
})

test('public surfaces are accepted: component file, allowed tool, GUIDE command', () => {
  assert.equal(resolveSurface('plugins/taskboard/taskboard.mjs', policy).ok, true)
  assert.equal(resolveSurface('plugins/orchestrator/harness-seam.mjs', policy).ok, true)
  assert.equal(resolveSurface('task_create', policy).ok, true)
  assert.equal(resolveSurface('cmd:make verify', policy).ok, true)
  assert.deepEqual(assertPublicSurfaces(['plugins/taskboard/taskboard.mjs', 'task_create'], process.cwd()), { ok: true })
})

test('a component named as a directory is accepted and its tree hash covers every file', async () => {
  // ARCH-SURFACE-1: the directory is the whole component, so a change to store.mjs or lib/views.mjs
  // must invalidate the case even though the file itself is not a legal surface name.
  assert.equal(resolveSurface('plugins/analysis/', policy).ok, true)
  assert.equal(resolveSurface('plugins/project-state/', policy).ok, true)
  assert.deepEqual(assertPublicSurfaces(['plugins/analysis/', 'plugins/project-state/'], process.cwd()), { ok: true })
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
    { id: 'case-public', surfaceFiles: [{ path: 'plugins/taskboard/taskboard.mjs' }] },
    { id: 'case-internal', surfaceFiles: [{ path: 'plugins/project-state/lib/views.mjs' }] },
  ], process.cwd())
  assert.equal(findings.length, 1, JSON.stringify(findings))
  assert.equal(findings[0].caseId, 'case-internal')
  assert.equal(findings[0].code, 'surface_internal')
})

test('case_record refuses an internal surface and writes nothing; a public surface is accepted', async () => {
  const { createTools } = await import('../../plugins/test-cases/test-cases.mjs')
  const { mkdtempSync, mkdirSync, writeFileSync, existsSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const cwd = mkdtempSync(join(tmpdir(), 'w3-record-'))
  mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
  mkdirSync(join(cwd, 'profile'), { recursive: true })
  writeFileSync(join(cwd, 'docs', 'ARCHITECTURE.md'), '| Таскборд \x60plugins/taskboard/\x60 | rows |\n')
  writeFileSync(join(cwd, 'docs', 'GUIDE.md'), '\x60\x60\x60\nmake verify\n\x60\x60\x60\n')
  writeFileSync(join(cwd, 'profile', 'cordis.patch.yml'), 'families:\n  backend:\n    allow:\n      - task_create\n')
  mkdirSync(join(cwd, 'plugins', 'taskboard'), { recursive: true })
  writeFileSync(join(cwd, 'plugins', 'taskboard', 'taskboard.mjs'), 'export {}\n')
  writeFileSync(join(cwd, 'run.mjs'), 'console.log(1)\n')
  const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'backend' })
  const exec = { agent: { session: { id: 'sess-backend', header: { cwd, agentPreset: 'backend' } } } }
  const base = { human: { what: 'проверка поверхности', why: 'кейс должен быть записан', status: 'проверено', fromYou: 'ничего' }, automated: true, testPath: 'run.mjs', runCommand: 'node run.mjs', reqId: 'REQ-1', authorRole: 'backend', failsWhen: 'x', trigger: 'y', oracle: 'z', realism: 'r', realismReviewedBy: 'reviewer', realismReviewedAt: '2026-01-01T00:00:00.000Z' }
  const refused = await tools.case_record.execute({ ...base, title: 'internal', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/lib/store.mjs'] }, exec)
  assert.equal(refused.code, 'surface_internal', JSON.stringify(refused))
  assert.equal(existsSync(join(cwd, 'docs', 'cases', 'internal.json')), false)
  const accepted = await tools.case_record.execute({ ...base, title: 'public', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/taskboard.mjs'] }, exec)
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  // A DIRECTORY SURFACE WRITES A REAL TREE HASH. Before ARCH-SURFACE-1 fileHash returned null on a
  // directory and the record stored an empty string, so the component's change was invisible.
  const directory = await tools.case_record.execute({ ...base, title: 'directory', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/'] }, exec)
  assert.equal(directory.ok, true, JSON.stringify(directory))
  const { readFileSync } = await import('node:fs')
  const recorded = JSON.parse(readFileSync(join(cwd, 'docs', 'cases', 'directory.json'), 'utf8'))
  assert.match(recorded.surfaceFiles[0].sha256, /^[0-9a-f]{64}$/, `a directory surface must store its tree hash, got ${JSON.stringify(recorded.surfaceFiles)}`)
  // A DECLARED SURFACE THAT CANNOT BE HASHED IS REFUSED. Storing `sha256: ''` made the surface
  // inert and let a case stay verified after the product changed.
  const ghost = await tools.case_record.execute({ ...base, title: 'ghost', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/ghost.mjs'] }, exec)
  assert.equal(ghost.code, 'SURFACE_HASH_UNAVAILABLE', JSON.stringify(ghost))
  assert.equal(existsSync(join(cwd, 'docs', 'cases', 'ghost.json')), false, 'a refused surface must write no case')
})
