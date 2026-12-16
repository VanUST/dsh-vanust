/**
 * PURPOSE
 *   Read the machine tailnet name and keep it in the installed profile connection row.
 * INPUTS
 *   Tailscale status output, the profile patch path and the machine tailnet name.
 * OUTPUTS
 *   Tailnet address result, updated connection row text and the written row action.
 * KEYWORDS
 *   kit-update, tailnet, profile patch, trusted hosts
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { readModelConfigRow } from './inventory.mjs'

// ── the machine's tailnet name in the installed profile (ARCH-PHONE-1) ─────

/**
 * The tailnet name Tailscale assigns THIS machine, or the named reason there is none.
 *
 * WHY THE MACHINE ANSWERS. The name lives in Tailscale, not in the kit: the kit's profile is
 * shared by every machine, and a placeholder would need the same substitution anyway. `Self`
 * in `tailscale status --json` is this node, and its `DNSName` is the FQDN with a trailing
 * dot; the browser's Host has no dot. The shape is verified before the name is written, so a
 * half-initialised tailnet ("BackendState: NeedsLogin") cannot put a wrong host in trustedHosts.
 */
export function tailnetAddress(runner = spawnSync) {
  const result = runner('tailscale', ['status', '--json'], { encoding: 'utf8', timeout: 15000, stdio: ['ignore', 'pipe', 'pipe'] })
  if (result?.error !== undefined && result?.error !== null) {
    const missing = result.error.code === 'ENOENT'
    return { ok: false, reason: missing ? 'tailscale is not installed or not on PATH' : `tailscale could not run (${result.error.code ?? result.error.message})` }
  }
  if (result?.status !== 0) return { ok: false, reason: `tailscale status exited ${result?.status ?? 'without a status'}; tailscale is off or not logged in` }
  let status
  try {
    status = JSON.parse(result.stdout ?? '')
  } catch {
    return { ok: false, reason: 'tailscale status printed no JSON' }
  }
  const backend = typeof status?.BackendState === 'string' ? status.BackendState : ''
  if (backend !== 'Running') return { ok: false, reason: `tailscale backend is ${backend === '' ? 'unknown' : backend}, not Running` }
  const reported = typeof status?.Self?.DNSName === 'string' ? status.Self.DNSName.trim() : ''
  const name = reported.replace(/\.$/, '')
  if (!/^[A-Za-z0-9][A-Za-z0-9-]*(?:\.[A-Za-z0-9-]+)*\.ts\.net$/.test(name)) {
    return { ok: false, reason: `tailscale reported no verified self DNS name (Self.DNSName=${JSON.stringify(reported)})` }
  }
  return { ok: true, name }
}

const TRUSTED_EXPANSION = '...ctx.webStartup.trustedHosts'
const TAILNET_ROW_ID = '- id: connection'

/** The canonical row written when the installed profile has no connection row yet. */
function canonicalConnectionRow(name) {
  return [
    '# ── phone over Tailscale: the tailnet name is the authority the browser uses ──',
    '# Tailscale owns the DNS name of this machine; convergence keeps it in trustedHosts and',
    '# keeps the launch-time hosts from ctx.webStartup.trustedHosts. Other rows of this profile',
    '# come from the kit.',
    TAILNET_ROW_ID,
    '  config:',
    `    trustedHosts: !!js "['${name}', ${TRUSTED_EXPANSION}]"`,
    '    cookieMaxAgeDays: 3650',
  ].join('\n')
}

/**
 * One connection row with the machine's name first in trustedHosts.
 *
 * The rest of the row is kept verbatim: the address is the only setting convergence owns. A
 * previous tailnet name is replaced (Tailscale owns it), other hosts stay, and the
 * `...ctx.webStartup.trustedHosts` expansion stays when the row had it - a config override
 * replaces the row's whole config, so dropping it would silently discard `--trusted-host`.
 * A trustedHosts written in a form this function does not parse is left alone with a reason.
 */
export function tailnetRowText(existingText, name) {
  if (existingText === null || existingText === undefined || existingText.trim() === '') return { text: canonicalConnectionRow(name) }
  const lines = existingText.split('\n')
  const at = lines.findIndex((line) => /^\s*trustedHosts:/.test(line))
  if (at === -1) {
    const configAt = lines.findIndex((line) => /^\s*config:\s*$/.test(line))
    const entry = `    trustedHosts: !!js "['${name}', ${TRUSTED_EXPANSION}]"`
    if (configAt === -1) return { text: [...lines, '  config:', entry].join('\n') }
    return { text: [...lines.slice(0, configAt + 1), entry, ...lines.slice(configAt + 1)].join('\n') }
  }
  if (!/^\s*trustedHosts:\s*!!js\s*"/.test(lines[at])) {
    return { reason: 'the connection row states trustedHosts in a form this convergence does not rewrite' }
  }
  const value = lines[at].replace(/^\s*trustedHosts:\s*/, '')
  const expansion = value.includes(TRUSTED_EXPANSION)
  const current = [...value.matchAll(/'([^']*)'/g)].map((match) => match[1])
  const kept = current.filter((entry) => entry !== name && !/\.ts\.net$/i.test(entry))
  const items = [name, ...kept].map((entry) => `'${entry}'`)
  if (expansion) items.push(TRUSTED_EXPANSION)
  lines[at] = lines[at].replace(/^(\s*)trustedHosts:.*$/, (_line, indent) => `${indent}trustedHosts: !!js "[${items.join(', ')}]"`)
  return { text: lines.join('\n') }
}

/**
 * Write that row into an installed patch file. Idempotent: the same name over the same row
 * changes nothing. A duplicate connection row (an invalid profile) is collapsed to one, and the
 * first row is the one kept.
 */
export function writeTailnetRow(patchPath, name, baseText = undefined) {
  const text = readFileSync(patchPath, 'utf8')
  const lines = text.split('\n')
  const starts = []
  for (let at = 0; at < lines.length; at += 1) if (lines[at] === TAILNET_ROW_ID) starts.push(at)
  const spans = starts.map((start, index) => {
    const limit = index + 1 < starts.length ? starts[index + 1] : lines.length
    let end = start + 1
    while (end < limit && !/^- /.test(lines[end])) end += 1
    while (end > start + 1 && lines[end - 1].trim() === '') end -= 1
    return { start, end }
  })
  const existing = baseText !== undefined && baseText !== null
    ? baseText
    : (spans.length === 0 ? null : lines.slice(spans[0].start, spans[0].end).join('\n'))
  const built = tailnetRowText(existing, name)
  if (built.reason !== undefined) return { ok: false, reason: built.reason }
  const next = [...lines]
  for (const span of spans.slice(1).reverse()) next.splice(span.start, span.end - span.start)
  if (spans.length === 0) {
    let last = next.length
    while (last > 0 && next[last - 1].trim() === '') last -= 1
    next.splice(last, 0, '', ...built.text.split('\n'))
  } else {
    next.splice(spans[0].start, spans[0].end - spans[0].start, ...built.text.split('\n'))
  }
  const output = next.join('\n')
  if (output === text) return { ok: true, action: 'kept' }
  writeFileSync(patchPath, output)
  return { ok: true, action: 'written' }
}

/**
 * Ensure the installed profile of `home` names the machine's tailnet address, once.
 *
 * Never throws and never fails convergence: an absent Tailscale, a machine that is not logged in
 * or a row in an unknown shape leaves the profile valid and the reason is what the caller logs.
 * `address` is injectable so the rule can be exercised without a tailnet.
 */
export function convergeTailnetRow({ home, profile, address = undefined, baseRow = null }) {
  const resolved = address ?? tailnetAddress()
  if (resolved?.ok !== true) return { ok: true, action: 'skipped', reason: resolved?.reason ?? 'no tailnet address' }
  const patchPath = join(home, 'profiles', profile, 'cordis.patch.yml')
  if (!existsSync(patchPath)) return { ok: true, action: 'skipped', reason: `no installed profile patch at ${patchPath}` }
  // baseRow is the connection row the machine had before the kit copy replaced the file: its
  // other settings are the machine's, and only the trustedHosts entry belongs to convergence.
  const result = writeTailnetRow(patchPath, resolved.name, baseRow ?? undefined)
  if (result.ok !== true) return { ok: true, action: 'skipped', reason: result.reason }
  return { ok: true, action: result.action, name: resolved.name, path: patchPath }
}

/** Replace the kit's model row in a freshly written patch with the machine's own. */
function keepModelConfigRow(patchPath, saved) {
  const current = readModelConfigRow(patchPath)
  if (!current || current === saved) return false
  const text = readFileSync(patchPath, 'utf8')
  writeFileSync(patchPath, text.replace(current, () => saved))
  return true
}


export { keepModelConfigRow }
