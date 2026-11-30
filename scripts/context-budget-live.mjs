/**
 * Live check: did the context-budget rules actually fire since the deployment started?
 *
 *   make context-live                 # sessions touched in the last 90 minutes
 *   make context-live MINUTES=120
 *
 * Reads the session logs (not a replay) and reports only what the running process wrote:
 *   - read-once reference lines in tool results (a repeated read replaced by the line)
 *   - compaction/prune events written by the tail pruner, with the tokens they shadowed
 *   - recorded steps that still exceeded the 400K ceiling
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'

const SIG = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const CEILING = 0.38 * 1_048_576
const argOf = (argv, name, fallback) => {
  const i = argv.indexOf('--' + name)
  return i >= 0 && argv[i + 1] !== undefined ? argv[i + 1] : fallback
}
function* frames(file) {
  const buf = fs.readFileSync(file)
  let start = -1
  for (let i = 0; i < buf.length - 3; i += 1) {
    if (buf[i] === SIG[0] && buf[i + 1] === SIG[1] && buf[i + 2] === SIG[2] && buf[i + 3] === SIG[3]) {
      if (start >= 0) yield buf.subarray(start, i)
      start = i
      i += 3
    }
  }
  if (start >= 0) yield buf.subarray(start)
}
const home = argOf(process.argv, 'home', path.join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh'))
const minutesArg = argOf(process.argv, 'minutes', null)
// The question this check answers is "did the rules fire since the deployment started", so the
// default baseline is the moment the installed profile was written (that is the apply). An
// arbitrary window was wrong: a 90-minute window reported 36 steps over the ceiling, all of
// them written before the restart, and it read like a failure of the new budget.
const restartAt = (() => {
  const file = path.join(home, 'profiles', 'web', 'cordis.patch.yml')
  try { return fs.statSync(file).mtimeMs } catch { return null }
})()
const since = minutesArg !== null
  ? Date.now() - Number(minutesArg) * 60_000
  : (restartAt ?? Date.now() - 90 * 60_000)
const minutes = Math.round((Date.now() - since) / 60_000)
const baseline = minutesArg !== null ? 'window' : (restartAt !== null ? 'deployment start ' + new Date(restartAt).toISOString() : 'fallback window')
const files = []
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(full)
    else if (entry.name === 'session.v4.jsonl.zstd' && fs.statSync(full).mtimeMs >= since) files.push(full)
  }
}
walk(path.join(home, 'sessions'))

let sessions = 0, steps = 0, stepsOverCeiling = 0
let references = 0, referenceBytes = 0
let prunes = 0, prunedTokens = 0
const perSession = []
for (const file of files) {
  let rest = ''
  let refs = 0, pr = 0, prTokens = 0, st = 0, over = 0
  const prompts = []
  try {
    for (const frame of frames(file)) {
      let decoded
      try { decoded = zlib.zstdDecompressSync(frame) } catch { continue }
      rest += decoded.toString('utf8')
      const parts = rest.split('\n')
      rest = parts.pop()
      for (const line of parts) {
        if (!line.trim()) continue
        let event
        try { event = JSON.parse(line) } catch { continue }
        // A session file keeps growing across a restart: only events WRITTEN in the window
        // count, or an old prune pass would be reported as if the new rules had made it.
        if ((event.time ?? 0) < since) continue
        if (event.type === 'tool/result') {
          const text = (event.data?.message?.content ?? []).map((c) => c.text ?? '').join('')
          if (text.startsWith('[read-once]')) { refs += 1; referenceBytes += text.length }
        } else if (event.type === 'compaction/prune') {
          pr += 1
          prTokens += event.data?.shadowedTokenCount ?? 0
        } else if (event.type === 'assistant/message' && event.data?.usage) {
          st += 1
          const prompt = (event.data.usage.cacheReadTokens ?? 0) + (event.data.usage.inputTokens ?? 0)
          prompts.push(prompt)
          if (prompt > CEILING) over += 1
        }
      }
    }
  } catch { continue }
  if (st === 0) continue
  sessions += 1; steps += st; stepsOverCeiling += over
  references += refs; prunes += pr; prunedTokens += prTokens
  perSession.push({ file: path.basename(path.dirname(file)), steps: st, refs, prunes: pr, prunedTokens: prTokens, over, prompts })
}
console.log('context-budget live  baseline=' + baseline + ' (' + minutes + 'm)  sessions=' + sessions + '  steps=' + steps)
console.log('  read-once reference lines    ' + String(references).padStart(8))
console.log('  read-once bytes replaced     ' + String(referenceBytes).padStart(8))
console.log('  tail-pruner passes           ' + String(prunes).padStart(8))
console.log('  tokens shadowed by pruning   ' + String(prunedTokens).padStart(8))
console.log('  steps above the 400K ceiling ' + String(stepsOverCeiling).padStart(8))
const top = perSession.sort((a, b) => (b.refs + b.prunes) - (a.refs + a.prunes)).slice(0, 5)
for (const row of top) {
  const low = row.prompts.length ? Math.min(...row.prompts) : 0
  const high = row.prompts.length ? Math.max(...row.prompts) : 0
  console.log('   ' + row.file.slice(0, 14) + ' steps ' + String(row.steps).padStart(4) + ' read-once ' + String(row.refs).padStart(3) + ' prunes ' + String(row.prunes).padStart(3) + ' shadowed ' + String(row.prunedTokens).padStart(7) + ' over400K ' + String(row.over).padStart(3) + ' prompt ' + String(Math.round(low / 1000)) + 'K..' + String(Math.round(high / 1000)) + 'K')
}
if (references === 0 && prunes === 0) {
  console.log('nothing fired in this window: no traffic, or a session still running the preset it was created with')
}
