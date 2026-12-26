/*
PURPOSE   R-H63: the selective egress proxy sends web-search and paper-search hosts (and the
          Codex route) through the VPN tunnel, leaves ordinary hosts direct, keeps the proxy
          opt-in, and the installed unit does not use the forbidden wildcard.
INPUTS    Installed unit host list (~/.config/systemd/user/redshield-proxy.service), installed
          host-proxy.mjs, a mock VPN Unix socket and a local direct HTTP server, both under /tmp.
          A legacy-hosts.txt next to this driver selects the previous configuration for red.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-3; exit 1 naming the failed step.
*/
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as createHttpServer, request as httpRequest } from 'node:http'
import { createServer as createNetServer } from 'node:net'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const legacyFile = fileURLToPath(new URL('./legacy-hosts.txt', import.meta.url))
const unitFile = `${process.env.HOME || ''}/.config/systemd/user/redshield-proxy.service`
const unit = readFileSync(unitFile, 'utf8')
const unitHosts = /^Environment=REDSHIELD_VPN_HOSTS=(.*)$/m.exec(unit)?.[1]?.trim() ?? ''
const hosts = existsSync(legacyFile) ? readFileSync(legacyFile, 'utf8').trim() : unitHosts
const proxyScript = `${process.env.HOME || ''}/.config/redshield-egress/host-proxy.mjs`
let failed = null
let step = 'start'
const dir = mkdtempSync(join(tmpdir(), 'h25-r63-'))
let proxy = null
let vpnServer = null
let directServer = null
try {
  step = 'unit-no-wildcard'
  assert.ok(hosts.length > 0, 'the unit carries an explicit host list')
  assert.equal(hosts.split(',').map((x) => x.trim()).includes('*'), false, 'REDSHIELD_VPN_HOSTS=* is not set')
  assert.equal(hosts.trim() === '*', false, 'the wildcard is not installed')

  const sockPath = join(dir, 'egress.sock')
  const stateDir = join(dir, 'state')
  mkdirSync(stateDir, { recursive: true })
  let vpnConnects = []
  vpnServer = createNetServer((socket) => {
    let responded = false
    socket.on('data', (chunk) => {
      const text = chunk.toString('utf8')
      if (!responded) {
        responded = true
        vpnConnects.push(text)
        socket.write('HTTP/1.1 200 Connection established\r\n\r\n')
      } else if (text.includes('GET ')) {
        socket.write('HTTP/1.1 200 OK\r\nContent-Length: 3\r\nConnection: close\r\n\r\nVPN')
      }
    })
  })
  await new Promise((resolve) => vpnServer.listen(sockPath, resolve))
  directServer = createHttpServer((req, res) => { res.writeHead(200, { 'content-length': '6' }); res.end('DIRECT') })
  await new Promise((resolve) => directServer.listen(0, '127.0.0.1', resolve))
  const directPort = directServer.address().port
  const proxyPort = 18180
  let log = ''
  proxy = spawn(process.execPath, [proxyScript], {
    env: { ...process.env, REDSHIELD_PROXY_PORT: String(proxyPort), REDSHIELD_EGRESS_SOCKET: sockPath, REDSHIELD_STATE_DIR: stateDir, REDSHIELD_VPN_HOSTS: hosts },
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  proxy.stderr.on('data', (chunk) => { log += chunk.toString('utf8') })
  for (let i = 0; i < 50 && !existsSync(join(stateDir, 'proxy.ready')); i += 1) await new Promise((r) => setTimeout(r, 100))
  assert.ok(existsSync(join(stateDir, 'proxy.ready')), 'the temporary proxy is listening on a free port')

  const request = (target) => new Promise((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port: proxyPort, method: 'GET', path: target, timeout: 2500 }, (res) => { let body = ''; res.on('data', (c) => body += c); res.on('end', () => resolve({ status: res.statusCode, body })) })
    req.on('timeout', () => { req.destroy(); reject(new Error('proxy request timeout for ' + target)) })
    req.on('error', reject)
    req.end()
  })

  step = 'web-search-through-vpn'
  const search = await request('http://api.deepseek.com/')
  assert.ok(search.body.includes('VPN'), 'api.deepseek.com (web_search host) goes through the VPN tunnel')
  assert.ok(log.includes('GET api.deepseek.com:80 via vpn'), 'the proxy routes the web-search host via vpn')

  step = 'paper-search-through-vpn'
  for (const host of ['arxiv.org', 'export.arxiv.org', 'huggingface.co']) {
    const res = await request('http://' + host + '/')
    assert.ok(res.body.includes('VPN'), host + ' (paper-search host) goes through the VPN tunnel')
  }
  const codex = await request('http://openai.com/')
  assert.ok(codex.body.includes('VPN'), 'the Codex route stays on the VPN')

  step = 'ordinary-host-direct'
  const direct = await request(`http://127.0.0.1:${directPort}/`)
  assert.ok(direct.body.includes('DIRECT'), 'an ordinary host is reached directly, not through the VPN')
  assert.ok(log.includes(`GET 127.0.0.1:${directPort} via direct`), 'the proxy logs the ordinary route as direct')
  assert.ok(vpnConnects.every((entry) => !entry.includes('127.0.0.1')), 'no ordinary host opens the VPN socket')

  for (const required of ['openai.com', 'api.deepseek.com', 'arxiv.org', 'export.arxiv.org', 'huggingface.co']) assert.ok(hosts.split(',').map((x) => x.trim()).includes(required), 'installed unit lists ' + required)
  console.log(JSON.stringify({ ok: true, check: 'h25-r63', hosts: hosts.split(',').length, viaVpn: ['openai.com', 'api.deepseek.com', 'arxiv.org', 'export.arxiv.org', 'huggingface.co'], direct: '127.0.0.1' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, hosts: hosts.split(',').length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) { failed = error; console.error(JSON.stringify({ ok: false, check: 'h25-r63', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) })) } finally {
  try { proxy?.kill('SIGTERM') } catch {}
  try { vpnServer?.close() } catch {}
  try { directServer?.close() } catch {}
  rmSync(dir, { recursive: true, force: true })
}
if (failed !== null) process.exit(1)
