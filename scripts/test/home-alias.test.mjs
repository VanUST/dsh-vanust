/*
PROOF: an old installation keeps its home visible at ~/.dsh for a bare dsh web
Behavior: when DSH_HOME is unset, ~/.dsh is absent and the legacy ~/.npm/dsh has profiles,
  ensureHomeAlias links ~/.dsh to the legacy directory (directory symlink/junction) and exposes
  storages/workspace.json; a second run is present and writes nothing. An existing ~/.dsh with
  profiles is untouched; an existing directory without profiles is warned about and not replaced;
  DSH_HOME set skips the alias. The CLI --check reports would-create without writing.
Fails when: the alias hides the old workspace, clobbers an existing ~/.dsh, or the check writes.
Production path: scripts/home-alias.mjs (homeAliasState, ensureHomeAlias), called by
  scripts/lib/kit-update/main.mjs and start.sh/start.ps1.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureHomeAlias, homeAliasState } from '../home-alias.mjs'

function oldLayout() {
  const home = mkdtempSync(join(tmpdir(), 'home-alias-'))
  mkdirSync(join(home, '.npm', 'dsh', 'profiles', 'web'), { recursive: true })
  mkdirSync(join(home, '.npm', 'dsh', 'storages'), { recursive: true })
  writeFileSync(join(home, '.npm', 'dsh', 'storages', 'workspace.json'), '{"workspaces":[{"id":"w1"}]}\n')
  return home
}

test('an old layout with no ~/.dsh gets the alias, workspace visible, second run present', () => {
  const home = oldLayout()
  const canonical = join(home, '.dsh')
  const legacy = join(home, '.npm', 'dsh')
  const first = ensureHomeAlias({ home, env: {} })
  assert.equal(first.state, 'created')
  assert.equal(lstatSync(canonical).isSymbolicLink(), true)
  assert.equal(realpathSync(canonical), realpathSync(legacy))
  assert.equal(existsSync(join(canonical, 'storages', 'workspace.json')), true)
  assert.match(readFileSync(join(canonical, 'storages', 'workspace.json'), 'utf8'), /"w1"/)
  const second = ensureHomeAlias({ home, env: {} })
  assert.equal(second.state, 'present')
  assert.equal(lstatSync(canonical).isSymbolicLink(), true)
})

test('an existing ~/.dsh with profiles is untouched', () => {
  const home = oldLayout()
  const canonical = join(home, '.dsh')
  mkdirSync(join(canonical, 'profiles', 'web'), { recursive: true })
  writeFileSync(join(canonical, 'marker.txt'), 'keep')
  const result = ensureHomeAlias({ home, env: {} })
  assert.equal(result.state, 'present')
  assert.equal(lstatSync(canonical).isSymbolicLink(), false)
  assert.equal(readFileSync(join(canonical, 'marker.txt'), 'utf8'), 'keep')
})

test('an existing empty or non-profile ~/.dsh is warned about and never clobbered', () => {
  for (const nonEmpty of [false, true]) {
    const home = oldLayout()
    const canonical = join(home, '.dsh')
    mkdirSync(canonical)
    if (nonEmpty) writeFileSync(join(canonical, 'keep.txt'), 'mine')
    const plan = ensureHomeAlias({ home, env: {} })
    assert.equal(plan.state, 'blocked')
    assert.match(plan.reason, /DSH_HOME/)
    assert.match(plan.reason, /\.npm/)
    assert.equal(lstatSync(canonical).isSymbolicLink(), false)
    if (nonEmpty) assert.equal(readFileSync(join(canonical, 'keep.txt'), 'utf8'), 'mine')
  }
})

test('DSH_HOME set skips the alias', () => {
  const home = oldLayout()
  const plan = ensureHomeAlias({ home, env: { DSH_HOME: join(home, 'explicit') } })
  assert.equal(plan.state, 'skipped')
  assert.equal(existsSync(join(home, '.dsh')), false)
})

test('the CLI --check reports would-create without writing and --apply creates the link', () => {
  const home = oldLayout()
  const env = { ...process.env, HOME: home, USERPROFILE: home, DSH_HOME: '' }
  const script = fileURLToPath(new URL('../home-alias.mjs', import.meta.url))
  const checked = spawnSync(process.execPath, [script, '--check'], { env, encoding: 'utf8' })
  assert.equal(checked.status, 0, checked.stderr)
  assert.match(checked.stdout, /would-create/)
  assert.equal(existsSync(join(home, '.dsh')), false)
  const applied = spawnSync(process.execPath, [script, '--apply'], { env, encoding: 'utf8' })
  assert.equal(applied.status, 0, applied.stderr)
  assert.match(applied.stdout, /created/)
  assert.equal(lstatSync(join(home, '.dsh')).isSymbolicLink(), true)
})
