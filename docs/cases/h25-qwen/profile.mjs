import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
export async function loadEffectiveProfile() {
  const home = mkdtempSync(join(tmpdir(), 'h25-qwen-'))
  const template = join(process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh', 'profiles', 'web')
  const profileDir = join(home, 'profiles', 'web')
  mkdirSync(profileDir, { recursive: true })
  copyFileSync(join(root, 'profile', 'cordis.patch.yml'), join(profileDir, 'cordis.patch.yml'))
  copyFileSync(join(template, 'package.json'), join(profileDir, 'package.json'))
  writeFileSync(join(profileDir, 'cordis.yml'), '[]\n')
  symlinkSync(join(template, 'node_modules'), join(profileDir, 'node_modules'), 'dir')
  process.env.DSH_HOME = home
  const install = join(dirname(process.execPath), '..', 'lib', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'profile-boot.js')
  const { prepareProfile } = await import(pathToFileURL(install).href)
  const profile = prepareProfile('web', true)
  const found = { qwen: null, allowed: [], compactions: [] }
  const walk = (value) => {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) { for (const item of value) walk(item); return }
    if (Array.isArray(value.models) && value.models.some((model) => model.id === 'qwen4-max')) found.qwen = value
    if (value.id === 'subagent-model-selection-settings' && value.config) found.allowed = value.config.allowedModels ?? []
    if (value.name === '@deepseek-ai/dsh-compaction-basic' && value.config) found.compactions.push(value.config)
    for (const item of Object.values(value)) walk(item)
  }
  for (const layer of profile.layers ?? []) walk(layer.patches ?? [])
  walk(profile.patches ?? [])
  rmSync(home, { recursive: true, force: true })
  return found
}
