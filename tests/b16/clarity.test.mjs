/*
PROOF: the owner clarity signal is an observation; the audit lists addresses without human or signalled.
Behavior: claritySignal appends address+verbatim quote to state/clarity.ndjson and changes no record
  bytes; an empty quote is refused with no write; clarityAudit returns human_missing records and
  signalled addresses, bounded by its named sample; the root allow-list mounts clarity_signal.
Fails when: the signal edits a record, an empty quote writes, the audit loses an address, or the root
  preset does not mount the tool.
Production path: scripts/ledger/analysis/store.mjs (claritySignal), scripts/audit-clarity.mjs and
  profile/cordis.patch.yml.
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createService } from '../../scripts/ledger/analysis/store.mjs'
import { clarityAudit } from '../../scripts/audit-clarity.mjs'

function workspace() {
  const cwd = mkdtempSync(join(tmpdir(), 'b16-'))
  mkdirSync(join(cwd, 'docs', 'analysis'), { recursive: true })
  writeFileSync(join(cwd, 'docs', 'analysis', 'init-a.json'), JSON.stringify({ id: 'init-a', title: 'A', requirements: [] }) + '\n')
  return cwd
}

test('a signal writes the address and the verbatim quote, and changes no record', () => {
  const cwd = workspace()
  const before = readFileSync(join(cwd, 'docs', 'analysis', 'init-a.json'))
  const result = createService().claritySignal(cwd, { address: 'docs/analysis/init-a.json', quote: 'Мне непонятно, что здесь происходит' })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.equal(readFileSync(join(cwd, 'docs', 'analysis', 'init-a.json')).equals(before), true)
  const lines = readFileSync(join(cwd, 'state', 'clarity.ndjson'), 'utf8').trim().split('\n')
  assert.equal(lines.length, 1)
  const event = JSON.parse(lines[0])
  assert.equal(event.address, 'docs/analysis/init-a.json')
  assert.equal(event.quote, 'Мне непонятно, что здесь происходит')
})

test('an empty quote is refused before any write', () => {
  const cwd = workspace()
  const result = createService().claritySignal(cwd, { address: 'docs/analysis/init-a.json', quote: '  ' })
  assert.equal(result.ok, false)
  assert.equal(result.code, 'clarity_quote_required')
  assert.equal(existsSync(join(cwd, 'state', 'clarity.ndjson')), false)
})

test('the audit lists human_missing records and signalled addresses', () => {
  const cwd = workspace()
  createService().claritySignal(cwd, { address: 'init-a/REQ-001', quote: 'непонятно' })
  writeFileSync(join(cwd, 'docs', 'analysis', 'with-human.json'), JSON.stringify({ id: 'with-human', human: { what: 'x', why: 'y', status: 'z', fromYou: 'w' }, requirements: [] }) + '\n')
  const report = clarityAudit(cwd)
  assert.equal(report.humanMissing, 1)
  assert.equal(report.signals, 1)
  assert.deepEqual(report.rows.map((row) => row.address).sort(), ['docs/analysis/init-a.json', 'init-a/REQ-001'])
})

test('the current root allows subagent and no retired clarity_signal', () => {
  const kit = dirname(dirname(dirname(fileURLToPath(import.meta.url))))
  const profile = process.env.B16_PROFILE || join(kit, 'profile', 'cordis.patch.yml')
  const lines = readFileSync(profile, 'utf8').split('\n')
  const start = lines.findIndex((line) => /^\s+orchestrator:\s*$/.test(line))
  const allowAt = lines.findIndex((line, index) => index > start && /^\s+allow:\s*$/.test(line))
  const allow = []
  for (let index = allowAt + 1; index < lines.length; index += 1) {
    const match = /^\s+- (\S+)\s*$/.exec(lines[index])
    if (match === null) break
    allow.push(match[1])
  }
  assert.ok(allow.includes('subagent') && !allow.includes('clarity_signal'), 'wrong root grants')
})
