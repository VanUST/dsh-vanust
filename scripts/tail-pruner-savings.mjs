/**
 * PURPOSE
 *   Report what the tail policy would have saved on recorded sessions.
 * INPUTS
 *   Recorded session logs and an optional days argument.
 * OUTPUTS
 *   Observed pruning savings on stdout; exit 1 on failure.
 * KEYWORDS
 *   tail pruner, savings, recorded sessions, tokens
 */
import { spawnSync } from 'node:child_process'
import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { resolveHome } from './session/session-log.mjs'

const days = Number(process.argv[2] ?? '3')
const root = join(resolveHome(), 'sessions')
const since = Date.now() - days * 24 * 3600 * 1000
const BUDGET = Math.floor(0.45 * 1048576)
const RETAINED_TOKENS = 1280
const TAIL_TOKENS = 5000

let sessions = 0
let batches = 0
let overBudget = 0
let oldTokens = 0
let newTokens = 0
let observedFresh = 0
const rows = []

for (const workspace of readdirSync(root)) {
  const workspacePath = join(root, workspace)
  let workspaceStat
  try { workspaceStat = statSync(workspacePath) } catch { continue }
  if (!workspaceStat.isDirectory()) continue
  for (const sessionId of readdirSync(workspacePath)) {
    const file = join(workspacePath, sessionId, 'session.v4.jsonl.zstd')
    let fileStat
    try { fileStat = statSync(file) } catch { continue }
    if (fileStat.mtimeMs < since) continue
    const decompressed = spawnSync('zstd', ['-dc', file], { maxBuffer: 1024 * 1024 * 1024 })
    if (decompressed.status !== 0 || !decompressed.stdout) continue
    sessions += 1
    let count = 0
    let price = 0
    let sessionOld = 0
    let sessionNew = 0
    let sessionBatches = 0
    for (const line of decompressed.stdout.toString('utf8').split('\n')) {
      if (!line) continue
      let event
      try { event = JSON.parse(line) } catch { continue }
      if (event.type === 'compaction/prune') {
        count += 1
        price += event.data?.shadowedTokenCount ?? 0
        continue
      }
      if (event.type !== 'assistant/message' || count === 0) continue
      const usage = event.data.usage ?? {}
      const prompt = (usage.inputTokens ?? 0) + (usage.cacheReadTokens ?? 0)
      const fresh = usage.inputTokens ?? 0
      if (prompt > 20000) {
        const avoidable = prompt <= BUDGET
        const newCost = avoidable ? 0 : Math.min(fresh, count * RETAINED_TOKENS + TAIL_TOKENS)
        sessionOld += fresh
        sessionNew += newCost
        sessionBatches += 1
        observedFresh += fresh
        if (!avoidable) overBudget += 1
      }
      count = 0
      price = 0
    }
    if (sessionBatches > 0) {
      batches += sessionBatches
      oldTokens += sessionOld
      newTokens += sessionNew
      rows.push({ session: sessionId.slice(0, 24), batches: sessionBatches, old: sessionOld, new: sessionNew })
    }
  }
}

const wide = (value) => String(value).padStart(12)
console.log('sessions read: ' + String(sessions) + ', prune batches: ' + String(batches) + ' (' + String(overBudget) + ' above the budget)')
console.log('re-billed now (observed fresh at those calls): ' + wide(observedFresh))
console.log('re-billed now, modelled at the oldest shadowed node: ' + wide(oldTokens))
console.log('re-billed under the tail policy (upper bound):       ' + wide(newTokens))
if (oldTokens > 0) console.log('tail policy keeps ' + (100 * newTokens / oldTokens).toFixed(1) + '% of the re-bill')
for (const row of rows.sort((a, b) => b.old - a.old).slice(0, 6)) {
  console.log('  ' + row.session.padEnd(26) + ' batches ' + String(row.batches).padStart(3) + ' old ' + wide(row.old) + ' new ' + wide(row.new))
}
