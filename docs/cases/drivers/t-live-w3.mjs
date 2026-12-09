// Independent W3 (case surface visibility) driver.
// Drives the product the way case_record does: resolveSurface refuses an internal implementation
// file (plugins/*/lib|test|bin/*, schema/store/mirror/client.js, docs/cases/runs/*) with
// surface_internal and accepts a section 2 component, an allowed tool id and a GUIDE command;
// case_record refuses the internal surface before writing and creates no file; lintCaseSurfaces
// names the guilty case ids and leaves the public ones alone; the library lint names the legacy
// internal names and still exits 0 (the named limitation).
// The named limits: the 94 legacy internal names are named, not rewritten; the live case_record
// through the harness was not run.
// Run: node docs/cases/drivers/t-live-w3.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createTools } from '../../../plugins/test-cases/test-cases.mjs'
import { resolveSurface, assertPublicSurfaces, lintCaseSurfaces, surfacePolicy } from '../../../plugins/test-cases/lib/surface.mjs'

const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const policy = surfacePolicy(process.cwd())

// AC-1: an internal implementation file is refused with surface_internal.
check('a plugin lib file is refused surface_internal', resolveSurface('plugins/taskboard/lib/store.mjs', policy)?.code === 'surface_internal', JSON.stringify(resolveSurface('plugins/taskboard/lib/store.mjs', policy)))
check('a plugin test file is refused surface_internal', resolveSurface('plugins/test-cases/lib/runner.mjs', policy)?.code === 'surface_internal', '')
check('a case run artefact is refused surface_internal', resolveSurface('docs/cases/runs/mx7z.json', policy)?.code === 'surface_internal', JSON.stringify(resolveSurface('docs/cases/runs/mx7z.json', policy)))
check('a schema/store/mirror/client root file is refused surface_internal', resolveSurface('schema/index.json', policy)?.code === 'surface_internal', JSON.stringify(resolveSurface('schema/index.json', policy)))

// AC-2: public surfaces are accepted.
check('a section 2 component file is accepted', resolveSurface('plugins/taskboard/taskboard.mjs', policy)?.ok === true, '')
check('an allowed tool id and its bare name are accepted', resolveSurface('task_create', policy)?.ok === true && resolveSurface('tool:task_create', policy)?.ok === true, '')
check('a GUIDE command is accepted', resolveSurface('cmd:make verify', policy)?.ok === true, '')
check('the batch with only public surfaces passes', JSON.stringify(assertPublicSurfaces(['plugins/taskboard/taskboard.mjs', 'task_create'], process.cwd())) === JSON.stringify({ ok: true }), '')

// AC-3: the write path refuses a new internal surface; the lint names it and leaves the public one.
const cwd = mkdtempSync(join(tmpdir(), 'w3-driver-'))
mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
mkdirSync(join(cwd, 'profile'), { recursive: true })
writeFileSync(join(cwd, 'docs', 'ARCHITECTURE.md'), '| Таскборд `plugins/taskboard/` | rows |\n')
writeFileSync(join(cwd, 'docs', 'GUIDE.md'), '```\nmake verify\n```\n')
writeFileSync(join(cwd, 'profile', 'cordis.patch.yml'), 'families:\n  backend:\n    allow:\n      - task_create\n')
mkdirSync(join(cwd, 'plugins', 'taskboard'), { recursive: true })
writeFileSync(join(cwd, 'plugins', 'taskboard', 'taskboard.mjs'), '// public component\n')
writeFileSync(join(cwd, 'run.mjs'), 'console.log(1)\n')
const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'backend' })
const exec = { agent: { session: { id: 'sess-backend', header: { cwd, agentPreset: 'backend' } } } }
const human = { what: 'Проверяю, какую поверхность принимает кейс', why: 'Внутренний файл не должен попасть в библиотеку кейсов', status: 'наблюдаю', fromYou: 'Проверить отказ внутренней поверхности' }
const base = { automated: true, testPath: 'run.mjs', runCommand: 'node run.mjs', reqId: 'REQ-1', authorRole: 'backend', failsWhen: 'x', trigger: 'y', oracle: 'z', realism: 'r', realismReviewedBy: 'reviewer', realismReviewedAt: '2026-01-01T00:00:00.000Z', human }
const refused = await tools.case_record.execute({ ...base, title: 'internal', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/lib/store.mjs'] }, exec)
check('case_record refuses the new internal surface', refused?.code === 'surface_internal', JSON.stringify(refused))
check('case_record writes no file for the refused case', existsSync(join(cwd, 'docs', 'cases', 'internal.json')) === false, '')
const accepted = await tools.case_record.execute({ ...base, title: 'public', requirement: 'r', expected: 'e', surfaceFiles: ['plugins/taskboard/taskboard.mjs'] }, exec)
check('case_record accepts a public surface', accepted?.ok === true, JSON.stringify(accepted))
const findings = lintCaseSurfaces([
  { id: 'case-public', surfaceFiles: [{ path: 'plugins/taskboard/taskboard.mjs' }] },
  { id: 'case-internal', surfaceFiles: [{ path: 'plugins/project-state/lib/views.mjs' }] },
], process.cwd())
check('the lint names the guilty case and not the public one', findings.length === 1 && findings[0].caseId === 'case-internal' && findings[0].code === 'surface_internal', JSON.stringify(findings))

// AC-3 named limitation: the legacy names are reported, and the reporting lint still exits 0.
const lintOut = execFileSync('node', ['scripts/lint-case-surfaces.mjs'], { cwd: process.cwd(), encoding: 'utf8' })
const lintLine = /case surfaces: (\d+) case\(s\), (\d+) internal surface name\(s\)/.exec(lintOut)
check('the library lint names the legacy internal names and exits 0', lintLine !== null && Number(lintLine[2]) >= 94, lintLine === null ? lintOut.slice(-200) : lintLine[0])

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(failed.length === 0 ? 0 : 1)
