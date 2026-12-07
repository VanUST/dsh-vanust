// V3: ONE run over the three EX-4 criteria.
//   AC-1 the case's mutation strength (case_mutate/runMutation)   <- t-live-e4 sub-driver
//   AC-2 the convergence metrics in index.json and the panel      <- t-live-e4 sub-driver
//   AC-3 the role skill recipe: issued by role, registered in     <- scripts/skills.mjs
//        .dsh/skills-issued.json + state/views/skills.json, a skill outside the recipe refused
//        with skill_not_in_recipe
// The E4 driver's named limit (AC-3 skills absent) is closed here: the recipe has a product.
// Run: node docs/cases/drivers/t-live-ex4.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const results = []
let checks = 0
let pass = 0
let fail = 0

// AC-1/AC-2: the existing E4 checks in one sub-process.
const tmp = join(mkdtempSync(join(tmpdir(), 'ex4-')), 'e4.json')
try {
  execFileSync(process.execPath, [join('docs/cases/drivers', 't-live-e4.mjs')], { cwd: process.cwd(), env: { ...process.env, CASE_SUMMARY: tmp }, encoding: 'utf8', stdio: 'pipe' })
} catch { /* the sub-driver's own failure is read from its summary or counted below */ }
let e4 = null
try { e4 = JSON.parse(readFileSync(tmp, 'utf8')) } catch { e4 = null }
const e4Checks = Number(e4?.metrics?.checks ?? 0)
const e4Pass = Number(e4?.metrics?.pass ?? 0)
const e4Fail = Number(e4?.metrics?.fail ?? 0)
checks += e4Checks
pass += e4Pass
fail += e4Fail
if (e4 === null) { checks += 1; fail += 1 }
results.push({ name: 't-live-e4 (mutation + metrics)', passed: e4 !== null && e4Fail === 0, detail: e4 === null ? 'sub-driver produced no summary' : `${e4Checks} checks, ${e4Pass} pass, ${e4Fail} fail` })

// AC-3: the role skill recipe.
const home = mkdtempSync(join(tmpdir(), 'ex4-home-'))
const work = mkdtempSync(join(tmpdir(), 'ex4-work-'))
const runSkills = (...args) => {
  try {
    return { code: 0, out: execFileSync(process.execPath, [join(process.cwd(), 'scripts', 'skills.mjs'), ...args, '--cwd', work, '--home', home], { encoding: 'utf8', stdio: 'pipe' }) }
  } catch (error) {
    return { code: Number(error?.status ?? 1), out: String(error?.stdout ?? ''), err: String(error?.stderr ?? '') }
  }
}
const list = runSkills('--role', 'backend', '--list', '--json')
let recipe = null
try { recipe = JSON.parse(list.out) } catch { recipe = null }
const recipeSkills = Array.isArray(recipe) ? (recipe[0]?.recipe ?? []).map((item) => item.skill) : []
checks += 1
const recipeOk = list.code === 0 && recipeSkills.includes('ponytail') && recipeSkills.includes('research-first')
if (recipeOk) pass += 1; else fail += 1
results.push({ name: 'the role recipe lists its skills', passed: recipeOk, detail: JSON.stringify(recipeSkills).slice(0, 200) })

const issued = runSkills('--role', 'backend', '--issue', 'ponytail', '--json')
let grant = null
try { grant = JSON.parse(issued.out) } catch { grant = null }
const registry = existsSync(join(work, '.dsh', 'skills-issued.json')) ? JSON.parse(readFileSync(join(work, '.dsh', 'skills-issued.json'), 'utf8')) : { grants: [] }
const projection = existsSync(join(work, 'state', 'views', 'skills.json')) ? JSON.parse(readFileSync(join(work, 'state', 'views', 'skills.json'), 'utf8')) : { roles: {} }
checks += 1
const issueOk = issued.code === 0 && grant?.ok === true && grant?.skill === 'ponytail' && (registry.grants ?? []).some((entry) => entry.role === 'backend' && entry.skill === 'ponytail') && Array.isArray(projection.roles?.backend) && projection.roles.backend.some((entry) => entry.skill === 'ponytail')
if (issueOk) pass += 1; else fail += 1
results.push({ name: 'issuing a recipe skill records it and mirrors the projection', passed: issueOk, detail: JSON.stringify({ grant: grant?.ok, registry: (registry.grants ?? []).length, projection: projection.roles?.backend ?? null }).slice(0, 300) })

const outside = runSkills('--role', 'backend', '--issue', 'visual-explanations', '--json')
let refused = null
try { refused = JSON.parse(outside.err) } catch { refused = null }
const registryAfter = existsSync(join(work, '.dsh', 'skills-issued.json')) ? JSON.parse(readFileSync(join(work, '.dsh', 'skills-issued.json'), 'utf8')) : { grants: [] }
checks += 1
const refuseOk = outside.code === 1 && refused?.code === 'skill_not_in_recipe' && (registryAfter.grants ?? []).length === (registry.grants ?? []).length
if (refuseOk) pass += 1; else fail += 1
results.push({ name: 'a skill outside the recipe is refused skill_not_in_recipe', passed: refuseOk, detail: JSON.stringify({ code: outside.code, refused: refused?.code, grants: (registryAfter.grants ?? []).length }).slice(0, 200) })

const issuedList = runSkills('--list', '--issued', '--json')
let grantsView = null
try { grantsView = JSON.parse(issuedList.out) } catch { grantsView = null }
checks += 1
const issuedOk = issuedList.code === 0 && JSON.stringify(grantsView).includes('ponytail')
if (issuedOk) pass += 1; else fail += 1
results.push({ name: 'the issued grants are listed', passed: issuedOk, detail: JSON.stringify(grantsView).slice(0, 200) })

const testerList = runSkills('--role', 'tester', '--list', '--json')
let testerRecipe = null
try { testerRecipe = JSON.parse(testerList.out) } catch { testerRecipe = null }
const testerSkills = Array.isArray(testerRecipe) ? (testerRecipe[0]?.recipe ?? []).map((item) => item.skill) : []
checks += 1
const roleOk = testerList.code === 0 && testerSkills.includes('tests-that-could-fail') && !testerSkills.includes('ponytail')
if (roleOk) pass += 1; else fail += 1
results.push({ name: 'a different role gets a different recipe', passed: roleOk, detail: JSON.stringify(testerSkills).slice(0, 200) })

const summary = { metrics: { checks, pass, fail }, coveredCriterionIds: ['AC-1', 'AC-2', 'AC-3'], artifacts: [] }
console.log(JSON.stringify({ results, metrics: summary.metrics }, null, 2))
if (process.env.CASE_SUMMARY) writeFileSync(process.env.CASE_SUMMARY, JSON.stringify(summary))
process.exit(fail === 0 ? 0 : 1)
