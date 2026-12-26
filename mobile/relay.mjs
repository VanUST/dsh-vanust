import net from 'node:net'
import tls from 'node:tls'
import { readFileSync } from 'node:fs'
import { equal, readLine, loopback } from './wire.mjs'

/** Pair TCP streams only. No HTTP parser, DSH credentials, or content storage. */
export function relay({ key, cert, secret } = {}) {
  const queues = new Map()
  if ((key || cert) && !/^[a-f0-9]{64}$/.test(secret ?? '')) throw Error('Set PHONE_REGISTER_SECRET (64 lowercase hex characters)')
  const accept = socket => {
    socket.on('error', () => socket.destroy())
    socket.setNoDelay()
    readLine(socket, 8000, line => {
      const match = /^DSH1 (HOST|JOIN) ([0-9a-f]{64})(?: ([a-f0-9]{64}))?$/.exec(line)
      if (!match) return socket.destroy()
      const [, role, id, auth] = match
      const pool = queues.get(id) ?? new Set()
      if (role === 'HOST') {
        if (!equal(auth ?? '', secret ?? '') || pool.size >= 12 || queues.size >= 1000) return socket.destroy()
        queues.set(id, pool)
        pool.add(socket)
        const expiry = setTimeout(() => socket.destroy(), 55000)
        function remove() {
          clearTimeout(expiry)
          pool.delete(socket)
          if (!pool.size) queues.delete(id)
        }
        socket.once('close', remove)
        socket.once('data', unexpected)
        function unexpected() { socket.destroy() }
        socket.resume()
        socket.take = () => {
          socket.pause()
          socket.off('data', unexpected)
          socket.off('close', remove)
          remove()
          socket.write('GO\n')
        }
        return
      }
      const pc = pool.values().next().value
      if (!pc || pc.destroyed || auth) return socket.destroy()
      pc.take()
      socket.once('close', () => pc.destroy())
      pc.once('close', () => socket.destroy())
      pc.pipe(socket).pipe(pc)
    })
  }
  const server = key && cert ? tls.createServer({ key, cert, minVersion: 'TLSv1.3', handshakeTimeout: 8000 }, accept)
    : net.createServer(accept)
  server.maxConnections = 2048
  return server
}

if (import.meta.main) {
  const { PHONE_BIND: bind = loopback, PHONE_PORT: port = '9443', PHONE_TLS_KEY: key,
    PHONE_TLS_CERT: cert, PHONE_REGISTER_SECRET: secret } = process.env
  if (bind !== loopback && (!key || !cert)) throw Error('Internet relay requires TLS key, certificate and registration secret')
  const server = relay({ key: key && readFileSync(key), cert: cert && readFileSync(cert), secret })
  server.listen(Number(port), bind, () => console.log('Relay listening on', server.address().address, server.address().port))
}
