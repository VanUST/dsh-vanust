// Acceptance driver: convergence keeps THIS machine's tailnet address in the installed profile.
//
// Oracle: docs/analysis/phone-access.json — R-1 (REQ-352), PA-AC-1..4, ARCH-PHONE-1 and
// INV-PHONE-1: the kit reads `tailscale status --json`, takes Self.DNSName without the trailing
// dot, writes it once into the connection row of the installed web profile, keeps the rest of the
// row and of the profile, and leaves a valid profile with a named reason when there is no tailnet.
// The expected name is the one the driver itself puts into a shim `tailscale`; the driver never
// reads scripts/kit-update.mjs to learn what to expect.
//
// Public input: `node scripts/kit-update.mjs --tailnet-row --home <temp> --profile web`, the call
// install.ps1 and the launchers make. Nothing here touches the live home: every home is a fresh
// temp directory, and the only Tailscale the child sees is the shim this driver compiles.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = join(import.meta.dirname, '..', '..', '..')
const KIT_UPDATE = join(ROOT, 'scripts', 'kit-update.mjs')
const NAME = 'host.tailnet.ts.net'
const OLD_NAME = 'desktop-k5s01e5.taild9efe4.ts.net'

const results = []
const check = (name, pass, detail) => results.push({ name, pass: pass === true, detail: String(detail).slice(0, 1200) })
const control = process.env.CASE_NEGATIVE_CONTROL ?? ''

// ── the shim: a real exe, because Windows does not resolve a .cmd from spawnSync ─────────────
function buildShim() {
  const dir = mkdtempSync(join(tmpdir(), 'pa-tailnet-shim-'))
  const source = join(dir, 'shim.cs')
  // Self.DNSName carries the trailing dot, exactly as Tailscale prints it.
  writeFileSync(source, 'class P { static int Main() { System.Console.Out.Write("{\\"BackendState\\":\\"Running\\",\\"Self\\":{\\"DNSName\\":\\"host.tailnet.ts.net.\\"}}"); return 0; } }')
  const csc = [
    join(process.env.WINDIR ?? 'C:/Windows', 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'),
    join(process.env.WINDIR ?? 'C:/Windows', 'Microsoft.NET/Framework/v4.0.30319/csc.exe'),
  ].find((path) => existsSync(path))
  if (csc === undefined) return { dir, exe: null, reason: 'no C# compiler (csc.exe) to build the tailscale shim' }
  const built = spawnSync(csc, ['/nologo', '/target:exe', `/out:${join(dir, 'tailscale.exe')}`, source], { encoding: 'utf8' })
  if (built.status !== 0) return { dir, exe: null, reason: `the tailscale shim did not compile: ${(built.stderr ?? built.stdout ?? '').slice(0, 300)}` }
  const exe = join(dir, 'tailscale.exe')
  if (!existsSync(exe)) return { dir, exe: null, reason: 'the tailscale shim compiled no exe' }
  return { dir, exe, reason: '' }
}

// ── fixtures: installed-profile shapes, the two the kit meets in the field ────────────────────
const OTHER_ROWS = [
  '- id: agent-default-model',
  "  name: '@deepseek-ai/dsh-agent-default-model'",
  '  config:',
  '    provider: deepseek-official',
  '    model: deepseek-flash',
  '    reasoningEffort: high',
  '',
  '- id: tool-families',
  '  config:',
  '    allow:',
  '      - read',
  '      - write',
].join('\n')

const connectionRow = (hosts) => ['- id: connection', '  config:', `    trustedHosts: !!js "${hosts}"`].join('\n')

// A: the first install - the kit profile has no connection row yet.
const BASE_A = `# installed by the kit\n${OTHER_ROWS}\n`
// B: a machine that already carries the row with its own name and the launch-time hosts.
const BASE_B = `# installed by the kit\n${OTHER_ROWS}\n\n${connectionRow(`['${OLD_NAME}', ...ctx.webStartup.trustedHosts]`)}\n`

function makeHome(root, label, baseText) {
  const home = join(root, label)
  mkdirSync(join(home, 'profiles', 'web'), { recursive: true })
  const patch = join(home, 'profiles', 'web', 'cordis.patch.yml')
  writeFileSync(patch, baseText)
  return { home, patch }
}

const read = (path) => readFileSync(path, 'utf8')
const rows = (text) => {
  const lines = text.split('\n')
  const starts = []
  for (let at = 0; at < lines.length; at += 1) if (/^- /.test(lines[at])) starts.push(at)
  return starts.map((start, index) => {
    const limit = index + 1 < starts.length ? starts[index + 1] : lines.length
    return { id: lines[start].replace(/^- /, '').trim(), text: lines.slice(start, limit).join('\n').trimEnd() }
  })
}
const connectionRows = (text) => rows(text).filter((row) => row.id === 'id: connection')
const rowIds = (text) => rows(text).map((row) => row.id).join(',')
const trustedLine = (text) => connectionRows(text)[0]?.text.split('\n').find((line) => /trustedHosts:/.test(line)) ?? ''
const quoted = (line) => [...line.matchAll(/'([^']*)'/g)].map((match) => match[1])
const mentionsTailscale = (text) => /tailscale/i.test(text)

// ── PATH handling: the shim in front, and a PATH with no Tailscale at all ────────────────────
function pathWith(shimDir, stripAll) {
  const entries = (process.env.PATH ?? '').split(';').filter((entry) => entry !== '')
  const kept = entries.filter((entry) => !(entry.toLowerCase().includes('tailscale') || existsSync(join(entry, 'tailscale.exe'))))
  if (stripAll) return kept.join(';')
  return [shimDir, ...kept].join(';')
}

function runKit(env, home, profile) {
  return spawnSync(process.execPath, [KIT_UPDATE, '--tailnet-row', '--home', home, '--profile', profile], {
    cwd: ROOT, encoding: 'utf8', timeout: 60000, env: { ...process.env, ...env },
  })
}

const tailscaleReachable = (pathValue) => spawnSync('tailscale', ['status', '--json'], { encoding: 'utf8', env: { ...process.env, PATH: pathValue }, timeout: 15000 })

// PA-AC-4 half that needs no reboot: the serve mapping the machine publishes right now.
function serveStatus() {
  const result = spawnSync('tailscale', ['serve', 'status'], { encoding: 'utf8', timeout: 20000 })
  return { status: result.status, out: `${result.stdout ?? ''}${result.stderr ?? ''}` }
}

const work = mkdtempSync(join(tmpdir(), 'pa-tailnet-row-'))
const shim = buildShim()
const rootHome = join(work, 'homes')
mkdirSync(rootHome, { recursive: true })
const profile = 'web'

try {
  check('shim-built', shim.exe !== null, shim.exe === null ? shim.reason : `shim ${shim.exe}`)
  const shimmed = shim.exe === null ? '' : pathWith(shim.dir, false)
  const stripped = pathWith(shim.dir, true)
  const shimReachable = shim.exe !== null && tailscaleReachable(shimmed).stdout?.includes('host.tailnet.ts.net.')
  check('shim-is-the-tailscale-the-child-sees', shimReachable, shimmed)
  const noTailscale = spawnSync('tailscale', ['status', '--json'], { encoding: 'utf8', env: { ...process.env, PATH: stripped }, timeout: 15000 })
  check('no-tailscale-path-hides-tailscale', noTailscale.error?.code === 'ENOENT', `ENOENT expected, got ${noTailscale.error?.code ?? 'a runnable tailscale'}`)

  // ── A: fresh install, first convergence creates the row; the second does not duplicate it ──
  const a = makeHome(rootHome, 'fresh', BASE_A)
  const a1 = runKit({ PATH: shimmed }, a.home, profile)
  const a1Text = read(a.patch)
  check('A-first-run-exits-0', a1.status === 0, `exit ${a1.status} ${(a1.stderr ?? '').trim()}`)
  check('A-first-run-writes-one-connection-row', connectionRows(a1Text).length === 1, `${connectionRows(a1Text).length} row(s): ${JSON.stringify(connectionRows(a1Text).map((row) => row.text))}`)
  check('A-written-address-has-no-trailing-dot', quoted(trustedLine(a1Text)).includes(NAME) && !quoted(trustedLine(a1Text)).includes(`${NAME}.`), trustedLine(a1Text))
  check('A-written-address-is-the-machine-name', quoted(trustedLine(a1Text))[0] === NAME, trustedLine(a1Text))
  check('A-launch-time-hosts-kept', trustedLine(a1Text).includes('...ctx.webStartup.trustedHosts'), trustedLine(a1Text))
  check('A-other-rows-kept', rows(a1Text).map((row) => row.id).join(',') === `${rowIds(BASE_A)},id: connection`, rowIds(a1Text))

  const a2 = runKit({ PATH: shimmed }, a.home, profile)
  const a2Text = read(a.patch)
  check('A-second-run-exits-0', a2.status === 0, `exit ${a2.status} ${(a2.stderr ?? '').trim()}`)
  check('A-second-run-does-not-duplicate-the-row', connectionRows(a2Text).length === 1, `${connectionRows(a2Text).length} row(s)`)
  check('A-second-run-leaves-the-file-unchanged', a2Text === a1Text, a2Text === a1Text ? 'byte-identical' : 'the second convergence rewrote the profile')

  // ── B: a machine that already carries its own name - replaced, not appended ────────────────
  const b = makeHome(rootHome, 'existing', BASE_B)
  const b1 = runKit({ PATH: shimmed }, b.home, profile)
  const b1Text = read(b.patch)
  check('B-run-exits-0', b1.status === 0, `exit ${b1.status} ${(b1.stderr ?? '').trim()}`)
  check('B-still-one-connection-row', connectionRows(b1Text).length === 1, `${connectionRows(b1Text).length} row(s): ${JSON.stringify(connectionRows(b1Text).map((row) => row.text))}`)
  check('B-address-replaced-with-the-machine-name', quoted(trustedLine(b1Text))[0] === NAME, trustedLine(b1Text))
  check('B-old-address-removed', !b1Text.includes(OLD_NAME), b1Text.includes(OLD_NAME) ? 'the old tailnet name survives in the profile' : 'gone')
  check('B-other-rows-and-settings-kept', rowIds(b1Text) === rowIds(BASE_B) && b1Text.startsWith(`# installed by the kit\n${OTHER_ROWS}\n`), rowIds(b1Text))
  check('B-launch-time-hosts-kept', trustedLine(b1Text).includes('...ctx.webStartup.trustedHosts'), trustedLine(b1Text))

  const b2 = runKit({ PATH: shimmed }, b.home, profile)
  check('B-second-run-leaves-the-file-unchanged', b2.status === 0 && read(b.patch) === b1Text, `exit ${b2.status}`)

  // ── C: no Tailscale at all - exit 0, the reason is named, the profile is not touched ───────
  const c = makeHome(rootHome, 'no-tailscale', BASE_B)
  const c1 = runKit({ PATH: stripped }, c.home, profile)
  const c1Text = read(c.patch)
  check('C-exits-0-without-tailscale', c1.status === 0, `exit ${c1.status} ${(c1.stderr ?? '').trim()}`)
  check('C-names-the-missing-tailscale', mentionsTailscale(`${c1.stderr ?? ''}${c1.stdout ?? ''}`), `${(c1.stderr ?? '').trim()} ${(c1.stdout ?? '').trim()}`)
  check('C-profile-unchanged', c1Text === BASE_B, c1Text === BASE_B ? 'byte-identical' : 'the profile changed without a tailnet address')

  // ── PA-AC-4, the half that needs no reboot: serve still publishes this machine's tailnet
  // name on https 443 -> the harness loopback. The name comes from the real machine, not the
  // shim: `tailscale serve status` is read, never written, and no reboot is performed.
  const realStatus = spawnSync('tailscale', ['status', '--json'], { encoding: 'utf8', timeout: 20000 })
  let realName = ''
  try { realName = JSON.parse(realStatus.stdout ?? '').Self.DNSName.replace(/\.$/, '') } catch { realName = '' }
  const serve = serveStatus()
  const publishedUrl = (serve.out.match(/https:\/\/\S+/) ?? [''])[0]
  check('AC4-serve-publishes-a-loopback-target', serve.status === 0 && /127\.0\.0\.1:3080/.test(serve.out), `exit ${serve.status}: ${serve.out.trim().slice(0, 600)}`)
  check('AC4-serve-publishes-this-machines-tailnet-name', realName !== '' && publishedUrl === `https://${realName}`, `published ${publishedUrl}, machine ${realName}`)
  check('AC4-serve-uses-the-https-default-port', !/https:\/\/\S+:\d+/.test(publishedUrl), publishedUrl)
} finally {
  if (control !== '') check(`negative-control:${control}`, false, 'the driver was asked to break its own assertion')
  for (const dir of [work, shim.dir]) {
    try { rmSync(dir, { recursive: true, force: true }) } catch { /* best effort */ }
  }
}

const failed = results.filter((entry) => !entry.pass)
const summary = {
  metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length },
  coveredCriterionIds: ['PA-AC-1', 'PA-AC-2', 'PA-AC-3', 'PA-AC-4'],
  results: results.map(({ name, pass, detail }) => ({ name, pass, detail })),
}
console.log(JSON.stringify({ root: ROOT, results, failed: failed.map((entry) => entry.name) }, null, 2))
if (process.env.CASE_SUMMARY) {
  mkdirSync(join(process.env.CASE_SUMMARY, '..'), { recursive: true })
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
