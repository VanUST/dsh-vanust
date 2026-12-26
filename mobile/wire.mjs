import net from 'node:net'
import tls from 'node:tls'
import { timingSafeEqual } from 'node:crypto'

export const loopback = '127.0.0.1'
export function equal(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

// Stop exactly at the newline: a single network read may include a TLS ClientHello.
export function readLine(socket, timeout, next) {
  let pending = Buffer.alloc(0)
  const timer = setTimeout(() => socket.destroy(), timeout)
  const cancel = () => clearTimeout(timer)
  socket.once('close', cancel)
  function read(chunk) {
    const end = chunk.indexOf(10)
    pending = Buffer.concat([pending, end === -1 ? chunk : chunk.subarray(0, end)])
    if (pending.length > 256) return socket.destroy()
    if (end === -1) return
    socket.pause()
    cancel()
    socket.off('close', cancel)
    socket.off('data', read)
    if (end + 1 < chunk.length) socket.unshift(chunk.subarray(end + 1))
    if (!/^[ -~]+$/.test(pending.toString('latin1'))) return socket.destroy()
    next(pending.toString('ascii'))
  }
  socket.on('data', read)
  socket.resume()
}

// The only unencrypted first hop is the ADB test on loopback. Traffic after JOIN
// always uses a separate, mutually authenticated TLS connection inside this one.
export function connectRelay({ host, port }, ready) {
  const socket = host === loopback ? net.connect({ host, port }, ready)
    : tls.connect({ host, port, servername: host, minVersion: 'TLSv1.3' }, ready)
  socket.setNoDelay()
  socket.on('error', () => socket.destroy())
  return socket
}
