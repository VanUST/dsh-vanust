/*
PROOF: a case surface is public before it is written, and the lint names internal legacy surfaces
Behavior: resolveSurface accepts a component path from docs/ARCHITECTURE.md, a tool in the profile
  allow lists, and a command from docs/GUIDE.md; a plugin lib path is surface_internal. The same
  lintCaseSurfaces names the offending case ids.
Fails when: a case may pin an implementation file, a public component is refused, or the lint hides
  an internal legacy surface.
Production path: plugins/test-cases/lib/surface.mjs (resolveSurface, assertPublicSurfaces,
  lintCaseSurfaces), called by case_record/case_update; scripts/lint-case-surfaces.mjs in make verify.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveSurface, assertPublicSurfaces, lintCaseSurfaces, surfacePolicy } from '../../plugins/test-cases/lib/surface.mjs'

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
  writeFileSync(join(cwd, 'run.mjs'), 'console.log(1)\n')
  const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'backend' })
  const exec = { agent: { session: { id: 'sess-backend', header: { cwd, agentPreset: 'backend' } } } }
  const base = { human: { what: 'проверка поверхности', why: 'кейс должен быть записан', status: 'проверено', fromYou: 'ничего' }, automated: true, testPath: 'run.mjs', runCommand: 'node run.mjs', reqId: 'REQ-1', authorRole: 'backend', failsWhen: 'x', trigger: 'y', oracle: 'z', realism: 'r', realismReviewedBy: 'reviewer', realismReviewedAt: '2026-01-01T00:00:00.000Z' }
  const refused = await tools.case_record.execute({ ...base, title: 'internal', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/lib/store.mjs'] }, exec)
  assert.equal(refused.code, 'surface_internal', JSON.stringify(refused))
  assert.equal(existsSync(join(cwd, 'docs', 'cases', 'internal.json')), false)
  const accepted = await tools.case_record.execute({ ...base, title: 'public', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/taskboard.mjs'] }, exec)
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
})
