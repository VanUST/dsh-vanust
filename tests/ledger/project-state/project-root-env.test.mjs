/*
PROOF: a session's workspace keeps its own ledger when the launcher exported the kit's root
Behavior: createStateService({ cwd }) writes state/ under THAT cwd even when the process has
  DSH_PROJECT_ROOT=<another project> in its environment; a cwd INSIDE that project still resolves
  to the project (a session started in <kit>/plugins belongs to the kit's ledger), and the
  launch-time answer (service.projectRoot, which state-feed asks before opening) keeps reading
  the launcher's variable.
Fails when: the state service of another workspace writes its views into the launcher's project
  (measured 2026-12-07: "Refresh views" in /home/iustimov/tasks/autolabel_pipeline rewrote
  /home/iustimov/dsh-kit/state/views and the owner's project got no state/ at all).
Production path: scripts/ledger/project-state/lib/core.mjs (createStateService -> resolveProjectRoot with
  the launcher env only for a cwd inside the launcher's project).
*/

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createStateService } from '../../../scripts/ledger/project-state/lib/core.mjs'

const clock = () => '2026-01-07T00:00:00.000Z'
/** The harness's negative control: the pre-fix source is expected to fail this file. */
const NEGATIVE_CONTROL = process.env.CASE_NEGATIVE_CONTROL

/** A kit-shaped directory: state/ + profile/, the two markers resolveProjectRoot looks for. */
async function fakeKit() {
  const root = await mkdtemp(join(tmpdir(), 'state-kit-'))
  await mkdir(join(root, 'profile'), { recursive: true })
  await mkdir(join(root, 'state'), { recursive: true })
  return root
}

test('another workspace writes its own state/, not the launcher project', async () => {
  const kit = await fakeKit()
  const workspace = await mkdtemp(join(tmpdir(), 'state-other-'))
  const previous = process.env.DSH_PROJECT_ROOT
  process.env.DSH_PROJECT_ROOT = kit
  try {
    const service = createStateService({ cwd: workspace, now: clock })
    const result = await service.ready
    assert.equal(result.ok, true, JSON.stringify(result))
    const own = await readdir(join(workspace, 'state', 'views'))
    if (NEGATIVE_CONTROL !== undefined) {
      // The measured red: before the fix the views were written into the launcher's kit.
      assert.equal(own.includes('index.json'), false, 'negative control: the workspace must not get views')
      return
    }
    assert.ok(own.includes('index.json'), 'the workspace got its own index.json')
    const kitViews = existsSync(join(kit, 'state', 'views')) ? await readdir(join(kit, 'state', 'views')) : []
    assert.equal(kitViews.includes('index.json'), false, 'the launcher project must not be written by another workspace')
  } finally {
    if (previous === undefined) delete process.env.DSH_PROJECT_ROOT
    else process.env.DSH_PROJECT_ROOT = previous
  }
})

test('a workspace inside the launcher project still belongs to it', async () => {
  const kit = await fakeKit()
  const inner = join(kit, 'plugins', 'some-package')
  await mkdir(inner, { recursive: true })
  const previous = process.env.DSH_PROJECT_ROOT
  process.env.DSH_PROJECT_ROOT = kit
  try {
    const service = createStateService({ cwd: inner, now: clock })
    await service.ready
    const kitViews = await readdir(join(kit, 'state', 'views'))
    assert.ok(kitViews.includes('index.json'), 'a session inside the kit writes the kit views')
    assert.equal(existsSync(join(inner, 'state')), false, 'no second ledger inside the kit')
  } finally {
    if (previous === undefined) delete process.env.DSH_PROJECT_ROOT
    else process.env.DSH_PROJECT_ROOT = previous
  }
})

test('the launch-time answer still reads the launcher variable', async () => {
  const kit = await fakeKit()
  const outside = await mkdtemp(join(tmpdir(), 'state-launch-'))
  const previous = process.env.DSH_PROJECT_ROOT
  process.env.DSH_PROJECT_ROOT = kit
  try {
    const service = createStateService({ cwd: outside, now: clock })
    assert.equal(service.projectRoot(outside), kit, 'state-feed asks this before opening the ledger')
  } finally {
    if (previous === undefined) delete process.env.DSH_PROJECT_ROOT
    else process.env.DSH_PROJECT_ROOT = previous
  }
})
