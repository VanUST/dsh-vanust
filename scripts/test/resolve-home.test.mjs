/*
PROOF: resolveHome picks DSH_HOME, canonical ~/.dsh, or the legacy ~/.npm/dsh alias
Behavior: DSH_HOME wins; otherwise ~/.dsh is canonical; the legacy ~/.npm/dsh is used only
  when ~/.dsh has no profiles directory and the legacy home does.
Fails when: DSH_HOME is ignored, the canonical home loses to the legacy home when it has
  profiles, or the legacy fallback stops working for an installed machine.
Production path: scripts/session/session-log.mjs (resolveHome) used by kit-update, provision-tools,
  rtk and the session scripts.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveHome } from '../session/session-log.mjs'

test('resolveHome prefers DSH_HOME, then canonical ~/.dsh, with the legacy profile fallback', async () => {
  const original = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
  const root = await mkdtemp(join(tmpdir(), 'resolve-home-'))
  const setHome = (value) => { process.env.HOME = value; process.env.USERPROFILE = value; delete process.env.DSH_HOME }
  try {
    setHome(root)
    process.env.DSH_HOME = join(root, 'explicit')
    assert.equal(resolveHome(), join(root, 'explicit'))

    setHome(root)
    assert.equal(resolveHome(), join(root, '.dsh'), 'without profiles ~/.dsh is the canonical home')

    await mkdir(join(root, '.npm', 'dsh', 'profiles'), { recursive: true })
    assert.equal(resolveHome(), join(root, '.npm', 'dsh'), 'the legacy home is used when ~/.dsh has no profiles')

    await mkdir(join(root, '.dsh', 'profiles'), { recursive: true })
    assert.equal(resolveHome(), join(root, '.dsh'), 'once ~/.dsh has profiles it wins over the legacy alias')
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await rm(root, { recursive: true, force: true })
  }
})

test('an old installation with profiles and workspace registry keeps using the legacy home', async () => {
  const original = { HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE, DSH_HOME: process.env.DSH_HOME }
  const root = await mkdtemp(join(tmpdir(), 'resolve-old-layout-'))
  try {
    await mkdir(join(root, '.npm', 'dsh', 'profiles', 'web'), { recursive: true })
    await mkdir(join(root, '.npm', 'dsh', 'storages'), { recursive: true })
    await writeFile(join(root, '.npm', 'dsh', 'storages', 'workspace.json'), '{"workspaces":[]}\n')
    process.env.HOME = root
    process.env.USERPROFILE = root
    delete process.env.DSH_HOME
    assert.equal(resolveHome(), join(root, '.npm', 'dsh'), 'the old profiles home wins over a missing ~/.dsh')
    assert.equal(existsSync(join(resolveHome(), 'storages', 'workspace.json')), true, 'the old workspace registry is still reachable')
    const provisioned = spawnSync(process.execPath, ['--input-type=module', '-e', "import { DSH_HOME } from './scripts/lib/provision-tools/core.mjs'; console.log(DSH_HOME)"], {
      cwd: process.cwd(), env: { ...process.env, HOME: root, USERPROFILE: root, DSH_HOME: '' }, encoding: 'utf8',
    })
    assert.equal(provisioned.status, 0, provisioned.stderr)
    assert.equal(provisioned.stdout.trim(), join(root, '.npm', 'dsh'))
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await rm(root, { recursive: true, force: true })
  }
})
