import tls from 'node:tls'
import { createHash, X509Certificate } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { home, load, save } from './state.mjs'
import { connectRelay, readLine, equal } from './wire.mjs'
import { gateway } from './gateway.mjs'
import { harness } from './harness.mjs'
import { listenPrivate } from './tailnet.mjs'

export const digest = data => createHash('sha256').update(data).digest('hex')
export const serverPin = () => digest(new X509Certificate(readFileSync(join(home, 'cert.pem'))).raw)

export function serve(pc, { dsh = harness(pc), onListening, onChat, onNetwork } = {}) {
  const open = gateway(pc.dshPort, onChat)
  const streams = new Map()
  const waiting = new Set()
  let closing = false
  function authorized(fp) {
    try { return load('device').fingerprint === fp } catch { return false }
  }
  const monitor = setInterval(() => {
    for (const [s, fp] of streams) if (!authorized(fp)) s.destroy()
  }, 400)
  function pair(socket, fp, ticket) {
    const invite = load('invitation')
    if (!invite.ticket || !equal(ticket, invite.ticket) || !(Date.now() < invite.until) || load('device').fingerprint) return socket.destroy()
    // Only the first peer can claim this ticket. A captured QR alone never grants access.
    save('invitation', { claimed: ticket, fingerprint: fp, until: invite.until })
    const poll = setInterval(() => {
      try {
        if (authorized(fp)) { clearInterval(poll); socket.end('PAIRED\n') }
        else if (Date.now() >= invite.until || load('invitation').claimed !== ticket) socket.destroy()
      } catch { socket.destroy() }
    }, 250)
    socket.once('close', () => clearInterval(poll))
  }
  async function handle(socket, fp, line) {
    const pairRequest = /^PAIR ([a-f0-9]{64})$/.exec(line)
    if (pairRequest) return pair(socket, fp, pairRequest[1])
    if (!authorized(fp)) return socket.end('DENIED\n')
    streams.set(socket, fp)
    socket.once('close', () => streams.delete(socket))
    if (line === 'STATUS') return socket.end(await dsh.status() + '\n')
    if (line === 'START') return socket.end((await dsh.start() ? 'STARTED' : 'DENIED') + '\n')
    const match = /^OPEN ([1-9][0-9]{3,4}) ([a-f0-9]{64})$/.exec(line)
    if (!match || Number(match[1]) > 65535) return socket.destroy()
    const cookie = await dsh.login()
    if (!cookie || socket.destroyed || !authorized(fp)) return socket.destroy()
    open(socket, match[1], match[2], cookie)
  }
  // Pairing uses a self-signed Android Keystore certificate. TLS verifies possession;
  // the local grant, not public CA membership, authorizes subsequent requests.
  const inner = tls.createServer({
    cert: readFileSync(join(home, 'cert.pem')), key: readFileSync(join(home, 'key.pem')),
    minVersion: 'TLSv1.3', requestCert: true, rejectUnauthorized: false, handshakeTimeout: 10000,
  }, socket => {
    socket.on('error', () => socket.destroy())
    const leaf = socket.getPeerCertificate()?.raw
    if (!leaf || socket.isSessionReused()) return socket.destroy()
    const fp = digest(leaf)
    readLine(socket, 10000, line => handle(socket, fp, line).catch(() => socket.destroy()))
  })
  function maintain(backoff = 500) {
    if (closing) return
    let joined = false
    const channel = connectRelay(pc, () => {
      channel.write('DSH1 HOST ' + pc.id + (pc.secret ? ' ' + pc.secret : '') + '\n')
      readLine(channel, 65000, response => {
        if (response !== 'GO' || streams.size >= 32) return channel.destroy()
        joined = true
        channel.setTimeout(0) // The idle pool timeout must not interrupt confirmation or WebSockets.
        waiting.delete(channel)
        maintain()
        // Fence the relay preface from TLS, including when both peers share one event loop.
        channel.write('READY\n')
        inner.emit('connection', channel)
      })
    })
    channel.setTimeout(70000, () => channel.destroy())
    waiting.add(channel)
    channel.once('close', () => {
      waiting.delete(channel)
      if (!joined && !closing) setTimeout(() => maintain(Math.min(10000, backoff * 2)), backoff + Math.random() * 250)
    })
  }
  if (onListening) inner.once('listening', onListening)
  const stopPrivate = pc.v === 2 ? listenPrivate(inner, pc, onNetwork) : null
  if (!stopPrivate) for (let i = 0; i < 8; i++) maintain()
  return () => {
    closing = true
    stopPrivate?.()
    clearInterval(monitor)
    for (const socket of [...waiting, ...streams.keys()]) socket.destroy()
  }
}
