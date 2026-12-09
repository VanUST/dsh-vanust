// Independent E1 (role tools derived from the role's work) driver.
// Drives the product the way the composition check does: ROLE_WORK is the one source, deriveRoleTools
// maps a role's work to tools and lists keyed tools as omitted, checkPresetTools names a preset whose
// allow list lost a required tool (role_tool_missing, class C of make verify), and validateRoleTools
// names every declared tool whose key/service is missing (tool_key_required). The named limits: the
// audit enforces the required set and keys but does not remove extra preset lines; the live roster
// was not observed.
// Run: node docs/cases/drivers/t-live-e1.mjs
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

let rt = null
try {
  rt = await import('../../../plugins/orchestrator/role-tools.mjs')
} catch {
  rt = null
}
const results = []
function check(name, ok, detail) {
  results.push({ name, passed: !!ok, detail: String(detail ?? '') })
}
const run = (args) => {
  try {
    return { code: 0, out: execFileSync('node', args, { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }) }
  } catch (error) {
    return { code: typeof error.status === 'number' ? error.status : 1, out: String(error.stdout ?? '') + String(error.stderr ?? '') }
  }
}

// AC-1: the tool set follows the role's work, and a preset that lost a required tool is named.
const backend = rt?.deriveRoleTools?.('backend', {}) ?? {}
check('a role tool set is derived from its work', JSON.stringify(backend.tools) === JSON.stringify(['bash', 'edit', 'glob', 'grep', 'outline', 'read', 'task_close', 'write']) && backend.role === 'backend' && !backend.mounted.includes('web_search'), JSON.stringify(backend.tools))
const full = rt?.checkPresetTools?.({ backend: { allow: (backend.tools ?? []).map((name) => ({ name })) } }) ?? null
check('a preset with the required tools passes', Array.isArray(full) && full.length === 0, JSON.stringify(full))
const lost = rt?.checkPresetTools?.({ backend: { allow: [{ name: 'read' }] } }) ?? null
check('a preset that lost a required tool is named role_tool_missing', Array.isArray(lost) && lost.some((entry) => entry.role === 'backend' && entry.code === 'role_tool_missing'), JSON.stringify(lost))
const audit = run(['scripts/audit-preset-composition.mjs', '--surface-lint'])
check('the surface lint passes on the current composition', audit.code === 0 && /ok — \d+ presets/.test(audit.out), JSON.stringify({ code: audit.code, out: audit.out.slice(0, 200) }))
const auditSource = readFileSync(join(process.cwd(), 'scripts/audit-preset-composition.mjs'), 'utf8')
check('the lint is wired to the required-tool check', /checkPresetTools|role_tool_missing/.test(auditSource) && /--surface-lint/.test(auditSource), '')

// AC-2: a keyed tool without its service/key is omitted, not mounted.
const orchestrator = rt?.deriveRoleTools?.('orchestrator', {}) ?? {}
check('task_create without the taskboard is omitted with its key', Array.isArray(orchestrator.omitted) && orchestrator.omitted.some((entry) => entry.tool === 'task_create' && entry.key === 'taskboard') && !orchestrator.mounted.includes('task_create'), JSON.stringify(orchestrator.omitted))
const tester = rt?.deriveRoleTools?.('tester', {}) ?? {}
check('case_run without test-cases is omitted with its key', Array.isArray(tester.omitted) && tester.omitted.some((entry) => entry.tool === 'case_run' && entry.key === 'test-cases') && !tester.mounted.includes('case_run'), JSON.stringify(tester.omitted))
const research = rt?.deriveRoleTools?.('research', {}) ?? {}
check('web_search without DSH_WEB_KEY is omitted and not mounted', Array.isArray(research.omitted) && research.omitted.some((entry) => entry.tool === 'web_search' && entry.key === 'DSH_WEB_KEY') && !research.mounted.includes('web_search'), JSON.stringify(research.omitted))

// AC-3: a role with a declared keyed tool and no key gets an observable refusal.
const findings = rt?.validateRoleTools?.(['research', 'orchestrator', 'backend'], {}) ?? null
check('the roster validation names every keyed tool without its key', Array.isArray(findings) && findings.some((entry) => entry.role === 'research' && entry.tool === 'web_search' && entry.code === 'tool_key_required') && findings.some((entry) => entry.role === 'orchestrator' && entry.tool === 'task_create' && entry.code === 'tool_key_required') && !findings.some((entry) => entry.role === 'backend'), JSON.stringify(findings))
const withKeys = rt?.validateRoleTools?.(['research', 'orchestrator'], { DSH_WEB_KEY: 'k', taskboard: 'yes' }) ?? null
check('the same roles with their keys pass the validation', Array.isArray(withKeys) && withKeys.length === 0, JSON.stringify(withKeys))
check('the surface lint runs the key validator', /validateRoleTools|tool_key_required/.test(auditSource), '')

const failed = results.filter((entry) => !entry.passed).map((entry) => entry.name)
const summary = { metrics: { checks: results.length, pass: results.length - failed.length, fail: failed.length }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, failed }, null, 2))
if (process.env.CASE_SUMMARY) {
  const { writeFileSync } = await import('node:fs')
  writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
}
process.exit(failed.length === 0 ? 0 : 1)
