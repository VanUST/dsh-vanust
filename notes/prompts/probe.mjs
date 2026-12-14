// Probe: read the first system/message of the latest session per preset, print bytes and sha256.
// Run from the kit root: node notes/prompts/probe.mjs
import { readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { sessionEvents, systemText, sha, utf8 } from './sess.mjs'

const root = '/home/iustimov/.npm/dsh/sessions'
const out = new URL('.', import.meta.url).pathname
mkdirSync(out, { recursive: true })

/** Latest session per preset, with the first system/message of that session. */
const best = new Map()
const workspaces = readdirSync(root)
for (const ws of workspaces) {
  const wsDir = join(root, ws)
  let entries = []
  try { entries = readdirSync(wsDir, { withFileTypes: true }) } catch { continue }
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const file = join(wsDir, entry.name, 'session.v4.jsonl.zstd')
    if (!existsSync(file)) continue
    let preset = ''
    let created = ''
    let system = null
    await sessionEvents(file, (event) => {
      if (event.type === 'session') created = String(event.data?.createdAt ?? event.data?.header?.createdAt ?? '')
      if (event.type === 'agent-preset/selected') preset = String(event.data?.preset ?? event.data?.agentPreset ?? event.data?.id ?? preset)
      if (event.type === 'system/message') { system = event; return false }
      return true
    })
    if (preset === '' || system === null) continue
    const text = systemText(system)
    if (text === '') continue
    const previous = best.get(preset)
    if (previous === undefined || created > previous.created) best.set(preset, { preset, session: entry.name, workspace: ws, created, text })
  }
}
const rows = [...best.values()].sort((a, b) => a.preset.localeCompare(b.preset))
writeFileSync(join(out, 'index.json'), JSON.stringify(rows.map((row) => ({ preset: row.preset, session: row.session, workspace: row.workspace, created: row.created, bytes: utf8(row.text), sha256: sha(row.text) })), null, 2))
for (const row of rows) writeFileSync(join(out, row.preset + '.txt'), row.text)
console.log(rows.map((row) => [row.preset, row.session, utf8(row.text), sha(row.text).slice(0, 16)].join(' | ')).join('\n'))
