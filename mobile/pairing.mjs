import { hostname, devNull } from 'node:os'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { home, load, random, save } from './state.mjs'
import { serverPin } from './service.mjs'
import { equal, loopback } from './wire.mjs'
import { selfAddress } from './tailnet.mjs'

export async function init(host, port = '9443', dshPort = '3080', manage = false) {
  const privateMode = host === 'tailscale'
  if (privateMode) host = await selfAddress()
  const name = process.env.PHONE_NAME || hostname()
  if (!host || !/^[a-zA-Z0-9][a-zA-Z0-9.-]{0,251}$/.test(host) || name.length > 60 || /[\p{Cc}\p{Cf}]/u.test(name))
    throw Error('Укажите адрес сервера и короткое имя ПК')
  if (![port, dshPort].every(v => /^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 65535)) throw Error('Неверный порт')
  if (privateMode && (Number(port) === Number(dshPort) || Number(port) < 1024)) throw Error('Выберите отдельный порт для телефона от 1024 до 65535')
  const secret = privateMode || host === loopback ? '' : process.env.PHONE_REGISTER_SECRET
  if (!privateMode && host !== loopback && !/^[a-f0-9]{64}$/.test(secret ?? '')) throw Error('Нужен PHONE_REGISTER_SECRET, 64 шестнадцатеричные цифры')
  if (['pc.json','key.pem','cert.pem'].some(n => existsSync(join(home,n)))) throw Error('Этот ПК уже настроен. Ключи не заменены.')
  const old = process.umask(0o077)
  try {
    execFileSync('openssl', ['req','-config',devNull,'-x509','-newkey','ec','-pkeyopt','ec_paramgen_curve:prime256v1','-nodes',
      '-subj','/CN=dsh.invalid','-days','825','-keyout',join(home,'key.pem'),'-out',join(home,'cert.pem')], {stdio:'ignore'})
  } finally { process.umask(old) }
  save('pc', { v: privateMode ? 2 : 1, name, host, port: Number(port), dshPort: Number(dshPort), id: random(), secret,
    manage })
  console.log('ПК настроен:',name)
}

export function invitation(pc) {
  if (load('device').fingerprint) throw Error('Телефон уже подключён. Для замены сначала отзовите доступ.')
  const { v, name, host, port, id } = pc
  const ticket = random()
  const until = Date.now() + 90000
  const payload = JSON.stringify({ v, name, host, port, id, pin: serverPin(), ticket })
  save('invitation', { ticket, until })
  return { payload, ticket, until }
}

export function cancel(ticket) {
  const current = load('invitation')
  if (ticket && (current.ticket === ticket || current.claimed === ticket)) save('invitation', {})
}

export function confirm(ticket, reply) {
  const candidate = load('invitation')
  if (!ticket || candidate.claimed !== ticket || !candidate.fingerprint) throw Error('Сначала отсканируйте действующий QR-код.')
  // One attempt per claim. Never expose the expected code to the browser.
  try {
    if (!(Date.now() < candidate.until) || load('device').fingerprint ||
        !equal(reply.trim().toLowerCase(), candidate.fingerprint.slice(0,8))) throw Error('Код не подошёл. Получите новый QR-код.')
    save('device', { fingerprint: candidate.fingerprint })
  } finally { cancel(ticket) }
}

export function revoke() {
  save('invitation', {})
  save('device', {})
}
