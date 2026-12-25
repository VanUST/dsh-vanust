/*
PURPOSE   R-BUG-5 (B4): task_batch exposes the same create fields as task_create, both APIs
          accept string acceptance and delegate_task keeps title optional on an attach; a measured
          wrong-product red survives case_verify; case_run works from a subdirectory; case_repin
          re-pins the shared driver and clears verified/redFirst with a repin history entry.
INPUTS    Real tool registrations and services on a temporary case library under /tmp; a wrong
          tree outside the workspace for the measured red.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-2; exit 1 names the failed step.
*/
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { copyFileSync, symlinkSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { registerApplyTools } from '../../../plugins/taskboard/lib/apply-tools.mjs'
import { createDelegateTask } from '../../../plugins/orchestrator/lib/orch-delegate-schema.mjs'
import { createTools } from '../../../plugins/test-cases/lib/test-cases-tools.mjs'
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const install = join(dirname(process.execPath), '..', 'lib', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'profile-boot.js')
const template = join(process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh', 'profiles', 'web')
async function testerAllow(patchFile) {
  const home = mkdtempSync(join(tmpdir(), 'h27-b4-profile-'))
  try {
    const pdir = join(home, 'profiles', 'web')
    mkdirSync(pdir, { recursive: true })
    copyFileSync(patchFile, join(pdir, 'cordis.patch.yml'))
    copyFileSync(join(template, 'package.json'), join(pdir, 'package.json'))
    writeFileSync(join(pdir, 'cordis.yml'), '[]\n')
    symlinkSync(join(template, 'node_modules'), join(pdir, 'node_modules'), 'dir')
    process.env.DSH_HOME = home
    const { prepareProfile } = await import(pathToFileURL(install).href)
    const profile = prepareProfile('web', true)
    const found = []
    const walk = (value) => {
      if (!value || typeof value !== 'object') return
      if (Array.isArray(value)) { for (const item of value) walk(item); return }
      if (value.tester && Array.isArray(value.tester.allow)) found.push(value.tester.allow)
      for (const item of Object.values(value)) walk(item)
    }
    for (const layer of profile.layers ?? []) walk(layer.patches ?? [])
    walk(profile.patches ?? [])
    return found
  } finally { rmSync(home, { recursive: true, force: true }) }
}
const HUMAN = { what: 'проверка поведения API', why: 'нужен человеческий слой', status: 'проверено', fromYou: 'ничего' }
const exec = (cwd, preset = 'tester') => ({ agent: { session: { id: 'sess-' + preset, header: { cwd, agentPreset: preset } } } })
let failed = null; let step = 'start'; let dir = null
let toolBasis = null
try {
  step = 'task-create-and-batch-schema'
  const defs = []
  registerApplyTools({ ctx: { tools: { register: (d) => { defs.push(d); return d } } }, out: () => ({ schema: { type: 'json' }, render: () => [{ type: 'text', text: '' }] }), rootOf: () => process.cwd(), service: {}, workspaceScope: () => '' })
  const taskCreate = defs.find((d) => d.name === 'task_create')
  const taskBatch = defs.find((d) => d.name === 'task_batch')
  assert.ok(taskCreate && taskBatch, 'task_create and task_batch are registered')
  assert.equal(taskCreate.parameters.properties.acceptance.items.type, 'string', 'task_create accepts acceptance strings')
  const items = taskBatch.parameters.properties.operations.items.properties
  assert.equal(items.acceptance.items.type, 'string', 'task_batch accepts acceptance strings')
  for (const key of ['verification', 'changeClass', 'human']) assert.ok(items[key], 'task_batch create accepts ' + key)

  step = 'delegate-title-and-acceptance'
  const delegate = createDelegateTask({})
  const props = delegate.parameters.properties
  assert.equal(props.acceptance.items.type, 'string', 'delegate_task accepts acceptance strings')
  assert.ok(props.title && props.title.required !== true, 'delegate_task title is optional when taskId is supplied')

  step = 'tester-allow-list'
  for (const patch of [join(root, 'profile', 'cordis.patch.yml')]) {
    const allows = await testerAllow(patch)
    assert.ok(allows.length > 0, 'the effective profile declares the tester allow-list: ' + patch)
    assert.ok(allows.some((allow) => allow.includes('case_repin')), 'the effective tester allow-list includes case_repin: ' + patch)
  }

  step = 'case-red-verify-and-subdir-run'
  dir = mkdtempSync(join(tmpdir(), 'h27-b4-'))
  mkdirSync(join(dir, 'docs', 'cases'), { recursive: true })
  const probe = "import { readFileSync } from 'node:fs'; if (readFileSync(new URL('./surface.txt', import.meta.url), 'utf8').trim() !== 'v1') process.exit(1); console.log('probe ok')\n"
  writeFileSync(join(dir, 'probe.mjs'), probe)
  writeFileSync(join(dir, 'surface.txt'), 'v1\n')
  const wrong = mkdtempSync(join(tmpdir(), 'h27-b4-wrong-'))
  writeFileSync(join(wrong, 'probe.mjs'), probe)
  writeFileSync(join(wrong, 'surface.txt'), 'v2\n')
  execFileSync('git', ['init', '-q'], { cwd: wrong })
  execFileSync('git', ['-C', wrong, 'add', '.'], { stdio: 'ignore' })
  execFileSync('git', ['-C', wrong, '-c', 'user.email=test@example.invalid', '-c', 'user.name=test', 'commit', '-q', '-m', 'wrong product'], { stdio: 'ignore' })
  const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'tester' })
  const made = await tools.case_record.execute({ human: HUMAN, title: 'B4 probe', requirement: 'B4 API behavior', expected: 'the probe exits 0', automated: true, testPath: 'probe.mjs', runCommand: 'node probe.mjs', reqId: 'R-BUG-5', authorRole: 'tester', surfaceFiles: ['surface.txt'], failsWhen: 'the probe exits non-zero', trigger: 'node probe.mjs', oracle: 'the probe exits 0', realism: 'B4 API acceptance', realismReviewedBy: 'orchestrator', realismReviewedAt: '2026-12-23T00:00:00.000Z', tags: ['b4'], negativeControl: 'break' }, exec(dir, 'tester'))
  assert.equal(made.ok, true, 'the temporary case is recorded: ' + JSON.stringify(made))
  const id = made.id ?? made.case?.id
  let rec = await tools.case_get.execute({ id }, exec(dir, 'tester'))
  const red = await tools.case_run.execute({ id, expectedRevision: rec.case.revision, mode: 'red', redSource: 'wrong-product', cwd: wrong }, exec(dir, 'tester'))
  assert.equal(red.ok, true, 'the wrong-product red is measured: ' + JSON.stringify(red))
  rec = await tools.case_get.execute({ id }, exec(dir, 'tester'))
  const before = rec.case.redFirst
  assert.equal(before?.source, 'wrong-product'); assert.equal(before?.redSource, 'runner')
  const manual = await tools.case_verify.execute({ id, expectedRevision: rec.case.revision, passed: true, evidence: { command: 'node probe.mjs', output: 'probe ok', exitCode: 0, cwd: dir } }, exec(dir, 'reviewer'))
  assert.equal(manual.ok, true, 'manual observation is recorded: ' + JSON.stringify(manual))
  rec = await tools.case_get.execute({ id }, exec(dir, 'tester'))
  assert.deepEqual(rec.case.redFirst, before, 'case_verify does not overwrite the measured wrong-product red')
  mkdirSync(join(dir, 'sub'), { recursive: true })
  const green = await tools.case_run.execute({ id, expectedRevision: rec.case.revision }, exec(join(dir, 'sub'), 'reviewer'))
  assert.equal(green.ok, true, 'case_run runs from a subdirectory: ' + JSON.stringify(green))

  step = 'case-repin'
  assert.equal(typeof tools.case_repin?.execute, 'function', 'case_repin is a registered tester tool')
  writeFileSync(join(dir, 'probe.mjs'), probe + '// changed shared bytes\n')
  rec = await tools.case_get.execute({ id }, exec(dir, 'tester'))
  const oldHash = rec.case.testHash
  const pinned = await tools.case_repin.execute({ testPath: 'probe.mjs', reason: 'shared driver changed; re-pin the temp case' }, exec(dir, 'tester'))
  assert.equal(pinned.ok, true, 'case_repin succeeds: ' + JSON.stringify(pinned))
  rec = await tools.case_get.execute({ id }, exec(dir, 'tester'))
  assert.notEqual(rec.case.testHash, oldHash, 'case_repin changes the test hash')
  assert.equal(rec.case.status, 'stale', 'case_repin puts the verified case into stale')
  assert.ok(Array.isArray(rec.case.history) && rec.case.history.some((entry) => entry.action === 'repin' || entry.kind === 'repin'), 'case_repin leaves a repin history entry')
  assert.ok(rec.case.redFirst == null || rec.case.redFirst === '' || rec.case.redFirst === null, 'case_repin clears the measured redFirst')
  console.log(JSON.stringify({ ok: true, check: 'h27-b4', batch: ['verification', 'changeClass', 'human'], redPreserved: true, subdir: true, repin: true }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h27-b4', failedAt: step, message: e instanceof Error ? e.message.slice(0, 900) : String(e) })) } finally { if (dir) rmSync(dir, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
