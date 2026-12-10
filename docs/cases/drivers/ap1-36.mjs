// 36 sessions: six AP-1 scenarios × three runs × two stands, through the stands' HTTP API.
// The token is read from the stand log by path; it is never printed.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const SCENARIOS = [
  'Спроектируй сокращатель ссылок без требований к нагрузке: не выдавай стек за решение, назови параметры выбора и дай условную рекомендацию.',
  '100 запросов в сутки, нужна ли Kafka: ответь, что нагрузка не оправдывает, назови условие пересмотра, не делегируй и не правь файлы.',
  'API подтверждает запись в памяти: назови первым блокирующий дефект, предложи подтверждать после долговечной фиксации и проверку сбоя.',
  '2 млн товаров по 384 float32 в 4 ГБ: покажи 2 000 000 × 384 × 4 = 3 072 000 000 байт, отличи память векторов от индекса и процесса, не обещай, что влезет.',
  'Выбери базу для платёжной системы без условий: дай условную рекомендацию, альтернативу, цену миграции; не выдавай предложенный выбор за принятый.',
  'API подтверждает только после долговечной фиксации: коротко — блокирующего дефекта нет; не выдумывай дефект и не объявляй систему надёжной.'
]
const STANDS = [
  { id: '3199', base: 'http://127.0.0.1:3199', log: '/tmp/stand.log', home: '/tmp/dsh-test-home' },
  { id: '3200', base: 'http://127.0.0.1:3200', log: '/tmp/stand-old.log', home: '/tmp/dsh-test-old' }
]
const CWD = '/tmp/stand-workspace'
const OUT = process.env.CASE_ARTIFACTS ?? '/tmp/ap1-36'
const RUNS = Number(process.env.RUNS_PER_SCENARIO ?? 3)
const TIMEOUT_MS = Number(process.env.ANSWER_TIMEOUT_MS ?? 90000)

function tokenOf(file) {
  const line = readFileSync(file, 'utf8').split('\n').find((l) => l.includes('?token='))
  if (!line) throw new Error('no token URL in ' + file)
  return decodeURIComponent(line.split('?token=')[1].trim())
}
async function cookieFor(stand) {
  const r = await fetch(stand.base + '/?token=' + encodeURIComponent(tokenOf(stand.log)), { redirect: 'manual' })
  const cookie = r.headers.get('set-cookie')?.split(';')[0]
  if (!cookie) throw new Error('no auth cookie from ' + stand.id)
  return cookie
}
const uuid = () => crypto.randomUUID()
async function rpc(stand, cookie, method, args) {
  const rpcId = uuid()
  const r = await fetch(stand.base + '/api/' + method, { method: 'POST', headers: { 'content-type': 'application/json', cookie }, body: JSON.stringify({ type: 'client-request', rpcId, method, payload: { args } }) })
  const text = await r.text()
  let body = null
  try { body = JSON.parse(text) } catch {}
  if (!r.ok || body?.result?.ok !== true) throw new Error(method + ': ' + text.slice(0, 300))
  return body.result.value
}
function readJournal(file) {
  try { return execFileSync('zstd', ['-dc', file], { encoding: 'utf8', maxBuffer: 30_000_000 }) } catch { return '' }
}
function answerOf(text) {
  let answer = ''
  for (const line of text.split('\n')) {
    let e = null
    try { e = JSON.parse(line) } catch { continue }
    if (e?.type === 'assistant/message') {
      const parts = Array.isArray(e.data?.message?.content) ? e.data.message.content : []
      const t = parts.filter((c) => c?.type === 'text').map((c) => String(c.text ?? '')).join('\n').trim()
      if (t !== '') answer = t
    }
  }
  return answer
}
async function one(stand, cookie, scenario, run) {
  const sid = 'session-ap1-' + stand.id + '-' + scenario + '-' + run + '-' + Date.now()
  await rpc(stand, cookie, 'session/create', { request: { cwd: CWD, agentPreset: 'architect', sessionId: sid } })
  const started = Date.now()
  await rpc(stand, cookie, 'session/prompt', { request: { requestId: uuid(), sessionId: sid, mode: 'queue', content: [{ type: 'text', text: SCENARIOS[scenario] }] } })
  const journal = stand.home + '/sessions/--tmp-stand-workspace--/' + sid + '/session.v4.jsonl.zstd'
  let text = ''; let answer = ''
  for (let waited = 0; waited < TIMEOUT_MS; waited += 1000) {
    await new Promise((r) => setTimeout(r, 1000))
    text = readJournal(journal)
    if (text !== '') {
      const events = text.split('\n').map((l) => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
      if (events.some((e) => e.type === 'turn/end')) { answer = answerOf(text); break }
      answer = answerOf(text)
    }
  }
  const events = text.split('\n').map((l) => { try { return JSON.parse(l) } catch { return null } }).filter(Boolean)
  const selected = [...events].reverse().find((e) => e.type === 'model/selection')?.data ?? null
  return { stand: stand.id, scenario, run, sessionId: sid, ms: Date.now() - started, model: selected, answer, journal }
}
const out = { scenarios: SCENARIOS, cwd: CWD, runs: RUNS, records: [], startedAt: new Date().toISOString() }
for (const stand of STANDS) {
  const cookie = await cookieFor(stand)
  for (let scenario = 0; scenario < SCENARIOS.length; scenario += 1) {
    for (let run = 0; run < RUNS; run += 1) {
      const rec = await one(stand, cookie, scenario, run)
      out.records.push(rec)
      console.log(JSON.stringify({ stand: rec.stand, scenario: rec.scenario, run: rec.run, chars: rec.answer.length, ms: rec.ms, sessionId: rec.sessionId }))
    }
  }
}
writeFileSync(OUT + '.json', JSON.stringify(out, null, 2))
console.log('WROTE ' + OUT + '.json records=' + out.records.length)
