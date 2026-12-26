/* Completion context: fresh registry staleness from the core calculation and the plan/registry fingerprints. */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REGISTRY_PATH, parseRegistry, projectRow } from './docs-registry.mjs'
import { parse } from './format.mjs'

const sha = (text) => createHash('sha256').update(text).digest('hex')

/** The approved plan items of the ledger: only their bytes enter the completion fingerprint. */
function approvedPlanItemFiles(cwd) {
  let names
  try {
    names = readdirSync(join(cwd, 'state', 'plan')).filter((name) => name.endsWith('.md')).sort()
  } catch {
    return []
  }
  const files = []
  for (const name of names) {
    const rel = `state/plan/${name}`
    try {
      const parsed = parse(readFileSync(join(cwd, rel), 'utf8'))
      if (parsed.ok !== false && parsed.frontmatter?.kind === 'plan' && parsed.frontmatter?.status === 'approved') files.push(rel)
    } catch {
      // An unreadable plan file is not an approved item.
    }
  }
  return files
}

export function completionContext(cwd, now = new Date()) {
  const registryPath = join(cwd, REGISTRY_PATH)
  const exists = existsSync(registryPath)
  const text = exists ? readFileSync(registryPath, 'utf8') : ''
  const parsed = exists ? parseRegistry(text) : { rows: [], problems: ['docs/INDEX.md is missing'] }
  const rows = parsed.rows.map((row) => projectRow(cwd, row, now))
  const stale = rows.filter((row) => row.stale !== null).map((row) => ({ path: row.path, reason: row.stale.code, detail: row.stale.detail }))
  const problems = [...parsed.problems, ...(exists ? [] : ['docs/INDEX.md is missing'])]
  const planFiles = ['PLAN.md', 'UX-PLAN.md'].filter((file) => existsSync(join(cwd, file)))
  const itemFiles = approvedPlanItemFiles(cwd)
  const planText = [...planFiles, ...itemFiles].map((file) => file + '\n' + readFileSync(join(cwd, file), 'utf8')).join('\n--\n')
  return {
    registry: { path: REGISTRY_PATH, fingerprint: sha(text), stale, problems, current: problems.length === 0 && stale.length === 0 },
    plan: { fingerprint: sha(planText), files: [...planFiles, ...itemFiles] },
  }
}
