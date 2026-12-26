import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { ensureHome, home, load } from './state.mjs'
import { serve } from './service.mjs'
import { currentHarness, harness } from './harness.mjs'
import { init, invitation, cancel, confirm, revoke } from './pairing.mjs'
import { selfAddress } from './tailnet.mjs'

async function pair(pc) {
  const { default: qr } = await import('qrcode')
  const { ticket, payload } = invitation(pc)
  // qrcode's small terminal renderer ignores margin and truncates the quiet zone.
  // Use two rows per character with four white modules on every edge.
  const { modules } = qr.create(payload)
  const dot = (y, x) => y >= 0 && x >= 0 && x < modules.size && y < modules.size && modules.get(y, x) ? 1 : 0
  let image = ''
  for (let y = -4; y < modules.size + 4; y += 2) {
    image += '\x1b[47m\x1b[30m'
    for (let x = -4; x < modules.size + 4; x++) image += ' ▄▀█'[dot(y,x) * 2 + dot(y + 1,x)]
    image += '\x1b[0m\n'
  }
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    console.log('Сканируйте код в приложении. Срок действия — 90 секунд.')
    console.log(process.argv.includes('--text') ? payload : image)
    const reply = await rl.question('Введите код с телефона, чтобы дать полный доступ к харнессу: ', { signal: AbortSignal.timeout(90000) })
    confirm(ticket, reply)
    console.log('Телефон подключён')
  } finally {
    rl.close()
    cancel(ticket)
  }
}

async function connect(checkOnly) {
  const configured = existsSync(join(home,'pc.json'))
  let pc = configured ? load('pc') : { v: 2, dshPort: 3080 }
  if (pc.v !== 2) throw Error('Для этой команды требуется режим Tailscale, не сервер пересылки.')
  const host = await selfAddress()
  if (configured && host !== pc.host) throw Error('Адрес Tailscale изменился. Верните исходное подключение.')
  const dsh = await currentHarness(pc.dshPort)
  console.log('Локальный вход в харнесс подтверждён. Tailscale подключён.')
  if (checkOnly) return
  if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error('Откройте connect в терминале на самом ПК.')
  if (!configured) {
    await init('tailscale')
    pc = load('pc')
  }
  let stop, timer, reported = false
  function onChat() {
    if (!reported) console.log('Телефон установил соединение с чатом харнесса.')
    reported = true
  }
  try {
    await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error('Не удалось открыть порт телефона. Проверьте, не запущена ли служба.')), 12000)
      stop = serve(pc, { dsh, onChat, onListening: resolve })
    })
    clearTimeout(timer)
    if (!load('device').fingerprint) {
      const prompt = createInterface({ input: process.stdin, output: process.stdout })
      try {
        console.log('На телефоне включите Tailscale и откройте DeepSeek Harness → Добавить ПК → Сканировать QR-код.')
        await prompt.question('Когда камера готова, нажмите Enter, чтобы показать QR-код: ')
      } finally { prompt.close() }
      await pair(pc)
    }
    console.log('Откройте этот ПК в приложении. Оставьте окно открытым. Для остановки нажмите Ctrl+C.')
  } catch (e) {
    stop?.()
    throw e
  } finally { clearTimeout(timer) }
}

async function main() {
  const [cmd,...args] = process.argv.slice(2)
  if (!['init','serve','pair','revoke','status','connect'].includes(cmd)) throw Error('node mobile/pc.mjs connect [--check] | init tailscale|HOST [PHONE_PORT] [DSH_PORT] [--manage] | serve | pair [--text] | revoke | status')
  if (cmd === 'connect' && args.includes('--check')) return connect(true)
  ensureHome()
  if (cmd === 'connect') return connect(false)
  if (cmd === 'init') {
    const [host, port, local] = args.filter(v => v !== '--manage')
    return init(host, port, local, args.includes('--manage'))
  }
  const pc = load('pc')
  if (![1, 2].includes(pc.v)) throw Error('Сначала настройте ПК: init')
  if (pc.v === 2 && cmd === 'pair' && await selfAddress() !== pc.host) throw Error('Верните исходное подключение Tailscale')
  if (cmd === 'serve') {
    serve(pc)
    console.log('Служба запущена:',pc.name)
  } else if (cmd === 'pair') await pair(pc)
  else if (cmd === 'revoke') {
    revoke()
    console.log('Доступ отозван')
  } else {
    const running = await harness({ ...pc, manage: false }).status() === 'running'
    console.log(pc.name, load('device').fingerprint ? 'Телефон привязан' : 'Нет привязки',
      running ? 'Харнесс доступен' : 'Проверьте плагин и порт харнесса')
  }
}
main().catch(e => { console.error(e.name === 'AbortError' ? 'Код устарел' : e.message); process.exitCode = 1 })
