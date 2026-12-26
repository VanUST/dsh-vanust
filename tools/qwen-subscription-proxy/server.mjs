import http from 'node:http'
import https from 'node:https'
import tls from 'node:tls'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, dirname } from 'node:path'

const PORT = Number(process.env.QWEN_PROXY_PORT || 18080)
const CRED_PATH = process.env.QWEN_CREDENTIALS || join(homedir(), '.qwen', 'subscription_credentials.json')
const LOCAL_AUTH = 'Bearer local-qwen-proxy'
const MODEL = 'qwen4-max'
const MODELS = ['qwen4-max', 'qwen3.8-max', 'qwen3.8-flash']
const REFRESH_URL = 'https://auth.qwen.ai/api/oauth/token'

let memory = null

function rawRequest(urlString, { method = 'GET', headers = {}, body } = {}) {
  const url = new URL(urlString)
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy
  if (!proxy) {
    return new Promise((resolve, reject) => {
      const transport = url.protocol === 'https:' ? https : http
      const req = transport.request(url, { method, headers }, (res) => resolve({ status: res.statusCode, headers: res.headers, body: res }))
      req.on('error', reject)
      if (body) req.write(body)
      req.end()
    })
  }
  const p = new URL(proxy)
  return new Promise((resolve, reject) => {
    const connectReq = http.request({ host: p.hostname, port: p.port || 80, method: 'CONNECT', path: url.hostname + ':' + (url.port || 443), headers: { Host: url.hostname + ':' + (url.port || 443) } })
    connectReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) { socket.destroy(); reject(new Error('proxy CONNECT failed')); return }
      const secure = tls.connect({ socket, servername: url.hostname })
      secure.on('error', reject)
      secure.once('secureConnect', () => {
        const req = https.request({ host: url.hostname, port: url.port || 443, path: url.pathname + url.search, method, headers, agent: false, createConnection: () => secure }, (response) => resolve({ status: response.statusCode, headers: response.headers, body: response }))
        req.on('error', reject)
        if (body) req.write(body)
        req.end()
      })
    })
    connectReq.on('error', reject)
    connectReq.end()
  })
}

async function collect(stream) {
  const chunks = []
  for await (const chunk of stream) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

async function loadCredentials() {
  if (memory) return memory
  const raw = await readFile(CRED_PATH, 'utf8')
  memory = JSON.parse(raw)
  return memory
}

async function saveCredentials(next) {
  const raw = JSON.stringify(next, null, 2) + '\n'
  const tmp = join(dirname(CRED_PATH), '.subscription_credentials.' + process.pid + '.tmp')
  await writeFile(tmp, raw, { mode: 0o600 })
  await rename(tmp, CRED_PATH)
  memory = next
}

function tokenExpired(creds) {
  const value = creds?.tokens?.expiresAt
  if (value === undefined || value === null) return false
  const ms = typeof value === 'number' ? value : Date.parse(String(value))
  return Number.isFinite(ms) && ms <= Date.now() + 60000
}

async function refresh(creds) {
  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: String(creds.clientId || 'qwen-code-cli'),
    refresh_token: String(creds.tokens?.refresh_token || ''),
  }).toString()
  let data
  let lastError = null
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    try {
      const response = await rawRequest(REFRESH_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': 'Mozilla/5.0', Origin: 'https://chat.qwen.ai' }, body })
      const refreshText = (await collect(response.body)).toString('utf8')
      console.log('refresh response:', response.status, 'bytes', refreshText.length, 'attempt', attempt)
      if (response.status < 200 || response.status >= 300) throw new Error('token refresh failed: HTTP ' + response.status)
      try { data = JSON.parse(refreshText) } catch { throw new Error('token refresh returned non-JSON (' + refreshText.length + ' bytes)') }
      break
    } catch (error) {
      lastError = error
      if (attempt < 10) await new Promise((resolve) => setTimeout(resolve, 500))
    }
  }
  if (data === undefined) throw lastError ?? new Error('token refresh failed')
  const access = data.access_token ?? data.tokens?.access_token
  const refreshToken = data.refresh_token ?? data.tokens?.refresh_token ?? creds.tokens?.refresh_token
  if (typeof access !== 'string' || access === '') throw new Error('token refresh returned no access token')
  const expiresAt = data.expires_at ?? data.expiresAt
    ?? (typeof data.expires_in === 'number' ? Date.now() + data.expires_in * 1000 : creds.tokens?.expiresAt)
  const next = { ...creds, tokens: { ...creds.tokens, access_token: access, refresh_token: refreshToken, expiresAt } }
  await saveCredentials(next)
  return next
}

async function accessToken() {
  let creds = await loadCredentials()
  if (process.env.QWEN_FORCE_REFRESH === '1' || tokenExpired(creds)) creds = await refresh(creds)
  return { creds, token: creds.tokens?.access_token }
}

function json(res, status, value) {
  const body = JSON.stringify(value)
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body), 'Cache-Control': 'no-store' })
  res.end(body)
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 20 * 1024 * 1024) throw Object.assign(new Error('request too large'), { status: 413 })
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function upstreamModels() {
  const base = String(process.env.QWEN_API_BASE || 'https://api.qwen.ai/compatible-mode/v1').replace(/\/+$/, '')
  const { token } = await accessToken()
  const response = await rawRequest(base + '/models', { headers: { Accept: 'application/json', Authorization: 'Bearer ' + token } })
  if (response.status < 200 || response.status >= 300) throw new Error('models HTTP ' + response.status)
  const data = JSON.parse((await collect(response.body)).toString('utf8'))
  return Array.isArray(data?.data) ? data.data.map((row) => ({ id: String(row?.id ?? ''), object: 'model', owned_by: 'qwen-plus' })).filter((row) => row.id !== '') : []
}

async function upstream(creds, body, token) {
  const base = String(process.env.QWEN_API_BASE || 'https://api.qwen.ai/compatible-mode/v1').replace(/\/+$/, '')
  console.log('upstream endpoint:', base + '/chat/completions')
  let lastError = null
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    try {
      return await rawRequest(base + '/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json, text/event-stream',
          Authorization: 'Bearer ' + token,
          'Content-Length': Buffer.byteLength(body),
        },
        body,
      })
    } catch (error) {
      lastError = error
      if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, 400))
    }
  }
  throw lastError ?? new Error('upstream request failed')
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://127.0.0.1')
  if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { ok: true, service: 'qwen-subscription-proxy', model: MODEL })
  if (req.headers.authorization !== LOCAL_AUTH) return json(res, 401, { error: { message: 'unauthorized', type: 'authentication_error' } })
  if (req.method === 'GET' && url.pathname === '/v1/models') {
    try {
      const list = await upstreamModels()
      if (list.length > 0) return json(res, 200, { object: 'list', data: list })
    } catch { /* fall back to the known model */ }
    return json(res, 200, { object: 'list', data: MODELS.map((id) => ({ id, object: 'model', owned_by: 'qwen-plus', context_window: 1000000, max_tokens: 131072 })) })
  }
  if (req.method !== 'POST' || url.pathname !== '/v1/chat/completions') return json(res, 404, { error: { message: 'not found' } })
  try {
    const raw = await readBody(req)
    let parsed
    try { parsed = JSON.parse(raw.toString('utf8')) } catch { return json(res, 400, { error: { message: 'invalid JSON' } }) }
    if (parsed && typeof parsed === 'object') parsed.model = MODEL
    const outgoing = Buffer.from(JSON.stringify(parsed), 'utf8')
    let { creds, token } = await accessToken()
    let response = await upstream(creds, outgoing, token)
    if (response.status === 401) {
      creds = await refresh(creds)
      response = await upstream(creds, outgoing, creds.tokens?.access_token)
    }
    res.writeHead(response.status, {
      'Content-Type': response.headers['content-type'] || 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    })
    if (response.body) {
      for await (const chunk of response.body) res.write(Buffer.from(chunk))
    }
    res.end()
  } catch (error) {
    console.error('qwen-subscription-proxy error:', error?.message ?? error?.name ?? 'unknown')
    const status = typeof error?.status === 'number' ? error.status : 502
    if (!res.headersSent) json(res, status, { error: { message: status === 502 ? 'upstream request failed' : String(error.message) } })
    else res.end()
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log('qwen-subscription-proxy listening on http://127.0.0.1:' + PORT)
})
