// Private mode: no relay process, public listener, port forwarding or Serve rules.
import { execFile } from 'node:child_process'
import { isIPv4 } from 'node:net'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'

export function tailAddress(address) {
  return isIPv4(address) && /^100\.(?:6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\./.test(address)
}

export async function selfAddress() {
  const command = process.env.TAILSCALE_BIN || (process.platform === 'win32'
    ? join(process.env.ProgramFiles, 'Tailscale', 'tailscale.exe') : 'tailscale')
  let status
  try {
    const result = await promisify(execFile)(command, ['status', '--json'], { windowsHide: true, timeout: 5000, maxBuffer: 8 * 1024 * 1024 })
    status = JSON.parse(result.stdout)
  } catch { throw Error('Нет связи со службой Tailscale') }
  if (status.BackendState !== 'Running') throw Error('Войдите в Tailscale на ПК и включите соединение')
  const ip = status.Self?.TailscaleIPs?.find(tailAddress)
  if (!ip || !Object.values(networkInterfaces()).flat().some(item => item.address === ip && !item.internal))
    throw Error('Ждём сетевой адрес Tailscale на ПК')
  return ip
}

// Only bind the exact address reported by Tailscale at enrollment. Never fall back
// to all interfaces, or follow a switch to an unrelated account or machine.
export function listenPrivate(server, { host, port }, onNetwork) {
  if (!tailAddress(host)) throw Error('Не указан частный адрес Tailscale')
  let stopped = false, timer, last = ''
  const connections = new Set()
  server.maxConnections = 48
  server.prependListener('connection', s => {
    if (!tailAddress(s.remoteAddress) || s.localAddress !== host) return s.destroy()
    connections.add(s)
    s.once('close', () => connections.delete(s))
  })
  function disconnect() {
    if (server.listening) server.close()
    for (const s of connections) s.destroy()
  }
  function report(message) {
    onNetwork?.(server.listening, message)
    if (!onNetwork && last !== message) console.log(message)
    last = message
  }
  server.on('error', error => {
    report(error.code === 'EADDRINUSE' ? 'Порт занят. Ждём освобождения порта.' : 'Сеть недоступна. Повторяем подключение.')
    disconnect()
  })
  server.on('listening', () => {
    if (stopped) disconnect()
    else report('Телефон: ожидаем подключения через Tailscale')
  })
  async function check() {
    try {
      const current = await selfAddress()
      if (stopped) return
      if (current !== host) throw Error('Адрес ПК изменился. Проверьте учётную запись Tailscale.')
      if (!server.listening) server.listen({ host, port, exclusive: true })
    } catch (e) {
      disconnect()
      report(e.message)
    }
    if (!stopped) timer = setTimeout(check, server.listening ? 20000 : 4000)
  }
  void check()
  return () => { stopped = true; clearTimeout(timer); disconnect() }
}
