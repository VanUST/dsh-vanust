import http from 'node:http'
import { equal, loopback } from './wire.mjs'

// Each accepted inner TLS socket is already bound to one phone. Check the WebView
// capability on *every* HTTP request as other apps can also reach Android loopback.
export function gateway(port, onChat) {
  const target = loopback + ':' + port
  const channels = new Set()
  function forward(req, res, head) {
    const socket = req.socket
    const { browser, token, cookie } = socket.phone
    const reject = () => {
      if (res && !res.headersSent) res.writeHead(403, { connection: 'close' }).end()
      else socket.destroy()
    }
    const headers = req.headers
    if (headers.host !== browser || !headers.cookie?.split(/;\s*/).some(v => equal(v, 'dshphone=' + token))) return reject()
    if (headers.origin && headers.origin !== 'http://' + browser) return reject()
    if (headers['sec-fetch-site'] === 'cross-site' || !/^\/(?![\/\\])/.test(req.url)) return reject()
    let url
    try { url = new URL(req.url, 'http://' + browser) } catch { return reject() }
    if (url.pathname === '/connect' || url.pathname === '/api/phone-control' || url.searchParams.has('token')) return reject()
    if (!res && (headers.upgrade?.toLowerCase() !== 'websocket' || req.method !== 'GET' || !headers.origin)) return reject()
    // Each PhoneLink.open() creates one token shared by all requests in that WebView.
    // Only a validated navigation can retire a previous window, never a failed probe.
    if (res && req.method === 'GET' && url.pathname === '/') {
      for (const other of channels) if (other.phone.token !== token) other.destroy()
    }
    const outgoing = { host: target, cookie }
    for (const [k,v] of Object.entries(headers)) {
      if (/^(accept(-encoding|-language)?|user-agent|content-type|content-length|if-none-match|range|if-range|cache-control|sec-websocket-(key|version|protocol|extensions))$/.test(k)) outgoing[k] = v
    }
    if (headers.origin) outgoing.origin = 'http://' + target
    if (!res) Object.assign(outgoing, { connection: 'Upgrade', upgrade: 'websocket' })
    const upstream = http.request({ host: loopback, port, path: req.url, method: req.method, headers: outgoing, agent: false })
    upstream.on('error', () => {
      if (res && !res.headersSent) res.writeHead(502).end()
      else socket.destroy()
    })
    if (res) res.on('close', () => upstream.destroy())
    else socket.once('close', () => upstream.destroy())
    upstream.on('response', answer => {
      if (!res) { answer.destroy(); return reject() }
      const safe = { ...answer.headers }
      for (const key of ['set-cookie','connection','transfer-encoding','keep-alive','upgrade','alt-svc','clear-site-data']) delete safe[key]
      safe['cache-control'] = 'no-store'
      safe['referrer-policy'] = 'no-referrer'
      const csp = "connect-src 'self' ws://" + browser + "; form-action 'self'; base-uri 'self'; frame-src 'self'; object-src 'none'; frame-ancestors 'none'"
      safe['content-security-policy'] = [safe['content-security-policy'], csp].filter(Boolean)
      res.writeHead(answer.statusCode, safe)
      answer.on('error', () => res.destroy()).pipe(res)
    })
    upstream.on('upgrade', (answer, web, rest) => {
      if (res || socket.destroyed) return web.destroy()
      const lines = ['HTTP/1.1 101 Switching Protocols','Connection: Upgrade','Upgrade: websocket']
      for (const [k,v] of Object.entries(answer.headers)) if (k.startsWith('sec-websocket-')) lines.push(k + ': ' + v)
      socket.write(lines.join('\r\n') + '\r\n\r\n')
      if (url.pathname === '/api') onChat?.(socket)
      if (rest.length) socket.write(rest)
      if (head.length) web.write(head)
      socket.once('close', () => web.destroy())
      web.on('error', () => web.destroy()).once('close', () => socket.destroy())
      web.pipe(socket).pipe(web)
    })
    req.pipe(upstream)
  }
  const server = http.createServer({ maxHeaderSize: 16384, headersTimeout: 15000 }, forward)
  server.on('upgrade', (req, socket, head) => forward(req, null, head))
  server.on('connect', (_, s) => s.destroy())
  server.on('clientError', (_, s) => s.destroy())
  return (socket, browserPort, token, cookie) => {
    socket.phone = { browser: loopback + ':' + browserPort, token, cookie }
    // Detect a disappeared phone even if it never opens another window.
    socket.setKeepAlive(true, 30000)
    channels.add(socket)
    socket.once('close', () => channels.delete(socket))
    socket.write('OK\n')
    server.emit('connection', socket)
    socket.resume()
  }
}
