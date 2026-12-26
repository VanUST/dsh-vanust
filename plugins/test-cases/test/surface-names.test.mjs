/*
PROOF: a case surface names a component by id or by name, and the refusal lists what it may write
Behavior: the surface resolver of docs/cases accepts a component of docs/ARCHITECTURE.md twice - by
  its id (the path in the table) and by its name (the words before the path), with case folded - and
  a component written by name is stored and hashed as that component's path, so the case still goes
  stale when the component changes. The refusal names the components of the §2 table (id and name),
  the allowed tools and the GUIDE commands, and prints the refused value once. The catalogue is
  that one table: a test path or a call cited in another table of the document is not a component
  and is not offered as a legal surface.
Fails when: a name is refused although the table describes that component (the owner's db-ui), a
  name is stored without a hash, the refusal hides the allowed values or repeats the refused value
  in parentheses, a case may name a plugin implementation file, or the catalogue offers a path from
  another table (tests/w3/surface.test.mjs, ctx.on('agent/created')). A component table of another
  workspace is found by its heading word «Компоненты», and an id may have no slash: the row
  `db-ui` (порт 14084) is a component whose own name is the surface, and CAS `objects/` is
  named either by cas or by objects.
Production path: plugins/test-cases/lib/surface.mjs (surfacePolicy, resolveSurface,
  canonicalSurfaces); plugins/test-cases/test-cases.mjs case_record/case_update.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resolveSurface, surfacePolicy } from '../lib/surface.mjs'
import { createTools } from '../test-cases.mjs'

/** A workspace whose ARCHITECTURE.md describes three components by name and by path. */
function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'surface-names-'))
  mkdirSync(join(cwd, 'docs', 'cases'), { recursive: true })
  mkdirSync(join(cwd, 'profile'), { recursive: true })
  writeFileSync(join(cwd, 'docs', 'ARCHITECTURE.md'), [
    '## 2. Компоненты, владельцы, контракты',
    '',
    '| Компонент и путь | Что держит → кому отдаёт |',
    '|---|---|',
    '| db-ui `apps/db-ui/` | экран разметки → служба |',
    '| Служба разметки `services/label/` | разметка → база |',
    '| Кейсы `plugins/test-cases/`, `docs/cases/` | запись, прогон → тестировщик |',
    '',
    'Поверхность кейса — компонент таблицы, а не его файлы реализации.',
    '',
    '## 3. Шов харнесса',
    '',
    '| Остальные вызовы | Проверка |',
    '|---|---|',
    "| `ctx.on('agent/created')`, `session/event` | `tests/w3/surface.test.mjs` |",
    '| `ctx.subagents.sendMessage(...)` | `test/delegation-basis.test.mjs` |',
    '',
  ].join('\n'))
  writeFileSync(join(cwd, 'docs', 'GUIDE.md'), '```\nmake verify\n```\n')
  writeFileSync(join(cwd, 'profile', 'cordis.patch.yml'), 'families:\n  backend:\n    allow:\n      - analysis_check\n')
  mkdirSync(join(cwd, 'apps', 'db-ui'), { recursive: true })
  writeFileSync(join(cwd, 'apps', 'db-ui', 'index.mjs'), 'export {}\n')
  mkdirSync(join(cwd, 'services', 'label'), { recursive: true })
  writeFileSync(join(cwd, 'services', 'label', 'index.mjs'), 'export {}\n')
  writeFileSync(join(cwd, 'run.mjs'), 'console.log(1)\n')
  return cwd
}

/** Another workspace: the section is named by the word «Компоненты», and an id may have no slash. */
function workspaceFixture() {
  const cwd = mkdtempSync(join(tmpdir(), 'surface-workspace-'))
  mkdirSync(join(cwd, 'docs'), { recursive: true })
  writeFileSync(join(cwd, 'docs', 'ARCHITECTURE.md'), [
    '# Архитектура',
    '',
    '## Компоненты и владельцы',
    '',
    '| Компонент | Владеет | Не владеет |',
    '|---|---|---|',
    '| `orchestrator` | приём входящих | кадры |',
    '| `filter` / `segmenter` / `tagger` / `stitcher` | стадии нарезки | решения |',
    '| `db-ui` (порт 14084) | рабочее место | кадры и манифесты |',
    '| `postgres` | две базы | файлы |',
    '| CAS `objects/` | адресация по sha256 | смысл артефакта |',
    '',
    '## Контракты',
    '',
    '| Что | Проверка |',
    '|---|---|',
    '| `tests/w3/surface.test.mjs` | тест |',
    '',
  ].join('\n'))
  return cwd
}

test('a component described by name resolves, case folded, to the component path', () => {
  const policy = surfacePolicy(fixture())
  const byName = resolveSurface('db-ui', policy)
  assert.equal(byName.ok, true, JSON.stringify(byName))
  assert.equal(byName.kind, 'component')
  assert.equal(byName.path, 'apps/db-ui')
  assert.equal(resolveSurface('DB-UI', policy).ok, true, 'the name is compared case folded')
  // The id is folded too, and the stored value is the document's path: a case keeps a hashable id.
  assert.equal(resolveSurface('APPS/DB-UI/', policy).path, 'apps/db-ui')
  assert.equal(resolveSurface('  Служба разметки ', policy).ok, true)
  assert.equal(resolveSurface('СЛУЖБА РАЗМЕТКИ', policy).ok, true)
  // The id still resolves, so the two spellings are one surface.
  assert.equal(resolveSurface('apps/db-ui/', policy).ok, true)
  assert.equal(resolveSurface('db-ui', policy).path, resolveSurface('apps/db-ui/', policy).path)
})

test('a component name that covers several paths is refused and names them', () => {
  const refused = resolveSurface('Кейсы', surfacePolicy(fixture()))
  assert.equal(refused.ok, false)
  assert.match(refused.message, /plugins\/test-cases/)
  assert.match(refused.message, /docs\/cases/)
})

test('the write refusal names the components, the tools and the commands, and the value once', async () => {
  // Imported here so the rest of the file still loads against a module without this export: the
  // red of this test is the missing catalogue, not a syntax error.
  const { canonicalSurfaces } = await import('../lib/surface.mjs')
  const refused = canonicalSurfaces(['no-such-thing'], fixture())
  assert.equal(refused.ok, false)
  assert.equal(refused.code, 'surface_internal')
  // The library lint reports historical names in bulk, so the catalogue is the write path's alone.
  assert.doesNotMatch(resolveSurface('no-such-thing', surfacePolicy(fixture())).message, /write one of/)
  assert.match(refused.message, /db-ui \(apps\/db-ui\)/, 'a component is named by name and by id')
  assert.match(refused.message, /Служба разметки \(services\/label\)/)
  assert.match(refused.message, /analysis_check/, 'the allowed tools are named')
  assert.match(refused.message, /make verify/, 'the GUIDE commands are named')
  assert.equal(refused.message.split('no-such-thing').length - 1, 1, 'the refused value is printed once, not again in parentheses')
  assert.equal(/no-such-thing\)/.test(refused.message), false, 'no repeated value in parentheses')
})

test('the catalogue is the §2 component table, not every table of the document', async () => {
  const cwd = fixture()
  const policy = surfacePolicy(cwd)
  // The other tables of the document cite calls and test paths; neither is a component.
  assert.equal(policy.components.includes("ctx.on('agent/created')"), false, JSON.stringify(policy.components))
  assert.equal(policy.components.includes('tests/w3/surface.test.mjs'), false, JSON.stringify(policy.components))
  const { canonicalSurfaces } = await import('../lib/surface.mjs')
  const refused = canonicalSurfaces(['no-such-thing'], cwd)
  assert.equal(refused.ok, false)
  assert.doesNotMatch(refused.message, /tests\/w3/)
  assert.doesNotMatch(refused.message, /ctx\.on/)
})

test('the real refusal lists the §2 components and stays short', async () => {
  const { canonicalSurfaces } = await import('../lib/surface.mjs')
  const refused = canonicalSurfaces(['db-ui'], process.cwd())
  assert.equal(refused.ok, false)
  assert.match(refused.message, /Панель состояния \(plugins\/project-state-panel\)/, 'a component is offered by name and id')
  assert.doesNotMatch(refused.message, /tests\/w3/, 'a test path of another table is not offered')
  assert.doesNotMatch(refused.message, /ctx\.on/, 'a call of another table is not offered')
  assert.ok(refused.message.length < 3000, 'the refusal is ' + refused.message.length + ' chars')
})

test('an implementation file is still refused and a tool and a command still pass', () => {
  const policy = surfacePolicy(fixture())
  assert.equal(resolveSurface('plugins/test-cases/lib/surface.mjs', policy).ok, false)
  assert.equal(resolveSurface('analysis_check', policy).ok, true)
  assert.equal(resolveSurface('cmd:make verify', policy).ok, true)
})

test('case_record stores a component named by name as its path and hashes it', async () => {
  const cwd = fixture()
  const tools = createTools({ dir: 'docs/cases' }, { taskPresetFor: () => 'backend' })
  const exec = { agent: { session: { id: 'sess-backend', header: { cwd, agentPreset: 'backend' } } } }
  const base = {
    human: { what: 'экран разметки', why: 'нужен кейс на компонент', status: 'записан', fromYou: 'ничего' },
    automated: true, testPath: 'run.mjs', runCommand: 'node run.mjs', reqId: 'REQ-1', authorRole: 'backend',
    failsWhen: 'экран не открывается', trigger: 'открыть db-ui', oracle: 'экран виден', realism: 'живой компонент',
    realismReviewedBy: 'reviewer', realismReviewedAt: '2026-01-01T00:00:00.000Z',
  }
  const recorded = await tools.case_record.execute({ ...base, title: 'db ui by name', requirement: 'r', expected: 'e', surfaceFiles: ['db-ui'] }, exec)
  assert.equal(recorded.ok, true, JSON.stringify(recorded))
  const stored = JSON.parse(readFileSync(join(cwd, 'docs', 'cases', 'db-ui-by-name.json'), 'utf8'))
  assert.equal(stored.surfaceFiles[0].path, 'apps/db-ui', JSON.stringify(stored.surfaceFiles))
  assert.match(stored.surfaceFiles[0].sha256, /^[0-9a-f]{64}$/, 'a component named by name is hashed, not stored inert')
  // A name nobody describes is refused and writes no case.
  const refused = await tools.case_record.execute({ ...base, title: 'ghost name', requirement: 'r', expected: 'e', surfaceFiles: ['db-ui-panel'] }, exec)
  assert.equal(refused.ok, false, JSON.stringify(refused))
  assert.equal(existsSync(join(cwd, 'docs', 'cases', 'ghost-name.json')), false)
})

test('the real docs describe the panel component by the name the owner reads', () => {
  const policy = surfacePolicy(process.cwd())
  assert.equal(resolveSurface('Панель состояния', policy).ok, true)
  assert.equal(resolveSurface('панель состояния', policy).kind, 'component')
})

test('a table headed «Компоненты» accepts an id without a slash, and its name is its path', async () => {
  const { canonicalSurfaces } = await import('../lib/surface.mjs')
  const cwd = workspaceFixture()
  const policy = surfacePolicy(cwd)
  const dbui = resolveSurface('db-ui', policy)
  assert.equal(dbui.ok, true, JSON.stringify(dbui))
  assert.equal(dbui.kind, 'component')
  assert.equal(dbui.path, 'db-ui', 'a row with no path is its own id')
  assert.equal(resolveSurface('orchestrator', policy).ok, true, 'a bare id is a component')
  assert.equal(resolveSurface('objects', policy).ok, true, 'a row with a path keeps it')
  assert.equal(resolveSurface('cas', policy).path, 'objects', 'the name before the path still resolves')
  assert.equal(resolveSurface('segmenter', policy).ok, false, 'only the first name of the row is its id')
  assert.equal(resolveSurface('no-such-thing', policy).ok, false)
  // The other table of the document is not the component table.
  assert.equal(policy.components.includes('tests/w3/surface.test.mjs'), false, JSON.stringify(policy.components))
  const refused = canonicalSurfaces(['no-such-thing'], cwd)
  assert.equal(refused.ok, false)
  for (const offered of ['db-ui', 'orchestrator', 'CAS (objects)']) assert.ok(refused.message.includes(offered), offered + ' is offered: ' + refused.message)
})

