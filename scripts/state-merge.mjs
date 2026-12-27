#!/usr/bin/env node
/**
 * PURPOSE
 *   Resolve a conflicted `state/` merge between two machines, from git, with an explicit report.
 *   The project ledger is one ledger: when `git pull` stops on `state/`, an agent runs this
 *   command and the machine's rows and the remote rows both survive — numbered apart where two
 *   rows claimed one number, merged where one row was known under two numbers, with the journal
 *   unioned and `seq` reassigned. For state/workspace only the journal is merged:
 *   both continuations remain open, and manual files are never staged here.
 * INPUTS
 *   --cwd <dir>      workspace (default: the current directory)
 *   --ours <ref>     ours side (default HEAD during a merge)
 *   --theirs <ref>   theirs side (default MERGE_HEAD during a merge)
 *   --base <ref>     base side (default: merge-base of the two)
 *   --check          compute and print the report; write nothing; exit 1 when state/ is conflicted
 *   --json           print one JSON object instead of the summary
 *   --report <path>  write the JSON report there (default .dsh/state-merge-report.json)
 *   --no-report      do not write the report file
 *   --no-stage       write the files but do not `git add` them
 *   --commit         finish the merge when no paths remain unmerged
 *   --message <text> the commit message used with --commit
 * OUTPUTS
 *   The report lists every collision it resolved: rows renumbered because two records shared a
 *   number, rows merged because one record had two numbers, rows edited on both sides with the
 *   side that was kept. Exit 0 when the state is coherent, 1 when something still needs the
 *   human (a conflict outside state/, or replay refusing the result), 2 on a hard error.
 * KEYWORDS
 *   state merge, git, ledger, conflicts, renumber, views
 *
 * WHAT IT DOES NOT DO
 *   It never resolves a conflict outside `state/` and never picks a side for a row's MEANING:
 *   two different edits to one row keep the later `updatedAt` and are reported, not merged.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { ENTITY_PATH_RE, JOURNAL_PATH, mergeStates } from '../plugins/host-kit/lib/merge.mjs'

const args = process.argv.slice(2)
const has = (name) => args.includes(name)
const arg = (name) => {
  const index = args.indexOf(name)
  return index >= 0 && index + 1 < args.length ? args[index + 1] : undefined
}
const cwd = resolve(arg('--cwd') ?? process.cwd())
const checkOnly = has('--check')
const json = has('--json')

const git = (argv, options = {}) => spawnSync('git', ['-C', cwd, ...argv], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, ...options })
const fail = (message, code = 2) => {
  console.error(`state-merge: ${message}`)
  process.exit(code)
}
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

/** The state files of one ref, as a Map path -> text; the blobs are read in one `cat-file` batch. */
function readRef(ref) {
  const listed = git(['ls-tree', '-r', '-z', '--full-tree', ref, '--', 'state'])
  if (listed.status !== 0) fail(`git ls-tree ${ref} failed: ${String(listed.stderr).trim()}`)
  const blobs = []
  for (const entry of String(listed.stdout).split('\0')) {
    if (entry === '') continue
    const tab = entry.indexOf('\t')
    const meta = entry.slice(0, tab).split(' ')
    const path = entry.slice(tab + 1)
    if (meta[1] !== 'blob') continue
    if (path !== JOURNAL_PATH && ENTITY_PATH_RE.exec(path) === null) continue
    blobs.push({ oid: meta[2], path })
  }
  const files = new Map()
  if (blobs.length === 0) return files
  const batch = spawnSync('git', ['-C', cwd, 'cat-file', '--batch'], { input: `${blobs.map((blob) => blob.oid).join('\n')}\n`, maxBuffer: 512 * 1024 * 1024 })
  if (batch.status !== 0) fail(`git cat-file --batch failed: ${String(batch.stderr).trim()}`)
  const buffer = batch.stdout
  let at = 0
  for (const blob of blobs) {
    const newline = buffer.indexOf(10, at)
    if (newline < 0) fail(`git cat-file --batch: truncated header for ${blob.path}`)
    const [, type, size] = buffer.slice(at, newline).toString('utf8').split(' ')
    if (type !== 'blob') fail(`git cat-file --batch: ${blob.path} is a ${type}, not a blob`)
    const start = newline + 1
    files.set(blob.path, buffer.slice(start, start + Number(size)).toString('utf8'))
    at = start + Number(size) + 1
  }
  return files
}

/** The lock the state core itself takes, so a live session cannot write mid-resolution. */
async function withStateLock(fn) {
  const root = join(cwd, 'state')
  mkdirSync(root, { recursive: true })
  const lock = join(root, '.lock')
  const started = Date.now()
  for (;;) {
    try {
      mkdirSync(lock)
      break
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      let stale = false
      try {
        stale = Date.now() - statSync(lock).mtimeMs > 10000
      } catch {
        continue
      }
      if (stale) {
        rmSync(lock, { recursive: true, force: true })
        continue
      }
      if (Date.now() - started > 10000) fail(`state lock busy: ${lock}; a session is writing state right now, retry`)
      sleep(20)
    }
  }
  try {
    return await fn()
  } finally {
    rmSync(lock, { recursive: true, force: true })
  }
}

/** Unmerged paths, optionally limited to state/. */
function unmerged(scope) {
  const result = git(['diff', '--name-only', '--diff-filter=U', ...(scope === undefined ? [] : ['--', scope])])
  if (result.status !== 0) return []
  return String(result.stdout).split('\n').filter((line) => line.trim() !== '')
}

const workspacePath = 'state/workspace/events.json'
async function currentWorkspace() {
  if (!existsSync(join(cwd, workspacePath))) return null
  const { restore } = await import('../plugins/workspace-plan/history.cjs')
  const { transact } = await import('../plugins/workspace-plan/storage.cjs')
  return transact(cwd, ({ plan, events }) => {
    const { heads } = restore(plan, events)
    const conflicts = []
    for (const [work, steps] of heads) if (steps.length > 1) conflicts.push({ work, heads: steps.map(step => step.id) })
    return { result: { total: events.length, conflicts } }
  })
}
function journalFailure(error) {
  fail('workspace journal: ' + (error.code ?? 'not merged') + '; inspect both versions', 1)
}
const explicitOurs = arg('--ours')
const explicitTheirs = arg('--theirs')
const inMerge = git(['rev-parse', '-q', '--verify', 'MERGE_HEAD']).status === 0
if (explicitOurs === undefined && explicitTheirs === undefined && !inMerge) {
  const workspace = await currentWorkspace().catch(journalFailure)
  if (json) console.log(JSON.stringify({ merge: false, workspace }))
  else {
    console.log('state-merge: no merge in progress; pass --ours <ref> --theirs <ref> to merge two refs')
    if (workspace) printWorkspace(workspace)
  }
  process.exit(0)
}
if ((explicitOurs === undefined) !== (explicitTheirs === undefined)) fail('--ours and --theirs are given together')
const oursRef = explicitOurs ?? 'HEAD'
const theirsRef = explicitTheirs ?? 'MERGE_HEAD'
let baseRef = arg('--base')
if (baseRef === undefined) {
  const base = git(['merge-base', oursRef, theirsRef])
  baseRef = base.status === 0 ? String(base.stdout).trim() : ''
}

// The authored plan/overview are never staged by the legacy resolver. Only a
// genuine Git conflict on this one append-only journal is ours to resolve.
async function workspaceMerge(checkOnly) {
  const stages = git(['ls-files', '-u', '-z', '--', workspacePath])
  if (stages.status !== 0) fail('cannot read workspace journal stages')
  if (!stages.stdout) return inMerge && !unmerged('state/workspace').length ? currentWorkspace() : null
  if (!inMerge || explicitOurs || explicitTheirs || arg('--base')) fail('resolve the actual workspace merge without ref overrides', 1)
  const { reconcile, JOURNAL_LIMIT } = await import('../plugins/workspace-plan/storage.cjs')
  const sources = [null, null, null]
  for (const row of stages.stdout.split('\0').filter(Boolean)) {
    const [mode, oid, stage] = row.split('\t')[0].split(' ')
    if (mode !== '100644' || !/^[1-3]$/.test(stage)) fail('unsupported workspace journal stage', 1)
    const file = git(['cat-file', 'blob', oid], { encoding: null, maxBuffer: JOURNAL_LIMIT + 1 })
    if (file.status !== 0 || file.stdout.length > JOURNAL_LIMIT) fail('cannot read bounded workspace journal', 1)
    try { sources[Number(stage) - 1] = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(file.stdout)) }
    catch { fail('invalid JSON or UTF-8 in workspace journal', 1) }
  }
  if (!sources[1] || !sources[2]) fail('workspace journal deleted on one side; resolve explicitly', 1)
  const automatic = git(['show', 'AUTO_MERGE:' + workspacePath], { maxBuffer: JOURNAL_LIMIT + 1 })
  const { mergeJournal } = await import('../plugins/workspace-plan/history.cjs')
  const answer = await reconcile(cwd, ({ plan, prior }) => {
    const { journal, conflicts } = mergeJournal(plan, ...sources)
    const text = JSON.stringify(journal, null, 2) + '\n'
    if (Buffer.byteLength(text) > JOURNAL_LIMIT) throw Object.assign(Error(), { code: 'too_large' })
    if (prior !== text && (automatic.status !== 0 || automatic.stdout !== prior)) {
      throw Object.assign(Error(), { code: 'keep_worktree_edits' })
    }
    const result = { text, conflicts, total: journal.events.length }
    return { result, ...(!checkOnly && prior !== text && { replacement: journal }) }
  }, !checkOnly)
  if (!checkOnly && !has('--no-stage')) {
    // Stage the exact validated bytes, not any later edit made by another session.
    const saved = git(['hash-object', '-w', '--stdin'], { input: answer.text })
    if (saved.status !== 0 || git(['ls-files', '-u', '-z', '--', workspacePath]).stdout !== stages.stdout ||
        git(['update-index', '--add', '--cacheinfo', '100644', saved.stdout.trim(), workspacePath]).status !== 0) {
      fail('workspace journal index changed; inspect it before staging', 1)
    }
  }
  return { total: answer.total, conflicts: answer.conflicts }
}

const sources = { base: baseRef === '' ? new Map() : readRef(baseRef), ours: readRef(oursRef), theirs: readRef(theirsRef) }
const legacy = Object.values(sources).some(files => files.size > 0)
// The legacy writer is unnecessary for a preview or a workspace-only merge.
// Resolve it before either journal changes; a missing writer must fail early.
const { createStateService } = legacy && !checkOnly ? await import('./ledger/project-state/lib/core.mjs') : {}
const merged = mergeStates(sources)
if (merged.ok === false) fail(`${merged.code}: ${merged.message}`)
const { report, entities, events } = merged
const workspace = await workspaceMerge(checkOnly).catch(journalFailure)
if (workspace) {
  report.workspace = workspace
  if (workspace.conflicts.length) report.clean = false
}

function printWorkspace(workspace) {
  console.log('  workspace: ' + workspace.total + ' events, divergent work: ' + workspace.conflicts.length)
  for (const item of workspace.conflicts) console.log('    ' + item.work + ': ' + item.heads.join(', ') + ' (all retained)')
}

function printReport() {
  console.log(`state-merge: ${oursRef} <- ${theirsRef}${baseRef === '' ? ' (no base)' : ` (base ${baseRef.slice(0, 7)})`}`)
  console.log(`  rows: ${entities.length}; events: ours ${report.events.ours}, theirs ${report.events.theirs}, duplicates dropped ${report.events.duplicates}, synthetic ${report.events.synthetic}, total ${report.events.total}`)
  if (report.renamed.length > 0) {
    console.log('  renumbered (two records claimed one number):')
    for (const entry of report.renamed) console.log(`    ${entry.from} -> ${entry.to}  ${entry.kind} "${entry.title}"  (the number stays with "${entry.keptBy}")`)
  }
  if (report.aliased.length > 0) {
    console.log('  merged by identity (one record under two numbers):')
    for (const entry of report.aliased) console.log(`    ${entry.from} -> ${entry.to}  ${entry.kind} "${entry.title}"  (${entry.identity})`)
  }
  if (report.editedBothSides.length > 0) {
    console.log('  edited on both sides (later updatedAt kept):')
    for (const entry of report.editedBothSides) console.log(`    ${entry.id}  ${entry.kind} "${entry.title}"  kept ${entry.kept} rev ${entry.keptRevision} at ${entry.keptAt}; dropped rev ${entry.droppedRevision} at ${entry.droppedAt}`)
  }
  if (report.keptDeleted.length > 0) {
    console.log('  deleted on one side, kept in the ledger:')
    for (const entry of report.keptDeleted) console.log(`    ${entry.id}  ${entry.kind} "${entry.title}"  (missing from ${entry.missingFrom})`)
  }
  console.log(`  link hashes recomputed: ${report.linksRehashed}`)
  if (workspace) printWorkspace(workspace)
  if (report.clean) console.log('  no collisions')
}

/** Write the merged state and regenerate the projections; called under the state lock. */
async function applyState() {
  const stateDir = join(cwd, 'state')
  mkdirSync(stateDir, { recursive: true })
  const wanted = new Set()
  for (const entity of entities) {
    const rel = `state/${entity.kind}/${entity.id}.md`
    wanted.add(rel)
    const target = join(cwd, rel)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, entity.text, 'utf8')
  }
  for (const dir of ['req', 'task', 'test', 'decision']) {
    let names = []
    try {
      names = readdirSync(join(stateDir, dir))
    } catch {
      names = []
    }
    for (const name of names) {
      if (!name.endsWith('.md')) continue
      const rel = `state/${dir}/${name}`
      if (!wanted.has(rel)) rmSync(join(cwd, rel), { force: true })
    }
  }
  const lines = events.map((event) => (event?.malformed === undefined ? JSON.stringify(event) : String(event.malformed)))
  writeFileSync(join(cwd, JOURNAL_PATH), lines.length === 0 ? '' : `${lines.join('\n')}\n`, 'utf8')
  // ONE REGENERATION, AND ONLY WHEN THE PROJECTIONS ARE STALE. The service starts its own
  // skip-if-fresh pass; calling regenerateViews again made a second merge rewrite views with a
  // new generatedAt even though the ledger had not moved, so "a second run changes no byte" was
  // a coin toss. Await the one pass and let the manifest decide.
  const service = createStateService({ cwd })
  await service.ready
  return service
}

if (checkOnly) {
  const conflicted = unmerged('state')
  if (json) { console.log(JSON.stringify({ report, unmerged: conflicted })); process.exit(conflicted.length ? 1 : 0) }
  printReport()
  console.log(conflicted.length === 0 ? 'state-merge: state/ is not conflicted' : `state-merge: ${conflicted.length} unmerged path(s) under state/ need this command`)
  process.exit(conflicted.length === 0 ? 0 : 1)
}

const service = legacy ? await withStateLock(() => applyState()) : null
const verify = service ? await service.verify() : { ok: true }
const replay = service ? await service.replay() : { ok: true }
const findings = Array.isArray(verify?.findings) ? verify.findings : []
const codes = {}
for (const finding of findings) codes[finding.code] = (codes[finding.code] ?? 0) + 1

if (legacy && !has('--no-stage')) {
  const staged = git(['add', '-A', '--', 'state', ':(exclude)state/workspace'])
  if (staged.status !== 0) fail(`git add state/ failed: ${String(staged.stderr).trim()}`)
}
if (!has('--no-report')) {
  const reportPath = resolve(cwd, arg('--report') ?? join('.dsh', 'state-merge-report.json'))
  mkdirSync(dirname(reportPath), { recursive: true })
  writeFileSync(reportPath, `${JSON.stringify({ ...report, verify: { ok: verify?.ok ?? null, findings: codes }, replay: { ok: replay?.ok ?? null, mismatches: replay?.mismatches?.length ?? null } }, null, 2)}\n`, 'utf8')
}
const result = { ok: replay?.ok === true, report, verify: { ok: verify?.ok ?? null, findings: codes }, replay: { ok: replay?.ok ?? null, mismatches: replay?.mismatches ?? [] }, committed: false, unmerged: [] }
if (!json) {
  printReport()
  console.log(`  verify: ${verify?.ok === true ? 'ok' : `${findings.length} finding(s) ${JSON.stringify(codes)}`}; replay: ${replay?.ok === true ? 'ok' : 'FAILED'}`)
}
if (replay?.ok !== true) {
  result.unmerged = unmerged()
  if (json) console.log(JSON.stringify(result))
  fail(`replay does not match the merged files: ${JSON.stringify(replay?.mismatches?.slice(0, 3) ?? [])}`, 1)
}

let left = unmerged()
if (has('--commit')) {
  if (left.length > 0) {
    if (json) console.log(JSON.stringify({ ...result, unmerged: left }))
    else console.error(`state-merge: state/ is resolved, but ${left.length} path(s) still conflict: ${left.slice(0, 5).join(', ')}; resolve them, then git commit`)
    process.exit(1)
  }
  const message = arg('--message') ?? `Resolve the project state: ${report.renamed.length} renumbered, ${report.aliased.length} merged by identity, ${report.editedBothSides.length} edited on both sides`
  const commit = git(['commit', '-m', message])
  if (commit.status !== 0) fail(`git commit failed: ${String(commit.stderr).trim() || String(commit.stdout).trim()}`)
  result.committed = true
  left = unmerged()
}
result.unmerged = left
if (json) console.log(JSON.stringify(result))
else if (left.length) console.log(`state-merge: ${left.length} path(s) still conflict; inspect the worktree and index`)
else if (has('--no-stage')) console.log('state-merge: files written, not staged')
else console.log('state-merge: resolved and staged; finish the merge with git commit')
process.exit(left.length === 0 ? 0 : 1)
