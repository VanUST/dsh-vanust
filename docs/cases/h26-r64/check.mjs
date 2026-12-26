/*
PURPOSE   R-H64: the effective profile routes the architect to openai-codex/gpt-6.3-astra at
          xhigh, with fallback qwen-plus/qwen4-max at high, in the working profile and the
          installed profile (after its sync).
INPUTS    profile/cordis.patch.yml and the installed web profile patch, loaded through the real
          profile-boot prepareProfile() into a temporary DSH_HOME; no production state.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-3; exit 1 naming the route gap.
*/
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const install = join(dirname(process.execPath), '..', 'lib', 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'profile-boot.js')
const template = join(process.env.DSH_HOME ?? '/home/iustimov/.npm/dsh', 'profiles', 'web')
async function effective(patchFile) {
  const home = mkdtempSync(join(tmpdir(), 'h26-r64-'))
  try {
    const pdir = join(home, 'profiles', 'web')
    mkdirSync(pdir, { recursive: true })
    copyFileSync(patchFile, join(pdir, 'cordis.patch.yml'))
    copyFileSync(join(template, 'package.json'), join(pdir, 'package.json'))
    writeFileSync(join(pdir, 'cordis.yml'), '[]\n')
    symlinkSync(join(template, 'node_modules'), join(pdir, 'node_modules'), 'dir')
    process.env.DSH_HOME = home
    const { prepareProfile } = await import(pathToFileURL(install).href)
    const profile = prepareProfile('web', true)
    let found = null
    const walk = (value) => {
      if (!value || typeof value !== 'object') return
      if (Array.isArray(value)) { for (const item of value) walk(item); return }
      if (value.roles && typeof value.roles === 'object' && value.roles.architect) found = value.roles.architect
      for (const item of Object.values(value)) walk(item)
    }
    for (const layer of profile.layers ?? []) walk(layer.patches ?? [])
    walk(profile.patches ?? [])
    return found
  } finally { rmSync(home, { recursive: true, force: true }) }
}
let failed = null; let step = 'start'
try {
  const working = await effective(join(root, 'profile', 'cordis.patch.yml'))
  step = 'working-primary-route'
  assert.ok(working, 'the effective working profile declares the architect role route')
  assert.equal(working.provider, 'openai-codex', 'architect primary provider')
  assert.equal(working.model, 'gpt-6.3-astra', 'architect primary model')
  assert.equal(working.reasoningEffort, 'xhigh', 'architect primary effort')
  step = 'working-fallback-route'
  assert.equal(working.fallback?.provider, 'qwen-plus', 'architect fallback provider')
  assert.equal(working.fallback?.model, 'qwen4-max', 'architect fallback model')
  assert.equal(working.fallback?.reasoningEffort, 'high', 'architect fallback effort')
  step = 'installed-profile-route'
  const installedPatch = join(template, 'cordis.patch.yml')
  const installed = await effective(installedPatch)
  assert.ok(installed, 'the installed profile declares the architect route')
  assert.deepEqual({ provider: installed.provider, model: installed.model, reasoningEffort: installed.reasoningEffort, fallback: installed.fallback }, { provider: 'openai-codex', model: 'gpt-6.3-astra', reasoningEffort: 'xhigh', fallback: { provider: 'qwen-plus', model: 'qwen4-max', reasoningEffort: 'high' } }, 'the installed profile carries the same architect route')
  console.log(JSON.stringify({ ok: true, check: 'h26-r64', primary: 'openai-codex/gpt-6.3-astra xhigh', fallback: 'qwen-plus/qwen4-max high' }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1 }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (e) { failed = e; console.error(JSON.stringify({ ok: false, check: 'h26-r64', failedAt: step, message: e instanceof Error ? e.message.slice(0, 800) : String(e) })) }
if (failed !== null) process.exit(1)
