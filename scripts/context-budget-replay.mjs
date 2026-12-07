/**
 * Proof by replay: what the context-budget rules would have saved on recorded sessions.
 *
 *   node scripts/context-budget-replay.mjs --days 7 --config after
 *   node scripts/context-budget-replay.mjs --days 7 --config before
 *   node scripts/context-budget-replay.mjs --days 7 --config off
 *
 * The rules are the SHIPPED ones: @cc/dsh-read-once's real tools/post-execute listener and
 * @cc/dsh-tail-pruner's real pruneContent/resolveConfig. Only the input is a recording,
 * replayed in order. The saving of a rewrite lasts from the step that made it to the end of
 * the session; compaction is not modelled (it would shorten, not lengthen, the saving).
 *
 * before = budgetRatio 0.45, thresholdChars 8192, no read-once (the deployment until 2026-11-30)
 * after  = budgetRatio 0.40, thresholdChars 4096 with a 2048/512 cut, read-once mounted
 * off    = both rules disabled (the negative control: it must report zero saving)
 */
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { apply as applyReadOnce } from '../plugins/read-once/read-once.mjs'
import { pruneContent, resolveConfig as resolveTail } from '../plugins/tail-pruner/tail-pruner.mjs'

const SIG = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])
const CHARS_PER_TOKEN = 3.35
const WINDOW = 1_048_576
const PRICE = { hit: 0.006, miss: 0.30 } // USD per 1M tokens, peak
const CONFIGS = {
  before: { budgetRatio: 0.45, thresholdChars: 8192, headChars: 4096, tailChars: 1024, protectResults: 3, readOnce: false },
  after: { budgetRatio: 0.40, thresholdChars: 4096, headChars: 2048, tailChars: 512, protectResults: 3, readOnce: true },
  off: { budgetRatio: 0.999, thresholdChars: 8192, headChars: 4096, tailChars: 1024, protectResults: 3, readOnce: false },
}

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
function sessionFiles(root, since) {
  const out = []
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.name === 'session.v4.jsonl.zstd' && fs.statSync(full).mtimeMs >= since) out.push(full)
    }
  }
  walk(root)
  return out
}
const textOf = (content) => {
  if (content == null) return ''
  const arr = Array.isArray(content) ? content : [content]
  let s = ''
  for (const c of arr) {
    if (typeof c === 'string') s += c
    else if (c && c.text) s += c.text
  }
  return s
}
function readOnceHarness() {
  const handlers = new Map()
  applyReadOnce(
    { logger: { warn() {} }, on(event, handler) { handlers.set(event, handler); return () => handlers.delete(event) } },
    {},
  )
  return handlers.get('tools/post-execute')
}

const cfgName = argOf(process.argv, 'config', 'after')
const config = CONFIGS[cfgName]
if (!config) { console.error('unknown --config: ' + cfgName); process.exit(2) }
const days = Number(argOf(process.argv, 'days', '7'))
const home = argOf(process.argv, 'home', path.join(process.env.USERPROFILE ?? process.env.HOME ?? '.', '.dsh'))
const since = Date.now() - days * 86_400_000
const tail = resolveTail({
  budgetRatio: config.budgetRatio,
  thresholdChars: config.thresholdChars,
  headChars: config.headChars,
  tailChars: config.tailChars,
  protectResults: config.protectResults,
})
const budget = config.budgetRatio * WINDOW
const listener = readOnceHarness()

let sessions = 0, readCalls = 0, replaced = 0, savedBytes = 0
let prunePasses = 0, pruneRemovedTokens = 0, savedReadTokens = 0, removedBytes = 0
let allSteps = 0, allPrompt = 0

for (const file of sessionFiles(path.join(home, 'sessions'), since)) {
  let rest = ''
  const events = []
  try {
    for (const frame of frames(file)) {
      let decoded
      try { decoded = zlib.zstdDecompressSync(frame) } catch { continue }
      rest += decoded.toString('utf8')
      const parts = rest.split('\n')
      rest = parts.pop()
      for (const line of parts) { if (line.trim()) { try { events.push(JSON.parse(line)) } catch {} } }
    }
  } catch { continue }
  const header = events.find((e) => e.type === 'session')
  if (!header || (header.createdAt ?? 0) < since) continue
  sessions += 1
  const cwd = header.cwd ?? process.cwd()

  // one ordered model of the session
  const calls = new Map()
  const results = []
  const steps = []
  let step = 0
  for (const event of events) {
    const data = event.data ?? {}
    if (event.type === 'step/start') step = data.step
    else if (event.type === 'tool/call') {
      let args = {}
      try { args = JSON.parse(data.arguments ?? '{}') } catch {}
      if (data.name) calls.set(data.callId, { name: data.name, args })
    } else if (event.type === 'assistant/message' && data.usage) {
      steps.push({ step, tokens: (data.usage.cacheReadTokens ?? 0) + (data.usage.inputTokens ?? 0) })
    } else if (event.type === 'tool/result') {
      const msg = data.message ?? {}
      if (msg.isError) continue
      // A PTC inner call never reaches the model: only the printed projection does. Counting
      // its result would invent a saving the conversation never paid for.
      if (String(msg.toolCallId ?? '').includes(':ptc:')) continue
      const meta = calls.get(msg.toolCallId)
      const text = textOf(msg.content)
      results.push({ step, name: meta?.name ?? null, filePath: meta?.args?.file_path ?? null, text, bytes: text.length })
    }
  }
  const totalSteps = steps.length
  if (totalSteps === 0) continue
  allSteps += totalSteps
  allPrompt += steps.reduce((a, s) => a + s.tokens, 0)

  // ---- read-once: the real listener, fed the recorded reads in order
  if (config.readOnce && listener) {
    const session = { header: { cwd } }
    for (const r of results) {
      if (r.name !== 'read' || !r.filePath) continue
      readCalls += 1
      const exec = {
        name: 'read',
        callId: 'replay-' + String(r.step),
        arguments: { file_path: r.filePath },
        signal: { aborted: false },
        agent: { session },
      }
      const result = { value: { path: r.filePath, offset: 1, lines: [], totalLines: 1 }, content: [{ type: 'text', text: r.text }] }
      const decision = await listener(exec, result, async () => ({ kind: 'accept' }))
      const after = textOf(decision?.content ?? result.content).length
      if (decision?.kind === 'accept' && after < r.bytes) {
        replaced += 1
        const saved = (r.bytes - after) / CHARS_PER_TOKEN
        savedBytes += r.bytes - after
        savedReadTokens += saved * Math.max(1, totalSteps - r.step)
        r.bytes = after
        r.replaced = true
      }
    }
  } else {
    for (const r of results) if (r.name === 'read' && r.filePath) readCalls += 1
  }

  // ---- tail pruner: newest-first above the budget, the newest N protected
  const live = results.map((r) => ({ ...r, pruned: false }))
  let removedSoFar = 0
  for (const s of steps) {
    let projected = s.tokens - removedSoFar
    if (projected > budget) {
      let excess = projected - budget
      let touched = false
      for (let j = live.length - 1; j >= 0 && excess > 0; j -= 1) {
        if (j >= live.length - config.protectResults) continue
        const item = live[j]
        // A result recorded later in the session does not exist at this step: pruning it here
        // would credit steps that never carried it. The critic measured that mistake at
        // 5 940 961 tokens of the 245.1 M claim.
        if (!(item.step < s.step)) continue
        if (item.pruned || item.bytes <= tail.thresholdChars) continue
        const prunedBytes = textOf(pruneContent([{ type: 'text', text: 'x'.repeat(item.bytes) }], tail)).length
        if (!(prunedBytes < item.bytes)) continue
        const removed = (item.bytes - prunedBytes) / CHARS_PER_TOKEN
        removedBytes += item.bytes - prunedBytes
        item.bytes = prunedBytes
        item.pruned = true
        touched = true
        removedSoFar += removed
        excess -= removed
        projected = Math.max(0, projected - removed)
      }
      if (touched) prunePasses += 1
    }
    pruneRemovedTokens += Math.max(0, Math.min(removedSoFar, s.tokens))
  }
}

const readOnceTokens = savedReadTokens
console.log('context-budget replay  config=' + cfgName + '  days=' + days + '  sessions=' + sessions)
console.log('  replayed prompt tokens        ' + String(allPrompt).padStart(9) + '  over ' + String(allSteps) + ' steps')
console.log('  read calls                    ' + String(readCalls).padStart(9))
console.log('  reads replaced by a line      ' + String(replaced).padStart(9))
console.log('  bytes not re-sent (read-once) ' + String(savedBytes).padStart(9))
console.log('  prune passes                  ' + String(prunePasses).padStart(9))
console.log('  bytes removed by the pruner   ' + String(Math.round(removedBytes)).padStart(9))
console.log('  prompt tokens not re-sent     ' + String(Math.round(pruneRemovedTokens + readOnceTokens)).padStart(9))
console.log('    of which read-once          ' + String(Math.round(readOnceTokens)).padStart(9))
console.log('    of which tail pruner        ' + String(Math.round(pruneRemovedTokens)).padStart(9))
console.log('  saved at the cache rate       $' + (((pruneRemovedTokens + readOnceTokens) / 1e6) * PRICE.hit).toFixed(2))

// The negative control: with both rules disabled the replay must report no saving at all.
const totalTokens = pruneRemovedTokens + readOnceTokens
if (cfgName === 'off') {
  if (totalTokens !== 0 || replaced !== 0) {
    console.error('negative control FAILED: rules off still reported ' + String(Math.round(totalTokens)) + ' tokens and ' + String(replaced) + ' replacements')
    process.exit(1)
  }
  console.log('negative control ok: rules off, nothing saved')
}
