/*
PURPOSE   R-H61 independent acceptance: loading the web profile on a temporary DSH_HOME shows
          the architect preset carrying a terminal (tool-bash/tool-pwsh) with a persona that
          permits commands; every one of the 14 presets gets the programmatic tool executor
          (PTC) by default, including standard/orchestrator with no executor row of their own;
          no preset scope has two active executors; loading the profile does not restart the
          live :3080 server.
INPUTS    profile/cordis.patch.yml of the tree under test, copied with the installed profile
          metadata into a temporary DSH_HOME; the installed harness profile loader
          (@deepseek-ai/dsh/lib/profile-boot.js); live :3080 process id only for the unchanged
          start-time check. No production state or profile is modified.
OUTPUTS   exit 0 with ok true and coveredCriterionIds AC-1..AC-3; exit 1 naming the failed rule.
KEYWORDS  H23, R-H61, profile, presets, PTC, architect, terminal, tool-bash, tool-pwsh, AC-1..AC-3
*/
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..')
const presetIds = ['standard', 'ptc', 'minimal', 'cordis', 'orchestrator', 'architect', 'ux', 'presenter', 'backend', 'devops', 'research', 'gatherer', 'tester', 'docs']
const liveStart = () => {
  try {
    const ss = execFileSync('ss', ['-ltnp'], { encoding: 'utf8' })
    const line = ss.split('\n').find((row) => row.includes(':3080') && row.includes('pid='))
    const pid = /pid=(\d+)/.exec(line ?? '')?.[1]
    if (!pid) return null
    return { pid, start: execFileSync('ps', ['-o', 'lstart=', '-p', pid], { encoding: 'utf8' }).trim() }
  } catch { return null }
}
let failed = null
let step = 'start'
const home = mkdtempSync(join(tmpdir(), 'h23-r61-'))
const before = liveStart()
try {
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

  const presets = {}
  const execState = {}
  const executorOf = (entry) => entry?.id === 'tool-executor-native' || entry?.id === 'tool-executor-ptc'
  const apply = (entry) => {
    if (!entry || typeof entry !== 'object') return
    if (executorOf(entry)) execState[entry.id] = entry.disabled !== true
    if (typeof entry.id === 'string' && entry.id.startsWith('preset-') && entry.config && Array.isArray(entry.config.plugins)) presets[entry.id.slice(7)] = { plugins: entry.config.plugins }
  }
  for (const layer of profile.layers ?? []) for (const op of layer.patches ?? []) { apply(op); for (const entry of op.insert ?? []) apply(entry) }
  for (const op of profile.patches ?? []) { apply(op); for (const entry of op.insert ?? []) apply(entry) }

  step = 'ac1-architect-has-terminal-and-persona-permits-commands'
  assert.ok(presets.architect, 'the loaded web profile contains the architect preset')
  const arch = presets.architect.plugins
  assert.ok(arch.some((plugin) => plugin?.id === 'tool-bash' || plugin?.id === 'tool-pwsh'), 'the architect preset has a terminal tool (tool-bash or tool-pwsh)')
  const persona = arch.find((plugin) => plugin?.id === 'persona')?.config?.prefix ?? ''
  assert.ok(persona.length > 0, 'the architect preset has its persona instruction')
  assert.equal(/cannot[^.]{0,120}(run|execute)\s+commands|do not (run|execute) commands|не\s+выполняй\w*\s+команд|no\s+(shell|terminal|bash)/i.test(persona), false, 'the architect persona does not forbid commands')

  step = 'ac2-all-presets-have-one-ptc-executor'
  assert.deepEqual(Object.keys(presets).sort(), [...presetIds].sort(), 'the loaded profile defines all 14 presets')
  assert.equal(execState['tool-executor-native'], false, 'the host native executor is disabled')
  assert.equal(execState['tool-executor-ptc'], true, 'the host PTC executor is enabled')
  for (const id of presetIds) {
    const active = presets[id].plugins.filter((plugin) => executorOf(plugin) && plugin.disabled !== true).map((plugin) => plugin.id)
    assert.ok(active.length <= 1, `preset ${id} does not get two active executors: ${active.join(', ')}`)
    if (active.length === 1) assert.equal(active[0], 'tool-executor-ptc', `preset ${id} uses the PTC executor, not ${active[0]}`)
    else assert.equal(execState['tool-executor-ptc'], true, `preset ${id} inherits the host PTC executor`)
  }

  step = 'ac3-live-server-not-restarted'
  const after = liveStart()
  if (before !== null) assert.deepEqual(after, before, 'loading the profile in a temporary home did not restart the live :3080 server')
  console.log(JSON.stringify({ ok: true, check: 'h23-r61', presets: presetIds.length, architectTerminal: true, livePid: before?.pid ?? null }))
  if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify({ metrics: { ok: 1, presets: presetIds.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'] }))
} catch (error) {
  failed = error
  console.error(JSON.stringify({ ok: false, check: 'h23-r61', failedAt: step, message: error instanceof Error ? error.message.slice(0, 800) : String(error) }))
} finally { rmSync(home, { recursive: true, force: true }) }
if (failed !== null) process.exit(1)
