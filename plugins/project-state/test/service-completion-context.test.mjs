/*
PROOF: the published ccProjectState service exposes completionContext for every workspace
Behavior: apply registers the ccProjectState service; the service completionContext delegates
  to the cached core for the workspace and returns registry current/fingerprint and the plan
  fingerprint/files for a temp project.
Fails when: the published wrapper omits completionContext, or it does not read the requested
  workspace's registry and plan files.
Production path: plugins/project-state/index.mjs (apply, service completionContext),
  plugins/project-state/lib/core.mjs (service.completionContext), lib/completion-context.mjs.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply } from '../index.mjs'

const clock = () => '2026-12-16T00:00:00.000Z'

function host() {
  let provided = null
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { provided = { name, service }; return () => {} },
    effect() { return () => {} },
    commands: { register() {} },
  }
  apply(ctx, { now: clock })
  return provided
}

test('the published service exposes completionContext with registry and plan fingerprints', async () => {
  const cwd = await mkdtemp(join(tmpdir(), 'project-state-completion-service-'))
  await mkdir(join(cwd, 'docs'), { recursive: true })
  await writeFile(join(cwd, 'docs', 'INDEX.md'), '| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n| --- | --- | --- | --- | --- | --- | --- |\n')
  await writeFile(join(cwd, 'PLAN.md'), '# План\n')
  await writeFile(join(cwd, 'UX-PLAN.md'), '# UX\n')
  const provided = host()
  assert.equal(provided.name, 'ccProjectState')
  const service = provided.service
  assert.equal(typeof service.completionContext, 'function', 'the published service exposes completionContext')
  await service.open(cwd).ready
  const context = service.completionContext(cwd, new Date('2026-12-16T00:00:00.000Z'))
  assert.equal(context.registry.current, true)
  assert.match(context.registry.fingerprint, /^[0-9a-f]{64}$/)
  assert.deepEqual(context.registry.problems, [])
  assert.match(context.plan.fingerprint, /^[0-9a-f]{64}$/)
  assert.deepEqual(context.plan.files, ['PLAN.md', 'UX-PLAN.md'])
  const fallback = service.completionContext('', undefined)
  assert.equal(typeof fallback.registry.current, 'boolean', 'an empty cwd falls back to process.cwd()')
})
