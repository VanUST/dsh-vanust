/*
PROOF: docs/INDEX.md is the write gate and the one stale calculation.
Behavior: a registered domain document passes; an old unregistered document already tracked in
  HEAD is an AUDIT line and the run passes; a new untracked docs/ file and a root markdown file
  are refused; an ephemeral name is refused without creating the file; a registry row does not
  whitelist an ephemeral path; a broken link makes one stale reason; a state/views projection is
  not a dependency and cannot make a document stale.
Fails when: an unregistered or ephemeral file passes, a new untracked document is only an audit
  line, a registered domain document is refused, a broken link is silent, or a projection is
  treated as a source.
Production path: scripts/check-documentation.mjs --registry-only/--propose and
  scripts/ledger/project-state/lib/docs-registry.mjs docsProjection.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { docsProjection } from '../../scripts/ledger/project-state/lib/docs-registry.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const SCRIPT = process.env.DOC_CHECK || join(KIT, 'scripts', 'check-documentation.mjs')
const today = new Date().toISOString().slice(0, 10)
const header = '| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n'
const row = (path, type = 'доменный', links = '') => '| ' + path + ' | ' + type + ' | owner | назначение | 2099-01-01 | ' + today + ' | ' + links + ' |\n'

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'b20-registry-'))
  mkdirSync(join(root, 'docs'), { recursive: true })
  writeFileSync(join(root, 'docs', 'INDEX.md'), '# Реестр\n\n' + header + row('docs/game-design.md'))
  writeFileSync(join(root, 'docs', 'game-design.md'), '# Game design\n\nДата проверки: ' + today + '\n')
  return root
}
function run(root, ...args) {
  try {
    return { code: 0, stdout: execFileSync(process.execPath, [SCRIPT, ...args, '--root', root], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (error) {
    return { code: error.status ?? 1, stdout: String(error.stdout ?? ''), stderr: String(error.stderr ?? '') }
  }
}
const output = (result) => result.stdout + result.stderr

test('a registered domain document passes with owner and review date', () => {
  const result = run(fixture(), '--registry-only')
  assert.equal(result.code, 0, output(result))
  assert.match(output(result), /documentation ok/)
})

test('an unregistered document under docs/ and one in the root are refused', () => {
  const root = fixture()
  writeFileSync(join(root, 'docs', 'notes.md'), '# Notes\n')
  const docs = run(root, '--registry-only')
  assert.equal(docs.code, 1, output(docs))
  assert.match(output(docs), /document_unregistered docs\/notes\.md/)
  writeFileSync(join(root, 'NOTES.md'), '# Notes\n')
  const top = run(root, '--registry-only')
  assert.equal(top.code, 1, output(top))
  assert.match(output(top), /document_unregistered NOTES\.md/)
})

test('an old tracked unregistered document is an audit line, a new untracked one is refused', () => {
  const root = fixture()
  writeFileSync(join(root, 'docs', 'legacy.md'), '# Legacy\n\nДата проверки: ' + today + '\n')
  execFileSync('git', ['init', '-q'], { cwd: root })
  execFileSync('git', ['add', '.'], { cwd: root })
  execFileSync('git', ['-c', 'user.email=test@local', '-c', 'user.name=test', 'commit', '-qm', 'fixture'], { cwd: root })
  const audited = run(root, '--registry-only')
  assert.equal(audited.code, 0, output(audited))
  assert.match(output(audited), /\[AUDIT\] document_unregistered_audit docs\/legacy\.md/)
  writeFileSync(join(root, 'docs', 'new.md'), '# New\n\nДата проверки: ' + today + '\n')
  const refused = run(root, '--registry-only')
  assert.equal(refused.code, 1, output(refused))
  assert.match(output(refused), /document_unregistered docs\/new\.md/)
})

test('an ephemeral name is refused without creating the file', () => {
  const root = fixture()
  const result = run(root, '--registry-only', '--propose', 'docs/plan-b20.md')
  assert.equal(result.code, 1, output(result))
  assert.match(output(result), /document_ephemeral docs\/plan-b20\.md/)
  assert.equal(existsSync(join(root, 'docs', 'plan-b20.md')), false)
})

test('a registry row does not whitelist an ephemeral path', () => {
  const root = fixture()
  writeFileSync(join(root, 'docs', 'report-b20.md'), '# Report\n')
  writeFileSync(join(root, 'docs', 'INDEX.md'), '# Реестр\n\n' + header + row('docs/game-design.md') + row('docs/report-b20.md'))
  const result = run(root, '--registry-only')
  assert.equal(result.code, 1, output(result))
  assert.match(output(result), /document_ephemeral docs\/report-b20\.md/)
})

test('a broken local link gives one stale reason and the projection keeps it', () => {
  const root = fixture()
  writeFileSync(join(root, 'docs', 'INDEX.md'), '# Реестр\n\n' + header + row('docs/game-design.md', 'доменный', 'docs/missing.md'))
  const result = run(root, '--registry-only')
  assert.equal(result.code, 1, output(result))
  assert.match(output(result), /document_stale docs\/game-design\.md/)
  assert.match(output(result), /document_link_broken/)
  const projection = docsProjection(root)
  assert.equal(projection.stale.length, 1)
  assert.equal(projection.stale[0].reason, 'document_link_broken')
})

test('a state/views projection is not a dependency of a document', () => {
  const root = fixture()
  mkdirSync(join(root, 'state', 'views'), { recursive: true })
  writeFileSync(join(root, 'state', 'views', 'coverage.json'), '{}\n')
  const future = new Date(Date.now() + 86400000)
  utimesSync(join(root, 'state', 'views', 'coverage.json'), future, future)
  writeFileSync(join(root, 'docs', 'INDEX.md'), '# Реестр\n\n' + header + row('docs/game-design.md', 'доменный', 'state/views/coverage.json'))
  const result = run(root, '--registry-only')
  assert.equal(result.code, 0, output(result))
  assert.equal(docsProjection(root).stale.length, 0)
})
