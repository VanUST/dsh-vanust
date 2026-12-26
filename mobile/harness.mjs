import http from 'node:http'
import net from 'node:net'
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { load } from './state.mjs'
import { loopback } from './wire.mjs'

// The PC is the browser as far as DSH is concerned. Exchange the launch URL locally,
// never forward a DSH credential to a phone or accept an upstream from it.
function login(port, currentUrl) {
  return new Promise(resolve => {
    let url = currentUrl
    if (!url) {
      const record = load('running')
      if (!record.url || !Number.isSafeInteger(record.pid) || record.pid <= 0) return resolve(null)
      try { process.kill(record.pid, 0) } catch { return resolve(null) }
      url = record.url
    }
    let u
    try { u = new URL(url) } catch { return resolve(null) }
    if (u.origin !== 'http://' + loopback + ':' + port || u.pathname !== '/' || u.username || u.password ||
        u.hash || !u.searchParams.get('token') || u.searchParams.size !== 1) return resolve(null)
    const req = http.get({ host: loopback, port, path: '/' + u.search, agent: false }, res => {
      res.resume()
      const cookie = res.headers['set-cookie']?.[0]?.split(';')[0]
      resolve(res.statusCode === 303 && cookie?.startsWith('dsh-auth-') ? cookie : null)
    })
    req.setTimeout(3000, () => req.destroy())
    req.on('error', () => resolve(null))
  })
}

// Explicit, temporary connection to a kit instance started without phone.patch.yml.
// Read the launcher entry once, in memory. Do not follow a new process or reboot,
// accept a caller-supplied URL, launch DSH, or print a credential on failures.
export async function currentHarness(port) {
  let entry
  try {
    const dir = process.env.DSH_HOME || join(homedir(), '.dsh')
    entry = readFileSync(join(dir, 'web-url.txt'), 'utf8').trim()
  } catch { /* An absent or stale entry is not permission to search browser history. */ }
  if (!entry || !await login(port, entry)) throw Error('Нет действующего локального входа. Проверьте порт и способ запуска харнесса.')
  return {
    login: () => login(port, entry),
    status: async () => await login(port, entry) ? 'running' : 'unmanaged',
    start: async () => false,
  }
}

// Do not kill or take over a process identified only by its port.
function available(port) {
  return new Promise(resolve => {
    const probe = net.createServer(s => s.destroy())
    probe.once('error', () => resolve(false))
    probe.listen(port, loopback, () => probe.close(() => resolve(true)))
  })
}

export function harness({ dshPort: port, manage }) {
  let starting = false, attempts = [], readySince = 0
  const win = process.platform === 'win32'
  const wrapper = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'bin', win ? 'dsh.ps1' : 'dsh')
  const canLaunch = () => manage === true && existsSync(wrapper)
  async function status() {
    if (await login(port)) return 'running'
    return canLaunch() && !starting && await available(port) ? 'stopped' : 'unmanaged'
  }
  async function start() {
    if (!canLaunch() || starting) return false
    starting = true
    let launched = false
    try {
      if (!await available(port)) return false
      attempts = attempts.filter(time => Date.now() - time < 5 * 60000)
      if (attempts.length >= 3) return false
      attempts.push(Date.now())
      // A bundle installed through Plugins already inserts the phone entry.
      const profile = join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'profiles', 'web', 'package.json')
      const installed = existsSync(profile) && JSON.parse(readFileSync(profile, 'utf8')).dsh?.profile?.bundles?.includes('@cc/dsh-phone')
      const patch = installed ? [] : ['--patch', join(import.meta.dirname, 'phone.patch.yml')]
      const args = ['web', ...patch, '--port', String(port)]
      const exe = win ? join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe') : wrapper
      if (win) args.unshift('-NoProfile', '-NonInteractive', '-File', wrapper)
      const child = spawn(exe, args, { stdio: 'ignore', windowsHide: true, env: { ...process.env, DSH_KIT_BOOT: '0' } })
      child.on('error', () => console.error('Could not launch the configured DSH wrapper'))
      child.unref()
      launched = true
      setTimeout(() => { starting = false }, 45000).unref()
      return true
    } finally { if (!launched) starting = false }
  }
  async function watch() {
    try {
      const state = await status()
      if (state === 'running') {
        readySince ||= Date.now()
        if (Date.now() - readySince >= 60000) attempts = []
      } else {
        readySince = 0
        if (state === 'stopped') await start() // start() expires attempts before enforcing the limit.
      }
    } catch { console.error('Cannot verify DSH state') }
    setTimeout(watch, 15000).unref()
  }
  if (canLaunch()) void watch()
  return { status, start, login: () => login(port) }
}
