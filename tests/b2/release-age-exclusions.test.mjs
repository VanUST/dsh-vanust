/*
PROOF: the approvals in the profile's pnpm-workspace.yaml survive a kit convergence
Behavior: kit-update's installFiles writes the kit's pnpm-workspace.yaml over the machine's,
  but carries over the `minimumReleaseAgeExclude` rows the machine already had - the rows a
  plugin writes when it installs itself inside pnpm 11's supply-chain window. The kit's own
  rows stay, the machine's rows are appended once, rows already present are not duplicated, a
  row folded over several lines is carried as one line, and a machine file with no such rows
  (or no file at all) is replaced by the kit's copy byte for byte.
Fails when: the copy erases the machine's rows (measured 2026-12-19: the next convergence was
  refused with ERR_PNPM_MINIMUM_RELEASE_AGE_VIOLATION for dsh-mobile-tailcat-*@1.1.14, a
  version the machine had already trusted), a row is duplicated, a folded row is written back
  broken, or the kit's own rows are dropped.
Production path: scripts/lib/kit-update/inventory.mjs (readReleaseAgeExclusions,
  withReleaseAgeExclusions, installFiles), called by kit-update --apply.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { installFiles } from '../../scripts/lib/kit-update/inventory.mjs'

const KIT_WORKSPACE = [
  'packages:',
  '  - .',
  '',
  'nodeLinker: hoisted',
  'allowBuilds:',
  '  node-pty: true',
  'minimumReleaseAgeExclude:',
  '  - cc-safety-net@2.9.3',
  '  - dsh-mobile-plugin',
  '',
].join('\n')

function temp(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

// The kit's own file plus a machine profile dir holding whatever the scenario wrote there.
function converge(t, machineText) {
  const root = temp(t, 'b2-release-age-')
  const src = join(root, 'kit-pnpm-workspace.yaml')
  writeFileSync(src, KIT_WORKSPACE)
  const home = join(root, 'home')
  const dst = join(home, 'profiles', 'web', 'pnpm-workspace.yaml')
  mkdirSync(join(home, 'profiles', 'web'), { recursive: true })
  if (machineText !== null) writeFileSync(dst, machineText)
  installFiles({
    items: { profile: [{ id: 'pnpm-workspace.yaml', src, dst: 'profiles/web/pnpm-workspace.yaml', hash: 'h' }], rules: [] },
    home,
    profile: 'web',
  })
  return readFileSync(dst, 'utf8')
}

const excludeRows = (text) => {
  const lines = text.split('\n')
  const at = lines.findIndex((line) => /^minimumReleaseAgeExclude\s*:/.test(line))
  assert.notEqual(at, -1, 'the written file has no minimumReleaseAgeExclude block')
  const rows = []
  for (let i = at + 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '' || !/^\s/.test(lines[i])) break
    rows.push(lines[i].trim())
  }
  return rows
}

test('the rows the machine trusted survive the kit copy, once each', (t) => {
  const machine = KIT_WORKSPACE.replace(
    'minimumReleaseAgeExclude:',
    'minimumReleaseAgeExclude:\n  - dsh-mobile-tailcat-linux-x64@1.1.14\n  - dsh-mobile-tailcat-darwin-arm64@1.1.14',
  )
  const written = converge(t, machine)
  assert.deepEqual(excludeRows(written), [
    '- cc-safety-net@2.9.3',
    '- dsh-mobile-plugin',
    '- dsh-mobile-tailcat-linux-x64@1.1.14',
    '- dsh-mobile-tailcat-darwin-arm64@1.1.14',
  ], 'the exclude block lost a row or duplicated one')
  assert.equal(written.includes('allowBuilds:\n  node-pty: true'), true, 'the kit file was not the base')
})

test('a row the kit already names is not repeated', (t) => {
  const machine = KIT_WORKSPACE.replace('dsh-mobile-plugin', 'dsh-mobile-plugin@0.5.205')
  const written = converge(t, `${machine}  - dsh-mobile-plugin\n`)
  assert.equal(excludeRows(written).filter((row) => row === '- dsh-mobile-plugin').length, 1, 'the kit row was duplicated')
  assert.equal(excludeRows(written).includes('- dsh-mobile-plugin@0.5.205'), true, 'the machine row was dropped')
})

test('a row folded over two lines is carried as one line', (t) => {
  const machine = KIT_WORKSPACE.replace(
    'minimumReleaseAgeExclude:',
    'minimumReleaseAgeExclude:\n  - dsh-mobile-plugin@0.5.205 ||\n    dsh-mobile-plugin@0.5.204',
  )
  const written = converge(t, machine)
  assert.equal(excludeRows(written).includes('- dsh-mobile-plugin@0.5.205 || dsh-mobile-plugin@0.5.204'), true,
    'the folded row was written back broken')
  assert.equal(written.includes('\n    dsh-mobile-plugin@0.5.204'), false, 'the continuation line survived')
})

test('flow-form rows on the machine are read and land in the kit block', (t) => {
  const machine = KIT_WORKSPACE.replace(
    /minimumReleaseAgeExclude:[\s\S]*$/,
    'minimumReleaseAgeExclude: [dsh-mobile-tailcat-linux-x64@1.1.14]\n',
  )
  const written = converge(t, machine)
  assert.equal(excludeRows(written).includes('- dsh-mobile-tailcat-linux-x64@1.1.14'), true,
    'a flow-form machine row was dropped')
})

test('a machine with no approval rows gets the kit copy byte for byte', (t) => {
  assert.equal(converge(t, 'packages:\n  - .\n'), KIT_WORKSPACE, 'a plain machine file was not replaced by the kit copy')
  assert.equal(converge(t, null), KIT_WORKSPACE, 'a fresh machine did not get the kit file')
})
