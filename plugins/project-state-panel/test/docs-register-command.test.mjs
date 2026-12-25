/*
PROOF: the Documents screen's /docs-register command registers one document in docs/INDEX.md
Behavior: the panel registers docs-register, not docs; a human-origin register appends one row
  and refuses a missing file, a duplicate path, an agent-origin or malformed call, and core
  /docs operations (clipboard, overview).
Fails when: the command is registered as docs, the command writes outside the workspace, accepts
  a missing document, duplicates a registry row, answers clipboard/overview, or lets an
  agent-origin call register a document.
Production path: plugins/project-state-panel/index.mjs -> src/docs-command-host.mjs registerDocsCommand.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { registerDocsCommand } from '../src/docs-command-host.mjs'

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'panel-docs-'))
  mkdirSync(join(root, 'docs'))
  writeFileSync(join(root, 'docs', 'INDEX.md'), '# Index\n\n| Путь | Тип | Владелец | Назначение | Срок | Дата проверки | Ссылки |\n|---|---|---|---|---|---|---|\n| docs/INDEX.md | реестр | orchestrator | the registry | 2027-03-14 | 2026-12-14 | docs/GUIDE.md |\n')
  writeFileSync(join(root, 'docs', 'NEW.md'), '# New\n')
  let handler
  let registration
  registerDocsCommand({ commands: { register: (entry) => { registration = entry; handler = entry.handler } } })
  const invoke = (raw, extra = {}) => handler({ rawInput: JSON.stringify(raw), agent: { session: { header: { cwd: root } } }, ...extra })
  return { root, registration, invoke, cleanup: () => rmSync(root, { recursive: true, force: true }) }
}

test('register appends one document row and refuses duplicates and agents', async () => {
  const { root, registration, invoke, cleanup } = setup()
  try {
    assert.equal(registration.name, 'docs-register', 'the panel command is not docs-register')
    assert.notEqual(registration.name, 'docs', 'the panel registers the core /docs name')
    const row = { op: 'register', path: 'docs/NEW.md', type: 'справочник', owner: 'orchestrator', purpose: 'new doc', reviewed: '2026-12-15', nextReview: '2027-03-15', links: 'docs/GUIDE.md' }
    const ok = await invoke(row, { origin: 'human' })
    assert.equal(ok.kind, 'success', ok.text)
    const text = readFileSync(join(root, 'docs', 'INDEX.md'), 'utf8')
    assert.match(text, /\| docs\/NEW\.md \| справочник \| orchestrator \| new doc \| 2027-03-15 \| 2026-12-15 \| docs\/GUIDE\.md \|/)
    const duplicate = await invoke(row, { origin: 'human' })
    assert.match(duplicate.text, /^docs: document_exists/, 'a duplicate path is accepted')
    const agent = await invoke({ ...row, path: 'docs/OTHER.md' }, { origin: 'agent' })
    assert.match(agent.text, /^docs: human_origin_required/, 'an agent-origin call registers a document')
    const missing = await invoke({ ...row, path: 'docs/ABSENT.md' }, { origin: 'human' })
    assert.match(missing.text, /^docs: document_missing/, 'a missing document is accepted')
    const escape = await invoke({ ...row, path: '../outside.md' }, { origin: 'human' })
    assert.match(escape.text, /^docs: path_invalid/, 'a path outside the workspace is accepted')
    const clipboard = await invoke({ op: 'clipboard', scope: 'all' }, { origin: 'human' })
    assert.match(clipboard.text, /^docs: unknown_op/, 'the panel answers the core clipboard operation')
    const overview = await invoke({ op: 'overview' }, { origin: 'human' })
    assert.match(overview.text, /^docs: unknown_op/, 'the panel answers the core overview operation')
  } finally {
    cleanup()
  }
})
