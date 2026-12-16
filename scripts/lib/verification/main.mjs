import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { KIT, SCRATCH, results, check } from './context.mjs'
import { harness, load, oldTree, preFixRef, recordCase, session, task } from './tree.mjs'

export async function main(SCENARIOS) {
  mkdirSync(SCRATCH, { recursive: true })
  let oldRoot = ''
  let preFixLog = 'unresolved'
  try {
    const preFix = preFixRef()
    preFixLog = `${preFix.slice(0, 7)}: ${String(spawnSync('git', ['-C', KIT, 'log', '-1', '--format=%s', preFix], { encoding: 'utf8' }).stdout ?? '').trim()}`
    oldRoot = oldTree(preFix)
    const [now, before] = await Promise.all([load(KIT), load(oldRoot)])
    // P1: the tester seat, its write scope, and the red that counts.
    const { PRESET_IDS, presetForRole } = await import(pathToFileURL(join(KIT, 'plugins/orchestrator/orchestrator.mjs')).href)
    check('P1: TESTER is a child preset and QA/TESTER map to it', PRESET_IDS.includes('tester') && presetForRole('QA') === 'tester' && presetForRole('TESTER') === 'tester', `${PRESET_IDS.length} presets`)
    const guard = await import(pathToFileURL(join(KIT, 'plugins/proof-guard/proof-guard.mjs')).href)
    const guardHandlers = []
    guard.apply({ on: (event, handler) => { if (event === 'tools/pre-execute') guardHandlers.push(handler) }, get: () => undefined, logger: { warn() {} } }, {
      mode: 'deny',
      roles: { tester: { allow: ['docs/cases/', 'test/', 'tests/', '**/*.test.*', '**/*.spec.*'] } },
    })
    const guardCwd = mkdtempSync(join(tmpdir(), 'iv-guard-'))
    // The guard registers more than one pre-execute listener (the scope and the shell audit):
    // run them in order, as the tool pipeline does.
    const guardExec = async (name, path, content = '') => {
      const exec = { name, arguments: { file_path: path, content, new_string: content }, agent: { session: { header: { cwd: guardCwd, agentPreset: 'tester', id: 'sess-guard' } } } }
      const step = async (index) => (index >= guardHandlers.length ? { kind: 'allow' } : guardHandlers[index](exec, () => step(index + 1)))
      return step(0)
    }
    const productWrite = await guardExec('write', join(guardCwd, 'src', 'probe.mjs'), 'export default 1\n')
    check('P1: the TESTER cannot write product code', productWrite?.kind === 'deny' && /WRITE_SCOPE/.test(String(productWrite?.reason)), String(productWrite?.kind))
    // B1: a path that starts with an allowed PREFIX and climbs out is still the product file.
    const climb = await guardExec('write', 'docs/cases/../../src/app.mjs', 'export default 1\n')
    check('P1/B1: a path climbing out of the case root is refused', climb?.kind === 'deny' && /WRITE_SCOPE/.test(String(climb?.reason)), String(climb?.kind))
    // W1: a "wrong product" that is an empty directory is refused before a byte is measured.
    const w1 = harness(now)
    const w1Row = task(w1)
    const w1Case = await recordCase(w1, w1Row.id, 'tester', 'The probe passes')
    const emptyTree = join(w1.cwd, 'empty-tree')
    mkdirSync(emptyTree, { recursive: true })
    const emptyRed = await w1.tools.case_run.execute({ id: w1Case.id, expectedRevision: w1Case.revision, mode: 'red', redSource: 'wrong-product', cwd: emptyTree }, session(w1.cwd, 'tester'))
    check('P1/W1: a wrong-product red in an empty tree is refused', emptyRed.ok === false && emptyRed.code === 'WRONG_PRODUCT_TREE_INVALID', String(emptyRed.code ?? emptyRed.ok))
    const caseWrite = await guardExec('write', join(guardCwd, 'docs', 'cases', 'probe.json'), '{}')
    const testWrite = await guardExec('write', join(guardCwd, 'test', 'probe.test.mjs'), '/*\nPROOF: x\nBehavior: y\nFails when: z\n*/\n')
    check('P1: the TESTER may write its case and a PROOF header test', caseWrite?.kind === 'allow' && testWrite?.kind === 'allow', `${String(caseWrite?.kind)}/${String(testWrite?.kind)}`)
    rmSync(guardCwd, { recursive: true, force: true })

    for (const scenario of SCENARIOS) {
      let fresh
      let old
      try {
        fresh = await scenario.run(now)
      } catch (error) {
        check(`${scenario.id}: the new tree runs the scenario`, false, String(error?.message ?? error))
        continue
      }
      try {
        old = await scenario.run(before)
      } catch (error) {
        check(`${scenario.id}: the pre-fix tree runs the scenario`, false, String(error?.message ?? error))
        continue
      }
      const wanted = scenario.expect === 'accepted'
      const newOk = fresh.accepted === wanted
      const said = typeof fresh.message === 'string' && fresh.message !== '' ? ` · "${fresh.message}"` : ''
      check(`${scenario.id}: the new tree ${wanted ? 'accepts' : 'refuses'} it`, newOk, `${fresh.code}${fresh.status ? ` · case ${fresh.status}` : ''}${fresh.edit ? ` · ${fresh.edit}` : ''}${fresh.rerun ? ` · ${fresh.rerun}` : ''}${said}`)
      if (!wanted) {
        // The red half: the SAME sequence against the pre-fix tree must get through, or this
        // scenario was never a bypass and its refusal here proves nothing.
        check(`${scenario.id}: the pre-fix tree accepted the bypass (the red)`, old.accepted === true, `${old.code}${old.status ? ` · case ${old.status}` : ''}${old.edit ? ` · ${old.edit}` : ''}${old.rerun ? ` · ${old.rerun}` : ''}`)
      } else {
        check(`${scenario.id}: the pre-fix tree accepts it too (the gate is not simply always red)`, old.accepted === true, old.code)
      }
    }
  } finally {
    if (oldRoot !== '') rmSync(oldRoot, { recursive: true, force: true })
  }
  const failed = results.filter((entry) => !entry.ok)
  const bypasses = SCENARIOS.filter((scenario) => scenario.expect === 'blocked').length
  console.log(`\n${results.length - failed.length}/${results.length} checks held: ${bypasses} bypass(es) refused here and accepted by the pre-fix tree (${preFixLog}), 1 independent run accepted in both trees`)
  if (failed.length > 0) {
    console.log(`FAILED: ${failed.map((entry) => entry.name).join('; ')}`)
    process.exit(1)
  }
  console.log('independent verification: every bypass is refused and the independent run still passes')
  process.exit(0)
}
