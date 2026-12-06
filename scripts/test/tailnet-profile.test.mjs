/*
PROOF: convergence writes the machine's tailnet name into the installed profile's connection row
Behavior: convergeTailnetRow reads the machine's tailnet address (passed here as the same value
  tailnetAddress() returns), writes ONE "- id: connection" row into
  <home>/profiles/<profile>/cordis.patch.yml with trustedHosts naming that address and keeping
  "...ctx.webStartup.trustedHosts", and keeps every other row byte-identical. A second run changes
  nothing (the address is written once, not appended again). The row's other settings survive, and
  a previous tailnet name is replaced, because Tailscale owns that name. Without a verified address
  the file is not touched and the reason is returned.
Fails when: the address is not written (the defect: convergence overwrote the machine's row and the
  phone's Host answered 403), the row is appended twice, other rows change, a stale tailnet name
  stays beside the current one, or a missing Tailscale breaks convergence.
Production path: scripts/kit-update.mjs (convergeTailnetRow, writeTailnetRow), called by
  --apply and by --tailnet-row from install.ps1/install.sh (ARCH-PHONE-1).
*/
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { convergeTailnetRow } from '../kit-update.mjs'

const AT = '2026-12-06T00:00:00.000Z'
const NAME = 'desktop-test.tail1234.ts.net'
const OLD = 'old-machine.tail9999.ts.net'

function homeWith(text) {
  const home = mkdtempSync(join(tmpdir(), 'tailnet-row-'))
  mkdirSync(join(home, 'profiles', 'web'), { recursive: true })
  writeFileSync(join(home, 'profiles', 'web', 'cordis.patch.yml'), text)
  return home
}
const patchOf = (home) => readFileSync(join(home, 'profiles', 'web', 'cordis.patch.yml'), 'utf8')
const rows = (text) => text.split('\n').filter((line) => line.startsWith('- id: '))
const CONNECTION = '- id: connection'
const baseProfile = () => [
  '# kit profile',
  '- id: web',
  '  config:',
  '    searchProvider: deepseek-search-api',
  '',
  '- id: agent-default-model',
  '  config:',
  '    model: deepseek-flash',
  '',
].join('\n')

test('the tailnet address is written once, with the launch-time hosts kept', () => {
  const home = homeWith(baseProfile())
  const first = convergeTailnetRow({ home, profile: 'web', address: { ok: true, name: NAME } })
  assert.equal(first.action, 'written', JSON.stringify(first))
  const text = patchOf(home)
  assert.equal(rows(text).filter((row) => row === CONNECTION).length, 1, 'exactly one connection row')
  assert.ok(text.includes(`trustedHosts: !!js "['${NAME}',`), 'trustedHosts names the machine')
  assert.match(text, /.\.\.ctx\.webStartup.trustedHosts/)
  // EVERY OTHER ROW IS UNTOUCHED.
  for (const line of baseProfile().split('\n')) {
    if (line === '') continue
    assert.ok(text.includes(line), 'another row changed or vanished: ' + line)
  }

  // A SECOND RUN WRITES NOTHING: the address is written once, not appended again.
  const before = patchOf(home)
  const second = convergeTailnetRow({ home, profile: 'web', address: { ok: true, name: NAME } })
  assert.equal(second.action, 'kept', JSON.stringify(second))
  assert.equal(patchOf(home), before)
  assert.equal(rows(patchOf(home)).filter((row) => row === CONNECTION).length, 1)
})

test('the row keeps its other settings and replaces a previous tailnet name', () => {
  const home = homeWith([
    baseProfile(),
    '- id: connection',
    '  config:',
    '    trustedHosts: !!js "[\'' + OLD + '\', \'localhost:3080\', ...ctx.webStartup.trustedHosts]"',
    '    allowOrigin: *',
    '',
  ].join('\n'))
  const result = convergeTailnetRow({ home, profile: 'web', address: { ok: true, name: NAME } })
  assert.equal(result.action, 'written', JSON.stringify(result))
  const text = patchOf(home)
  assert.equal(rows(text).filter((row) => row === CONNECTION).length, 1)
  assert.ok(text.includes("'" + NAME + "'"), 'the current name is in trustedHosts')
  assert.ok(!text.includes(OLD), 'the stale tailnet name is gone')
  assert.ok(text.includes("'localhost:3080'"), 'another trusted host is preserved')
  assert.ok(text.includes('allowOrigin: *'), 'another setting of the row is preserved')
  assert.ok(text.includes('...ctx.webStartup.trustedHosts'), 'the launch-time hosts stay')
})

test('without a verified address the profile is untouched and the reason is named', () => {
  const home = homeWith(baseProfile())
  const before = patchOf(home)
  const result = convergeTailnetRow({ home, profile: 'web', address: { ok: false, reason: 'tailscale is not installed or not on PATH' } })
  assert.equal(result.action, 'skipped')
  assert.match(result.reason, /tailscale is not installed/)
  assert.equal(patchOf(home), before)
  assert.equal(rows(patchOf(home)).filter((row) => row === CONNECTION).length, 0)
})