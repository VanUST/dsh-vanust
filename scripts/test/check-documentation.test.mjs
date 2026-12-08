/*
PROOF: the registry is the one registration rule; projectRow is the one stale rule
Behavior: scripts/check-documentation.mjs --registry-only passes a registered domain document
  and refuses an unregistered docs/ file; --documents-only passes the reference documents
  docs/INDEX.md names, refuses their state (a version, a task number, a counter), a missing
  review date or one older than DOCUMENT_MAX_AGE_DAYS, and does not make a document stale for a
  file it merely mentions; a declared link that does not exist is still a stale reason in the
  registry. A loopback address is not a version.
Fails when: an unregistered docs/ file passes, a registered document is refused, a mentioned
  file makes a document stale, or a declared missing link is silent.
Production path: scripts/check-documentation.mjs (checkDocuments, checkRegistry, the
  --documents-only/--registry-only fixture modes).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = join(KIT, 'scripts', 'check-documentation.mjs')
const day = 86400000
const iso = (daysAgo) => new Date(Date.now() - daysAgo * day).toISOString().slice(0, 10)
const HEADER = '| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n'
const row = (path, type = 'справочник', links = '') => '| ' + path + ' | ' + type + ' | owner | назначение | 2099-01-01 | ' + iso(1) + ' | ' + links + ' |\n'
const registry = (rows) => '# Реестр\n\n' + HEADER + rows.join('')

function fixture(files) {
  const root = mkdtempSync(join(tmpdir(), 'documents-fixture-'))
  for (const [rel, text] of Object.entries(files)) {
    const path = join(root, rel)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }
  return root
}
function runWith(root, ...args) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, ...args, '--root', root], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { code: 0, stdout, stderr: '' }
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') }
  }
}
const run = (root) => runWith(root, '--documents-only')
const runRegistry = (root) => runWith(root, '--registry-only')
const documentText = (body = '', date = iso(10)) => '# Документ\n\n' + (body === '' ? '' : body + '\n\n') + 'Дата проверки: ' + date + '\n'
const legalRows = () => [row('docs/GUIDE.md'), row('docs/ARCHITECTURE.md'), row('docs/TERMINOLOGY.md')]
const legalFiles = () => ({
  'docs/INDEX.md': registry(legalRows()),
  'docs/GUIDE.md': documentText('Как запустить: словами.'),
  'docs/ARCHITECTURE.md': documentText('Как устроено.'),
  'docs/TERMINOLOGY.md': documentText('Словарь.'),
  'docs/cases/example.md': '# кейс',
  'docs/analysis/initiative.md': '# данные',
})
const withGuide = (text) => ({ ...legalFiles(), 'docs/GUIDE.md': text })

test('the legal set passes', () => {
  const result = run(fixture(legalFiles()))
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /documentation ok/)
})

test('a registered fourth document passes', () => {
  const files = legalFiles()
  files['docs/INDEX.md'] = registry([...legalRows(), row('docs/DESIGN.md', 'доменный')])
  files['docs/DESIGN.md'] = documentText('Доменный документ.')
  const docs = run(fixture(files))
  assert.equal(docs.code, 0, docs.stderr)
  const registered = runRegistry(fixture(files))
  assert.equal(registered.code, 0, registered.stderr)
})

test('an unregistered file under docs/ is refused', () => {
  const files = legalFiles()
  files['docs/NOTES.md'] = documentText('лишний документ')
  const result = runRegistry(fixture(files))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /document_unregistered docs\/NOTES\.md/)
})

test('a mention of a file is not a declared dependency and does not stale the document', () => {
  const files = legalFiles()
  files['docs/GUIDE.md'] = documentText('Запуск: `scripts/x.mjs`.', iso(30))
  files['scripts/x.mjs'] = '// changed after the review\n'
  const root = fixture(files)
  const changed = new Date(Date.now() - 5 * day)
  utimesSync(join(root, 'scripts/x.mjs'), changed, changed)
  const docs = run(root)
  assert.equal(docs.code, 0, docs.stderr)
  const registered = runRegistry(root)
  assert.equal(registered.code, 0, registered.stderr)
})

test('a declared dependency that is missing is still stale', () => {
  const files = legalFiles()
  files['docs/INDEX.md'] = registry([row('docs/GUIDE.md', 'справочник', 'docs/missing.md'), row('docs/ARCHITECTURE.md'), row('docs/TERMINOLOGY.md')])
  const result = runRegistry(fixture(files))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /document_stale docs\/GUIDE\.md/)
  assert.match(result.stderr, /document_link_broken/)
})

test('a version in a document is refused', () => {
  const result = run(fixture(withGuide(documentText('Работает на версии 0.2.2-rc.3.'))))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /state_version docs\/GUIDE\.md/)
})

test('a loopback address is not a version', () => {
  const result = run(fixture(withGuide(documentText('Смотреть на http://127.0.0.1:3080 в браузере.'))))
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /documentation ok/)
})

test('a task number in a document is refused', () => {
  const result = run(fixture(withGuide(documentText('Сделано в TASK-419.'))))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /state_task_id docs\/GUIDE\.md/)
})

test('a counter in a document is refused', () => {
  const result = run(fixture(withGuide(documentText('Готово 3 из 10 инициатив.'))))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /state_counter docs\/GUIDE\.md/)
})

test('a document without a review date is refused', () => {
  const result = run(fixture(withGuide('# Документ\n\nБез даты.\n')))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /document_date_missing docs\/GUIDE\.md/)
})

test('a review date older than the allowed age is refused', () => {
  const result = run(fixture(withGuide(documentText('Старый документ.', iso(200)))))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /document_stale docs\/GUIDE\.md/)
})

test('the harness pin named by the procedure is not state, any other version is', () => {
  const pinned = run(fixture(withGuide(documentText('Пин: `@deepseek-ai/dsh@9.9.9`.'))))
  assert.equal(pinned.code, 0, pinned.stderr)
  const prose = run(fixture(withGuide(documentText('Харнесс закреплён на dsh 9.9.9.'))))
  assert.equal(prose.code, 1)
  assert.match(prose.stderr, /state_version docs\/GUIDE\.md/)
})


/*
PROOF: the harness pin has one owner
Behavior: scripts/check-documentation.mjs --pin-only --root <fixture> passes a tree where
  install.ps1 declares the version, install.sh derives it, kit-update.mjs reads that declaration
  and README.md / docs/GUIDE.md / rules/DEPLOYMENT.md state the same version; and it refuses a
  document left on another version, an installer that copies the version again, a source without
  a declaration and an updater that stopped reading it.
Fails when: a stale document passes, a copied pin passes, a missing declaration passes, or a kit
  whose one source, its readers and its documents agree is refused.
Production path: scripts/check-documentation.mjs (pinClaims, the --pin-only fixture mode).
*/
const pinFiles = (overrides = {}) => ({
  'install.ps1': "# the one owner of the harness pin\n$DSH_VERSION = '1.2.3-rc.4'\n",
  'install.sh': 'DSH_VERSION="$(cat "${KIT_DIR}/install.ps1")\n',
  'scripts/kit-update.mjs': "for (const script of ['install.ps1', 'install.sh']) {}\n// DSH_VERSION\\s*[=:]\n",
  'README.md': '# kit\n\n**Versions:** harness pin `1.2.3-rc.4`\n',
  'docs/GUIDE.md': '# guide\n\n**Versions in force:** harness pin `@deepseek-ai/dsh@1.2.3-rc.4`\n',
  'rules/DEPLOYMENT.md': '# deployment\n\nPinned harness version: **`1.2.3-rc.4`**.\n\n```sh\nnpm i -g @deepseek-ai/dsh@1.2.3-rc.4\n```\n',
  ...overrides,
})
function runPin(root) {
  try {
    const stdout = execFileSync(process.execPath, [SCRIPT, '--pin-only', '--root', root], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    return { code: 0, stdout, stderr: '' }
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') }
  }
}

test('one source, its readers and the documents that state it pass', () => {
  const result = runPin(fixture(pinFiles()))
  assert.equal(result.code, 0, result.stderr)
  assert.match(result.stdout, /documentation ok/)
})

test('a document left on another version is refused', () => {
  const result = runPin(fixture(pinFiles({ 'README.md': '# kit\n\n**Versions:** harness pin `1.2.3-rc.3`\n' })))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /README\.md states the harness pin install\.ps1 declares/)
})

test('an installer that copies the version instead of reading it is refused', () => {
  const result = runPin(fixture(pinFiles({ 'install.sh': 'DSH_VERSION="1.2.3-rc.4"\n' })))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /install\.sh derives the pin from install\.ps1/)
})

test('a source without a declaration is refused', () => {
  const result = runPin(fixture(pinFiles({ 'install.ps1': '# no declaration here\n' })))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /install\.ps1 declares the harness pin/)
})

test('an updater that stopped reading the declaration is refused', () => {
  const result = runPin(fixture(pinFiles({ 'scripts/kit-update.mjs': '// reads nothing\n' })))
  assert.equal(result.code, 1)
  assert.match(result.stderr, /kit-update\.mjs reads the pin from install\.ps1/)
})