import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

export const home = resolve(process.env.DSH_PHONE_HOME || join(homedir(), '.dsh-phone'))
export const random = () => randomBytes(32).toString('hex')
export function ensureHome() {
  mkdirSync(home, { recursive: true, mode: 0o700 })
  const st = lstatSync(home)
  if (!st.isDirectory() || (process.platform !== 'win32' && (st.uid !== process.getuid() || (st.mode & 0o077))))
    throw Error('Use a private directory owned by the account running DSH')
}
export function load(name) {
  const file = join(home, name + '.json')
  if (!existsSync(file)) return {}
  return JSON.parse(readFileSync(file, 'utf8'))
}
export function save(name, value) {
  const file = join(home, name + '.json')
  const temp = file + '.' + random() + '.tmp'
  writeFileSync(temp, JSON.stringify(value) + '\n', { mode: 0o600, flag: 'wx', flush: true })
  renameSync(temp, file)
}
