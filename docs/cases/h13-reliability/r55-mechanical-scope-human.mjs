/*
CASE R-H55 (ARCH-H-23): a mechanical scope edit keeps the existing human layer, and an unexplained
identifier refusal names the identifier and the way to fix it.
Inputs: the taskboard tools (task_create, task_update) on a temp workspace, and the shared human-layer
check from the host adapter.
Oracle (REQ-111 AC-1..AC-3): task_update with only scope keeps the stored human fields; the refusal for
an unglossed identifier names the actual identifier and how to explain it; task_create with human is
refused with that explanation, and accepts the human once the identifier is explained.
Fails when: a scope-only edit demands human again, the refusal names a wrong/absent identifier or no fix,
or an explained identifier word is still rejected.
*/
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { apply as applyTaskboard } from '../../../plugins/taskboard/taskboard.mjs'
import { humanFieldProblem } from '../../../plugins/host-kit/index.mjs'

const HUMAN = { what: 'проверка правки области', why: 'нужен человеческий слой', status: 'открыто', fromYou: 'ничего' }

function mount() {
  const dir = mkdtempSync(join(tmpdir(), 'h13-r55-'))
  mkdirSync(join(dir, '.dsh'), { recursive: true })
  const boardPath = join(dir, 'taskboard.json')
  writeFileSync(boardPath, JSON.stringify({ version: 1, revision: 1, tasks: [] }, null, 2) + '\n')
  const registry = new Map()
  const tools = new Map()
  const ctx = {
    logger: { warn() {}, info() {} },
    provide(name, service) { registry.set(name, service); return service },
    effect(fn) { fn(); return () => {} },
    on() {},
    get() { return undefined },
    tools: { register(tool) { if (typeof tool?.name === 'string') tools.set(tool.name, tool); return () => {} } },
    commands: { register() { return () => {} } },
  }
  applyTaskboard(ctx, { file: boardPath, linksFile: join(dir, 'links.json'), lockWaitMs: 1000 })
  const call = (name, args) => tools.get(name).execute(args, { agent: { id: 'chat-1', session: { header: { cwd: dir } } } })
  return { dir, service: registry.get('taskboard'), call }
}

// AC-1: a scope-only update keeps the stored human layer without retyping it.
{
  const { dir, service, call } = mount()
  const created = service.create(dir, { title: 'правка области', role: 'BACKEND', chatId: 'chat-1', reqId: 'REQ-1', scope: ['plugins/a.mjs'], human: HUMAN })
  const before = service.get(dir, created.id)
  const updated = await call('task_update', { id: created.id, expectedRevision: before.revision, scope: ['plugins/a.mjs', 'plugins/b.mjs'] })
  assert.equal(updated?.ok, true, 'AC-1: a scope-only update without human is accepted: ' + JSON.stringify(updated))
  const afterScoped = service.get(dir, created.id)
  assert.deepEqual(afterScoped.human, HUMAN, 'AC-1: the stored human layer is preserved by the scope-only update')
  assert.deepEqual(afterScoped.scope, ['plugins/a.mjs', 'plugins/b.mjs'], 'AC-1: the scope change is applied')
}

// AC-2: the unglossed identifier refusal names the identifier found in the text and how to fix it.
{
  const dir = mkdtempSync(join(tmpdir(), 'h13-r55-gloss-'))
  const refused = humanFieldProblem({ ...HUMAN, fromYou: 'запусти case_run для проверки' }, dir)
  assert.equal(refused.ok, false, 'AC-2: an unexplained identifier is refused')
  assert.equal(refused.code, 'human_identifier_unglossed', 'AC-2: the refusal names human_identifier_unglossed')
  assert.match(String(refused.message), /case_run/, 'AC-2: the refusal names the identifier found in the text')
  assert.match(String(refused.message), /what it does/, 'AC-2: the refusal says how to explain the identifier')
  assert.match(String(refused.message), /TERMINOLOGY\.md/, 'AC-2: the refusal names the glossary alternative')
}

// AC-3: task_create does not reject identifier words without explanation, and accepts an explained one.
{
  const { dir, service, call } = mount()
  const unglossed = await call('task_create', {
    title: 'идентификатор в human',
    role: 'BACKEND',
    reqId: 'REQ-1',
    human: { ...HUMAN, fromYou: 'запусти case_run для проверки' },
  })
  assert.equal(unglossed?.ok, false, 'AC-3: task_create refuses an unexplained identifier')
  assert.equal(unglossed?.code, 'human_identifier_unglossed', 'AC-3: the refusal is human_identifier_unglossed')
  assert.match(String(unglossed?.message), /case_run/, 'AC-3: the refusal names the identifier')
  assert.match(String(unglossed?.message), /what it does/i, 'AC-3: the refusal explains how to fix it')

  const explained = await call('task_create', {
    title: 'идентификатор с объяснением',
    role: 'BACKEND',
    reqId: 'REQ-1',
    human: { ...HUMAN, fromYou: 'запусти case_run (прогоняет кейс) для проверки' },
  })
  assert.ok(explained?.ok !== false && typeof explained?.id === 'string', 'AC-3: task_create accepts an explained identifier word: ' + JSON.stringify(explained).slice(0, 300))
  const stored = service.get(dir, explained.id)
  assert.equal(stored.human?.fromYou, 'запусти case_run (прогоняет кейс) для проверки', 'AC-3: the explained human layer is stored')
}

assert.ok(!process.env.CASE_NEGATIVE_CONTROL, 'CASE_NEGATIVE_CONTROL: ' + process.env.CASE_NEGATIVE_CONTROL)
console.log(JSON.stringify({ ok: true, case: 'R-H55', scopeOnlyKeptHuman: true, refusalNamesIdentifierAndFix: true, explainedAccepted: true }))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({
    metrics: { passed: 1 },
    coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'],
    notes: 'R-H55: scope-only update kept human; identifier refusal names case_run and fix; explained identifier accepted',
  }))
}
