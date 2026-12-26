import { ensureHome, load, save, random } from './state.mjs'
import { invitation, confirm, cancel, revoke, init } from './pairing.mjs'
import { serve } from './service.mjs'
import { selfAddress } from './tailnet.mjs'

const path = '/api/phone-control'

// Only the desktop owner can administer access. The phone gateway must neither
// forward this endpoint nor supply the control header. No operation accepts a URL.
function localOwner(req, server, connection) {
  const origin = server.getOrigin()
  return req.method === 'POST' && req.url === path && req.socket.remoteAddress === '127.0.0.1' &&
    origin === 'http://127.0.0.1:' + server.port && req.headers.host === new URL(origin).host &&
    req.headers.origin === origin && req.headers['x-dsh-phone'] === 'desktop' &&
    req.headers['content-type'] === 'application/json' && connection.admit(req).peer?.principal?.kind === 'owner'
}

export function apply(ctx) {
  ctx.inject(['webServer', 'connection'], scope => {
    const server = scope.get('webServer'), connection = scope.get('connection')
    let disposed = false, registration, stop, session, busy = false, online = false, problem = ''
    let connected = 0
    const register = pc => {
      if (disposed || pc.dshPort !== server.port || server.getOrigin() !== 'http://127.0.0.1:' + pc.dshPort) return false
      registration = connection.authenticatedUrl(server.getOrigin() + '/')
      save('running', { pid: process.pid, url: registration })
      return true
    }
    function listen(pc) {
      if (disposed || stop || pc.v !== 2 || !register(pc)) return
      // Embedded access never owns or starts its host. The optional supervisor
      // can run separately and continues to own recovery after a host crash.
      stop = serve({ ...pc, manage: false }, {
        onNetwork: (ready, message) => { online = ready; problem = ready ? '' : message },
        onChat: socket => {
          connected++
          socket.once('close', () => { connected-- })
        },
      })
    }
    function clear() {
      if (!session) return
      cancel(session.ticket)
      clearTimeout(session.timer)
      session = undefined
    }
    function status() {
      const pc = load('pc'), invite = load('invitation')
      if (session && (Date.now() >= session.until || (invite.ticket ?? invite.claimed) !== session.ticket)) clear()
      return { name: pc.name, paired: !!load('device').fingerprint, online, problem,
        chat: connected > 0, claimed: !!session && invite.claimed === session.ticket,
        id: session?.id, remaining: session ? Math.max(0, Math.ceil((session.until - Date.now()) / 1000)) : 0 }
    }
    async function execute({ action, id, code }) {
      if (action === 'status') return status()
      if (action === 'revoke') {
        clear()
        revoke()
        stop?.(); stop = undefined; online = false; problem = ''
        return status()
      }
      if (action === 'cancel') {
        if (id && id === session?.id) clear()
        return status()
      }
      if (action === 'confirm') {
        if (!id || id !== session?.id || typeof code !== 'string' || !/^[a-fA-F0-9]{8}$/.test(code)) throw Error('Введите 8 символов с телефона.')
        if (!status().claimed) throw Error('Дождитесь подключения телефона или обновите QR-код.')
        try { confirm(session.ticket, code) } finally { clear() }
        return status()
      }
      if (action !== 'invite' || load('device').fingerprint) throw Error('Обновите состояние подключения.')
      if (!load('pc').v) await init('tailscale', '9443', String(server.port))
      const pc = load('pc')
      if (pc.v !== 2 || pc.dshPort !== server.port || pc.host !== await selfAddress())
        throw Error('Сверьте порт и адрес Tailscale на этом ПК.')
      if (disposed) throw Error('Плагин остановлен.')
      listen(pc)
      const { default: qr } = await import('qrcode')
      if (disposed) throw Error('Плагин остановлен.')
      clear()
      const { payload, ticket, until } = invitation(pc)
      session = { ticket, until, id: random(), timer: setTimeout(clear, 90000) }
      const image = await qr.toDataURL(payload, { width: 336, margin: 4, errorCorrectionLevel: 'M' })
      return { ...status(), image }
    }
    async function handler(req, res) {
      const reply = (code, body) => res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store',
        'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }).end(JSON.stringify(body))
      try {
        if (disposed || !localOwner(req, server, connection)) return reply(403, {})
        let text = ''
        for await (const chunk of req) {
          if (text.length + chunk.length > 512) return reply(413, {})
          text += chunk
        }
        const body = JSON.parse(text)
        if (busy) return reply(409, { error: 'Дождитесь завершения операции.' })
        busy = true
        try { reply(200, await execute(body)) }
        catch (e) {
          // Child process errors can contain private paths, URLs and environment details.
          const userMessage = /^[А-ЯЁ][а-яёА-ЯЁ0-9 .,:—-]*(?:Tailscale|QR-код)?[а-яёА-ЯЁ .,!?—-]*$/u.test(e.message)
          reply(400, { error: userMessage ? e.message : 'Не удалось подготовить подключение. Проверьте Tailscale и OpenSSL на ПК.' })
        } finally { busy = false }
      } catch { reply(400, {}) }
    }
    scope.effect(() => server.register({ kind: 'exact', path, handler }))
    scope.effect(() => () => {
      disposed = true
      stop?.()
      clear()
      if (registration && load('running').url === registration) save('running', {})
    })
    Promise.resolve(scope.get('loader')?.await()).then(() => {
      if (disposed) return
      ensureHome()
      const pc = load('pc')
      if (pc.v && register(pc) && load('device').fingerprint) listen(pc)
    }).catch(() => scope.logger.warn('Phone access inactive: check the local Tailscale configuration'))
  })
}
