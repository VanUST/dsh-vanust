/**
 * PURPOSE
 *   Enforce what the kit's documents CLAIM about the deployment, because a document that
 *   instructs is true when written and unchecked afterwards: the harness pin, the scripts
 *   the procedure tells an agent to run, and the plugin set the profile mounts.
 *
 *   The pin claims exist because `kit-update.mjs` converges a machine on the pin it reads
 *   from `install.ps1`, so that ONE declaration is the source of truth here: `install.sh`
 *   derives it, and every document that writes a version is compared with it. The plugin claims
 *   exist because a table that describes a smaller deployment than the one installed is drift an
 *   agent cannot detect: it has nothing to compare against.
 *
 *   The rule-ownership claim is the same discipline applied to prose that must not be copied: the
 *   development rules have exactly one owner (the orchestrator policy), so a copy of one of them
 *   in the guide fails here instead of drifting from it.
 *
 * INPUTS
 *   None. Reads the canonical profile patch, the plugin inventory, the procedure and user
 *   documents, and the installer, updater and start scripts, all relative to this script's
 *   own location.
 *
 * OUTPUTS
 *   One line per claim, then `documentation ok` and exit 0 when every claim holds; the
 *   failing claims on stderr and exit 1 otherwise. A caller that greps for the marker
 *   cannot mistake a partial run for a pass.
 *
 *   WHAT THE PIN CLAIMS CANNOT DECIDE: they compare the versions the repository WRITES.
 *   Nothing here can see the version a machine actually has installed, so "no machine runs
 *   an unpinned dsh" is enforced only as far as the kit's own instructions and scripts go:
 *   `kit-update.mjs --check` reports the installed harness against this pin on a real
 *   machine, and that is a convergence report rather than this gate.
 *
 * KEYWORDS
 *   harness pin, version pin, installers, source of truth, plugin inventory, documentation
 *   agreement, procedure
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A missing file is a FAILURE, not a skip: every claim here is about a file that must
 *     exist, and "I could not look" is not "it is fine".
 *   - A pin site that writes no version at all fails for the sites that must name one, and
 *     is reported as "prints no harness install command" for the one that need not; a
 *     placeholder in angle brackets is judged as a procedure, never as a pin.
 *   - A `@deepseek-ai/dsh-<subpackage>` range is not a harness pin and is not compared: the
 *     reader requires the package name immediately before the `@`.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EPHEMERAL_NAME, REGISTRY_PATH, docsProjection, parseRegistry, projectRow } from '../plugins/project-state/lib/docs-registry.mjs'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const claim = (name, ok, detail) => {
  process.stdout.write(`  [${ok ? 'PASS' : 'FAIL'}] ${name}${detail === undefined ? '' : ` — ${detail}`}\n`)
  if (!ok) failures.push(`${name}: ${detail ?? 'no detail'}`)
}

/** Reads a kit file, or reports it as missing. */
function read(relative) {
  const path = join(KIT, relative)
  if (!existsSync(path)) return { missing: true, path }
  return { text: readFileSync(path, 'utf8'), path }
}

/*
 * THE THREE-DOCUMENT RULE (documentation-owners, AC-1..AC-3).
 *
 * A document is a document while somebody maintains it. docs/ keeps exactly three: GUIDE,
 * ARCHITECTURE, TERMINOLOGY; docs/cases/ and docs/analysis/ hold data, not prose. Any other
 * markdown file is a fourth owner of the same knowledge and refuses here.
 *
 * A document also must not carry STATE: a version (`N.N.N`), a task number (`TASK-…`,
 * `task-…`) or a counter (`N из M`). Those live in the journal and the analysis records and
 * are true for a day; a document repeats them as if it were the owner.
 *
 * Every document states a REVIEW DATE (`Дата проверки: YYYY-MM-DD`). It must not be older than
 * the files the document references, and not older than DOCUMENT_MAX_AGE_DAYS: a reader trusts a
 * document about the code it describes, not about the code of a year ago.
 *
 * THE RULES RUN ON A FIXTURE ROOT TOO (`--documents-only --root <dir>`), so the test in
 * check-documentation.test.mjs never depends on the live docs/ while they are being rewritten.
 */
export const DOCUMENT_ALLOWLIST = Object.freeze(['docs/GUIDE.md', 'docs/ARCHITECTURE.md', 'docs/TERMINOLOGY.md'])
/** Files that existed before the registry; audit only until B21 moves their facts to the journal. */
const DOCUMENT_LEGACY_AUDIT = Object.freeze(['HANDOFF.md'])
/** Data directories under docs/ that are not documentation. */
export const DOCUMENT_EXEMPT_DIRS = Object.freeze(['docs/cases/', 'docs/analysis/'])
/** The review date a document states. */
export const DOCUMENT_DATE = /^\s*Дата проверки:\s*(\d{4}-\d{2}-\d{2})\s*$/m
/** How old a review may be before the document is stale on its own. */
export const DOCUMENT_MAX_AGE_DAYS = 180
/** State a document must not carry: its owner is the journal (versions, task numbers, counters). */
const DOCUMENT_STATE = [
  // A dotted quad is an address, not a version: without the lookarounds `127.0.0.1`
  // matched as `127.0.0`, so the tailnet URL in GUIDE.md failed the state ban.
  { code: 'state_version', pattern: /(?<![\d.])\b\d+\.\d+\.\d+\b(?!\.\d)/, what: 'версия' },
  { code: 'state_task_id', pattern: /\bTASK-\d+\b|\btask-[a-z0-9]{6,}-[a-z0-9]+\b/, what: 'номер задачи' },
  { code: 'state_counter', pattern: /\b\d+\s+из\s+\d+\b/, what: 'счётчик' },
]
/** The files a document references, so its date can be compared with them. */
const documentRefs = (text) => [...new Set([...text.matchAll(/\b[\w.\/-]+\.(?:mjs|js|json|md|ps1|sh)\b/g)].map((match) => match[0]))]
const dayNumber = (date) => Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000)
/** A referenced file's date: its last commit when git can answer, else its mtime. */
function documentRefDate(root, relative) {
  try {
    const committed = execFileSync('git', ['-C', root, 'log', '-1', '--format=%cs', '--', relative], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
    if (committed !== '') return committed
  } catch {
    // not a git checkout, or git is unavailable: the file's mtime is the best date there is
  }
  try {
    return statSync(join(root, relative)).mtime.toISOString().slice(0, 10)
  } catch {
    return null
  }
}

/**
 * Judge the documents under `root` with the three rules above.
 * @param {string} root - a workspace root (the kit, or a fixture in a test).
 * @param {Date} now - the reference day; a fixture passes a fixed one.
 * @returns {{code: string, path: string, detail: string}[]} findings; empty means the rules hold.
 */
export function checkDocuments(root, now = new Date()) {
  const findings = []
  const markdown = []
  const walk = (dir, prefix) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const rel = `${prefix}/${entry.name}`
      if (entry.isDirectory()) {
        if (DOCUMENT_EXEMPT_DIRS.some((exempt) => `${rel}/`.startsWith(exempt))) continue
        walk(join(dir, entry.name), rel)
        continue
      }
      if (entry.name.endsWith('.md')) markdown.push(rel)
    }
  }
  walk(join(root, 'docs'), 'docs')
  const allowed = new Set([...DOCUMENT_ALLOWLIST, REGISTRY_PATH])
  for (const rel of markdown.sort()) {
    if (allowed.has(rel)) continue
    findings.push({ code: 'undeclared_document', path: rel, detail: `документ вне списка docs/GUIDE.md, docs/ARCHITECTURE.md, docs/TERMINOLOGY.md: ${rel}` })
  }
  for (const rel of DOCUMENT_ALLOWLIST) {
    const path = join(root, rel)
    if (!existsSync(path)) {
      findings.push({ code: 'document_missing', path: rel, detail: `нет документа ${rel}` })
      continue
    }
    const text = readFileSync(path, 'utf8')
    // THE HARNESS PIN IS NOT STATE. The existing claim requires docs/GUIDE.md to name the
    // `@deepseek-ai/dsh@<version>` pin its own check compares; the state ban targets a version
    // used as prose ("работает на 0.2.2"), not the pin that has an owner and a check of its own.
    // Any other `N.N.N` in a document is refused.
    const withoutPin = text.replace(/@deepseek-ai\/dsh@([^\s"'`),;\\]+)/g, '@deepseek-ai/dsh@<pin>')
    for (const rule of DOCUMENT_STATE) {
      const match = (rule.code === 'state_version' ? withoutPin : text).match(rule.pattern)
      if (match !== null) findings.push({ code: rule.code, path: rel, detail: `${rule.what} в документе ("${match[0]}"); состоянием владеет журнал, не документ` })
    }
    const dateMatch = text.match(DOCUMENT_DATE)
    if (dateMatch === null) {
      findings.push({ code: 'document_date_missing', path: rel, detail: `нет строки "Дата проверки: YYYY-MM-DD" в ${rel}` })
      continue
    }
    const date = dateMatch[1]
    const age = dayNumber(now) - dayNumber(new Date(`${date}T00:00:00Z`))
    if (!Number.isFinite(age) || age > DOCUMENT_MAX_AGE_DAYS) {
      findings.push({ code: 'document_stale', path: rel, detail: `дата проверки ${date} старше ${DOCUMENT_MAX_AGE_DAYS} дней` })
    }
    for (const ref of documentRefs(text)) {
      // A projection under state/views is generated from the sources; it is not a source the
      // document depends on. Comparing the document's review date with state/views/coverage.json
      // made ARCHITECTURE stale every time the projection was regenerated.
      if (ref.startsWith('state/views/')) continue
      const refDate = documentRefDate(root, ref)
      if (refDate === null || refDate <= date) continue
      findings.push({ code: 'document_stale', path: rel, detail: `дата проверки ${date} старше файла ${ref} (${refDate}): документ проверен до изменения, на которое ссылается` })
    }
  }
  return findings
}


/** The redirect an ephemeral name gets: where the fact belongs instead of a new document. */
function ephemeralFinding(rel) {
  return { code: 'document_ephemeral', path: rel, detail: 'ephemeral name: write the fact to docs/cases/ (journal, case, run) or state/views/ (projection); a live document must be registered in docs/INDEX.md' }
}

/** Whether the file was already in HEAD, so an old unregistered document is an audit warning. */
function inHead(root, rel) {
  try {
    const out = execFileSync('git', ['-C', root, 'ls-tree', '-r', '--name-only', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    return out.split(String.fromCharCode(10)).includes(rel)
  } catch {
    return false
  }
}

/**
 * The write gate and the registry rules. audit turns an unregistered document that already
 * exists into an audit line (B21 cleans the tree); a new untracked file still fails. propose
 * judges one path without writing it.
 */
export function checkRegistry(root, { audit = false, propose = '' } = {}) {
  const findings = []
  const registryText = existsSync(join(root, REGISTRY_PATH)) ? readFileSync(join(root, REGISTRY_PATH), 'utf8') : ''
  const parsed = parseRegistry(registryText)
  for (const problem of parsed.problems) findings.push({ code: 'document_registry_invalid', path: REGISTRY_PATH, detail: problem })
  const rows = new Map(parsed.rows.map((row) => [row.path, row]))
  if (propose !== '') {
    const rel = propose.startsWith('./') ? propose.slice(2) : propose
    if (EPHEMERAL_NAME.test(rel.split('/').pop())) return [ephemeralFinding(rel)]
    if (!rows.has(rel)) return [{ code: 'document_unregistered', path: rel, detail: 'document is not registered in docs/INDEX.md; register it with type, owner and review date, or write the fact to docs/cases/ or state/views/' }]
    return []
  }
  const markdown = []
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.md')) markdown.push(entry.name)
  }
  const walk = (dir, prefix) => {
    let entries
    try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return }
    for (const entry of entries) {
      const rel = prefix + '/' + entry.name
      if (entry.isDirectory()) {
        if (DOCUMENT_EXEMPT_DIRS.some((exempt) => (rel + '/').startsWith(exempt))) continue
        walk(join(dir, entry.name), rel)
        continue
      }
      if (entry.name.endsWith('.md')) markdown.push(rel)
    }
  }
  walk(join(root, 'docs'), 'docs')
  for (const rel of markdown.sort()) {
    if (rel === REGISTRY_PATH) continue
    if (EPHEMERAL_NAME.test(rel.split('/').pop())) { findings.push(ephemeralFinding(rel)); continue }
    if (rows.has(rel)) continue
    if (audit && (inHead(root, rel) || DOCUMENT_LEGACY_AUDIT.includes(rel))) findings.push({ code: 'document_unregistered_audit', path: rel, audit: true, detail: 'old unregistered document; audit until B21, new writes are refused' })
    else findings.push({ code: 'document_unregistered', path: rel, detail: 'document is not registered in docs/INDEX.md; register it with type, owner and review date, or write the fact to docs/cases/ or state/views/' })
  }
  for (const row of rows.values()) {
    if (EPHEMERAL_NAME.test(row.path.split('/').pop())) { findings.push(ephemeralFinding(row.path)); continue }
    const projected = projectRow(root, row)
    if (projected.stale === null) continue
    if (projected.stale.code === 'registry_invalid') findings.push({ code: 'document_registry_invalid', path: row.path, detail: projected.stale.detail })
    else findings.push({ code: 'document_stale', path: row.path, detail: projected.stale.code + ': ' + projected.stale.detail })
  }
  return findings
}


// FIXTURE MODE: judge only the document rules, on the tree the caller names. The live run below
// judges the kit itself; a test passes `--documents-only --root <temp>` so it never depends on
// docs/ while it is being rewritten.
const argv = process.argv.slice(2)
const flagValue = (name) => {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : ''
}
/** The one exit either fixture mode and the live run share: the marker, or the failures. */
function finish() {
  if (failures.length === 0) {
    process.stdout.write('documentation ok\n')
    process.exit(0)
  }
  for (const failure of failures) process.stderr.write(failure + '\n')
  process.exit(1)
}
if (argv.includes('--registry-only')) {
  const root = flagValue('--root') === '' ? KIT : resolve(flagValue('--root'))
  const propose = flagValue('--propose')
  for (const finding of checkRegistry(root, { propose })) claim(`${finding.code} ${finding.path}`, false, finding.detail)
  finish()
}
if (argv.includes('--documents-only')) {
  const root = flagValue('--root') === '' ? KIT : resolve(flagValue('--root'))
  for (const finding of checkDocuments(root)) claim(`${finding.code} ${finding.path}`, false, finding.detail)
  finish()
}
// PIN FIXTURE MODE: judge only the pin claims — the declaration, the installer that derives it,
// the updater that reads it, and the documents that state it — so a test can make a COPY
// disagree with its source and watch the gate refuse, without editing the kit's own pin or its
// documents.
if (argv.includes('--pin-only')) {
  const root = flagValue('--root') === '' ? KIT : resolve(flagValue('--root'))
  for (const row of pinClaims(root)) claim(row.name, row.ok, row.detail)
  finish()
}

/**
 * Every concrete harness version a document writes next to the `@deepseek-ai/dsh` package.
 *
 * The package name is required immediately before the `@`, so the ubiquitous
 * `@deepseek-ai/dsh-*` subpackage ranges (a plugin's `devDependencies`, the `dsh-tools`
 * peer) cannot be mistaken for a harness pin — they version on their own line and a false
 * positive there would send a reader to "fix" a correct dependency.
 *
 * @param text - the document's contents.
 * @returns the version strings in the order they appear, with duplicates kept so a caller
 *   can report how many sites it judged. An empty match yields an empty iterable; a
 *   placeholder such as `<candidate>` is returned as written, because whether it counts as
 *   a concrete pin is the caller's decision, not this reader's.
 */
function* problemPins(text) {
  // `\\` is excluded so a JavaScript string literal's own escape (`@…@0.1.5-rc.1\n`) yields
  // the version rather than the escape that follows it.
  for (const match of text.matchAll(/@deepseek-ai\/dsh@([^\s"'`),;\\]+)/g)) yield match[1]
}

/*
 * THE HARNESS PIN HAS ONE OWNER (REQ-…): the `$DSH_VERSION` line of `install.ps1`. Everything
 * else READS it — `install.sh` derives the value with sed, `kit-update.mjs` reads the same
 * declaration to converge a machine — and every document that writes a version is compared with
 * it. Before this, both installers carried a copy: a bump was five edits, and a machine already
 * on the newer harness was planned back to the pin because one copy still said the old version.
 *
 * A FIXTURE ROOT judges the same claims (`--pin-only --root <dir>`), so a test can make a
 * document disagree with the source without editing the kit's own pin or its documents.
 *
 * @param {string} root - a kit checkout, or a fixture that imitates one.
 * @returns {{name: string, ok: boolean, detail: string}[]} one row per claim, in a fixed order.
 */
export function pinClaims(root) {
  const at = (relative) => {
    const path = join(root, relative)
    return existsSync(path) ? readFileSync(path, 'utf8') : null
  }
  const rows = []
  const expect = (name, ok, detail) => {
    rows.push({ name, ok, detail })
    return ok
  }
  const source = at('install.ps1')
  const declared = source === null ? null : (/^\$DSH_VERSION\s*=\s*'([0-9][^']*)'\s*$/m.exec(source)?.[1] ?? null)
  const sourcePin = expect(
    'install.ps1 declares the harness pin, and it is the one place the version is written',
    declared !== null,
    declared ?? (source === null ? 'install.ps1 is missing' : 'no "$DSH_VERSION = \'<version>\'" line in install.ps1'),
  )
    ? declared
    : null
  const reader = at('install.sh')
  const copies = reader === null ? false : /^\s*DSH_VERSION\s*=\s*"?[0-9]/m.test(reader)
  const reads = reader === null ? false : /^\s*DSH_VERSION=.*install\.ps1/m.test(reader)
  expect(
    'install.sh derives the pin from install.ps1 instead of copying it',
    reader !== null && reads && !copies,
    reader === null
      ? 'install.sh is missing'
      : copies
        ? 'install.sh carries its own version literal again: the copy can disagree with install.ps1'
        : reads
          ? 'derived from the install.ps1 declaration'
          : 'install.sh does not read install.ps1 for $DSH_VERSION',
  )
  const updater = at('scripts/kit-update.mjs')
  const updaterReads = updater !== null && updater.includes("'install.ps1'") && updater.includes('DSH_VERSION\\s*[=:]')
  expect(
    'kit-update.mjs reads the pin from install.ps1',
    updaterReads,
    updater === null
      ? 'scripts/kit-update.mjs is missing'
      : updaterReads
        ? 'reads the installer declaration'
        : 'kit-update.mjs no longer reads the install.ps1 declaration: a pin bump would stop converging the machine',
  )
  const procedure = at('rules/DEPLOYMENT.md')
  if (procedure === null) {
    expect('the deployment procedure exists', false, 'rules/DEPLOYMENT.md is missing')
  } else {
    expect('the deployment procedure exists', true, 'rules/DEPLOYMENT.md')
    // The PROSE statement, matched on its own wording: a version mentioned in passing above the
    // statement must not stand in for it.
    const stated = /Pinned harness version:\s*\*\*`([^`]+)`\*\*/.exec(procedure)?.[1] ?? null
    expect(
      'the procedure states the pin install.ps1 declares',
      sourcePin !== null && stated === sourcePin,
      stated === sourcePin ? stated : `procedure states ${stated ?? 'no "Pinned harness version" line'}, install.ps1 declares ${sourcePin ?? 'nothing usable'}`,
    )
    // And every concrete pin the procedure WRITES must be that same one: a command example
    // elsewhere in the file is what an agent actually runs.
    const procedurePins = [...problemPins(procedure)].filter((value) => !value.includes('<'))
    const stray = procedurePins.filter((value) => value !== sourcePin)
    expect(
      'every harness version the procedure writes is the install.ps1 pin',
      stray.length === 0 && (sourcePin === null ? procedurePins.length === 0 : procedurePins.length > 0),
      stray.length === 0 ? `${procedurePins.length} concrete pin(s), all ${sourcePin ?? 'absent'}` : `writes ${stray.join(', ')} but install.ps1 declares ${sourcePin ?? 'nothing usable'}`,
    )
  }
  // The README a human reads and the working guide that walks a session through the tree: both
  // tell a reader which version is in force, so both must agree with the one declaration. They
  // are required to NAME the pin: a version-less install instruction is exactly the unpinned
  // machine the pin forbids.
  //
  // BOTH WORDINGS COUNT. A document states the pin as `@deepseek-ai/dsh@x` in a command and as
  // "harness pin `x`" in prose; checking only the command form left the prose copy free to keep
  // the old version through a bump (measured on README.md: two sites, one matched).
  const writtenPins = (text) => [
    ...problemPins(text),
    ...[...text.matchAll(/harness pin\s*`([0-9][^`]*)`/gi)].map((match) => match[1]),
  ].filter((value) => !value.includes('<'))
  for (const relative of ['README.md', 'docs/GUIDE.md']) {
    const text = at(relative)
    if (text === null) {
      expect(`${relative} states the harness pin install.ps1 declares`, false, 'missing')
      continue
    }
    const found = writtenPins(text)
    if (found.length === 0) {
      expect(`${relative} states the harness pin install.ps1 declares`, false, 'it writes no concrete harness version, so a reader is sent to install an unpinned dsh')
      continue
    }
    const stray = found.filter((value) => value !== sourcePin)
    expect(
      `${relative} states the harness pin install.ps1 declares`,
      stray.length === 0 && sourcePin !== null,
      stray.length === 0 ? `${[...new Set(found)].join(', ')}` : `writes ${[...new Set(stray)].join(', ')} but install.ps1 declares ${sourcePin ?? 'nothing usable'}`,
    )
  }
  return rows
}

// 1. The pin: one owner, its readers, and every document that writes a version.
for (const row of pinClaims(KIT)) claim(row.name, row.ok, row.detail)

// 2. The procedure: the scripts it names and the plugins it describes. The claims about the
//    pin it STATES are in pinClaims(), because the fixture mode must judge them on a tree that
//    holds only the five files a pin claim reads.
const procedure = read('rules/DEPLOYMENT.md')
if (procedure.missing !== true) {
  // The name class admits upper case: the scripts this kit ships are upper-case-free, but
  // the claim is about every script the procedure NAMES, and a mixed-case name was invisible
  // to a `[a-z0-9-]` class — `scripts/Check-Missing.mjs` passed this claim without existing.
  const named = [...procedure.text.matchAll(/scripts\/([A-Za-z0-9-]+\.mjs)/g)].map((match) => match[1])
  const missing = [...new Set(named)].filter((name) => !existsSync(join(KIT, 'scripts', name)))
  claim(
    'every script the procedure names exists',
    named.length > 0 && missing.length === 0,
    missing.length === 0 ? `${new Set(named).size} script(s) named, all present` : `missing: ${missing.join(', ')}`,
  )

  // Every plugin the profile MOUNTS must be named in the procedure. A role preset's
  // `plugins` list is a COMPOSITION, not a mount: those rows sit inside the declaration
  // (deeper indentation) and name the harness's own tool packages, which the procedure
  // documents once through the harness, not once per role. Counting them would demand
  // twenty lines of package names that say nothing about this kit. The preset itself is
  // documented as a unit by the claim below, so a new role cannot slip in unmentioned.
  const patchText = read('profile/cordis.patch.yml')
  const nameRows = patchText.missing === true ? [] : [...patchText.text.matchAll(/^( *)(?:- )?name:\s*'(@[^']+)'/gm)]
  const mounted = [...new Set(nameRows.filter((match) => match[1].length <= 8).map((match) => match[2]))]
  const unnamed = mounted.filter((name) => !procedure.text.includes(name))
  claim(
    'every mounted plugin is named in the procedure',
    mounted.length > 0 && unnamed.length === 0,
    unnamed.length === 0 ? `${mounted.length} mounted plugin(s), all documented` : `undocumented: ${unnamed.join(', ')}`,
  )
  // The role roster is the other half of the profile: a preset that exists and is not in
  // the procedure is a tool set nobody can choose knowingly.
  const presetIds = [...new Set(
    (patchText.missing === true ? [] : [...patchText.text.matchAll(/^ *- id: (preset-[a-z0-9-]+)$/gm)]).map((match) => match[1]),
  )]
  const presetUnnamed = presetIds.filter((id) => !procedure.text.includes(id))
  claim(
    'every role preset is named in the procedure',
    presetIds.length > 0 && presetUnnamed.length === 0,
    presetUnnamed.length === 0 ? `${presetIds.length} preset(s), all documented` : `undocumented: ${presetUnnamed.join(', ')}`,
  )
}

// 3. The README and the guide are read here for their clone URL; the claims that they STATE the
//    pin are in pinClaims(), against the one declaration.
const readme = read('README.md')

// 4. No shipped SCRIPT may install the harness without a version. Bounded to the files that
//    RUN rather than instruct: a document is allowed to show `@<candidate>` as the upgrade
//    procedure, and a `--help` line may show a placeholder, but a script that executes
//    `npm i -g @deepseek-ai/dsh` — with no version, or with a package name it never pinned —
//    installs whatever npm resolves and defeats the pin for that machine.
{
  const runnable = ['install.sh', 'install.ps1', 'scripts/kit-update.mjs', 'start.sh', 'start.ps1']
  const unpinned = []
  for (const relative of runnable) {
    const file = read(relative)
    if (file.missing === true) continue
    for (const line of file.text.split('\n')) {
      if (/^\s*(?:#|\/\/)/.test(line)) continue
      const command = /(?:\bnpm\s+(?:install|i)\b|\bpnpm\s+(?:add|install)\b)[^\n]*@deepseek-ai\/dsh(?![\w.-])/.test(line)
      const pinned = /@deepseek-ai\/dsh@\$\{?[A-Za-z_]/.test(line) || /@deepseek-ai\/dsh@[0-9]/.test(line)
      if (command && !pinned) unpinned.push(`${relative}: ${line.trim().slice(0, 90)}`)
    }
  }
  claim(
    'no shipped script installs the harness without a version',
    unpinned.length === 0,
    unpinned.length === 0 ? `${runnable.length} script(s) scanned, every install command carries a pin` : unpinned.join(' | '),
  )
}

if (procedure.missing !== true) {
  const procedureUrl = /https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.git/.exec(procedure.text)?.[0] ?? null
  const readmeUrl = readme.missing === true ? null : (/https:\/\/github\.com\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.git/.exec(readme.text)?.[0] ?? null)
  claim(
    'the clone URL agrees with README.md',
    procedureUrl !== null && procedureUrl === readmeUrl,
    procedureUrl === readmeUrl ? procedureUrl : `procedure: ${procedureUrl}, README: ${readmeUrl}`,
  )
}

/**
 * How many plugins the COMMITTED kit ships: the inventory rows whose source directory has
 * at least one file tracked by git.
 *
 * WHY IT IS NOT `rows.length`. The working tree can hold a plugin another chat is still
 * writing (measured 2026-11-10: plugins/image-window was on disk, in the inventory and in
 * nobody's commit). That plugin is not part of the kit a reader can check out, so counting
 * it would make every document state a number that is only true on one uncommitted tree -
 * and the gate would fail on the commit that describes it. A source directory with no
 * tracked file is skipped; outside a git checkout every row counts.
 *
 * @param rows - Inventory plugin rows.
 * @returns The number of committed plugins.
 */
function countTrackedPlugins(rows) {
  let tracked = 0
  for (const row of rows) {
    const source = typeof row.source === 'string' ? row.source : ''
    if (source === '') continue
    try {
      const files = execFileSync('git', ['-C', KIT, 'ls-files', '--', source], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      if (files.trim() !== '') tracked += 1
    } catch {
      // Not a git checkout: nothing says the row is uncommitted, so it counts.
      tracked += 1
    }
  }
  return tracked
}

/** Number words a document may spell a plugin count with. */
const PLUGIN_COUNT_WORDS = {
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20,
}

/**
 * Every stated plugin count in one document, as `{ value, phrase }`.
 *
 * The claims a reader acts on are of the form "fifteen plugins", "12 plugin tarballs",
 * "twelve in-repo plugins" and "plugin tarballs: fifteen packages". A numeral is taken as
 * written; a word must be one of PLUGIN_COUNT_WORDS, so "one plugin" or a sentence such as
 * "the plugins" is not a count and is skipped.
 *
 * @param text - Document contents.
 * @returns The counts in the order they appear.
 */
function statedPluginCounts(text) {
  const counts = []
  // Markdown emphasis sits INSIDE the claim a reader sees: "the **twelve** plugins" is a
  // count of twelve. Strip the markers before matching, or the gate misses the bolded ones.
  const plain = text.replaceAll('*', '').replaceAll('_', '').replaceAll('`', '')
  for (const match of plain.matchAll(/\b([A-Za-z]+|\d+)\s+(?:in-repo\s+|plugin\s+)?(plugins?|packages?)\b/gi)) {
    const raw = match[1].toLowerCase()
    const value = /^\d+$/.test(raw) ? Number(raw) : PLUGIN_COUNT_WORDS[raw]
    if (Number.isInteger(value)) counts.push({ value, phrase: match[0] })
  }
  return counts
}

// 5. Every document that describes the shipped plugin set must agree with the inventory.
//    The README is the catalog (one row per plugin) and the working guide points at it; a
//    catalog that denies the existence of a shipped plugin is the same class of lie as a rule
//    with no enforcement point: it reads as authoritative and nothing contradicted it.
const inventory = read('plugins/inventory.json')
if (inventory.missing === true) {
  claim('the plugin inventory is readable', false, 'missing')
} else {
  let rows = []
  try {
    rows = JSON.parse(inventory.text).plugins ?? []
  } catch (error) {
    claim('the plugin inventory is readable', false, String(error))
  }
  for (const relative of ['README.md']) {
    const document = read(relative)
    if (document.missing === true) {
      claim(`${relative} names every shipped plugin`, false, 'missing')
      continue
    }
    const unnamed = rows.map((row) => row.package).filter((name) => !document.text.includes(name))
    claim(
      `${relative} names every shipped plugin`,
      rows.length > 0 && unnamed.length === 0,
      unnamed.length === 0 ? `${rows.length} plugin(s), all named` : `not named: ${unnamed.join(', ')}`,
    )
  }
  // 6. THE COUNT IS A CLAIM TOO. "Names every plugin" passes a document that says "the
  //    fifteen plugins" while shipping seventeen: a reader who trusts the number plans for
  //    two plugins that do not exist. Only rows whose SOURCE IS COMMITTED count, so an
  //    uncommitted plugin from another checkout does not move the number the documents
  //    describe (the reviewed kit is the committed one).
  const tracked = countTrackedPlugins(rows)
  const mismatches = []
  for (const relative of ['README.md', 'docs/GUIDE.md', 'rules/DEPLOYMENT.md']) {
    const document = read(relative)
    if (document.missing === true) { mismatches.push(`${relative}: missing`); continue }
    const stated = statedPluginCounts(document.text)
    if (stated.length === 0) { mismatches.push(`${relative}: states no plugin count`); continue }
    for (const entry of stated) {
      if (entry.value !== tracked) mismatches.push(`${relative}: "${entry.phrase}" (${entry.value}) but the inventory has ${tracked} committed plugin(s)`)
    }
  }
  claim(
    'every stated plugin count is the committed inventory count',
    rows.length > 0 && mismatches.length === 0,
    mismatches.length === 0 ? `${tracked} committed plugin(s), every count agrees` : mismatches.join(' | '),
  )
}

// 7. THE DEVELOPMENT RULES HAVE ONE OWNER. The five rules every root reads on every step live in
//    the orchestrator policy; the guide points at them and keeps the traps. A copy in the guide is
//    the defect the first rule names - two texts that drift, and the copy nobody reads wins -
//    measured 2026-11-27, when the guide and the policy each claimed to be the rules' home. The
//    policy is checked for all five openings; the guide for none of them.
const RULE_OWNER = 'plugins/orchestrator/orchestrator.mjs'
const RULE_OPENINGS = [
  'A rule lives in ONE place',
  'A tool that exists is not a behaviour that changed',
  'Prove by running, not by reading',
  'The smallest complete change',
  'Say what you skipped',
  // The delivery rule. It was added after the other five and the claim kept passing without it,
  // so a rule could be deleted from the policy and nothing failed: the check now counts what
  // the policy actually carries, not what it carried the day it was written.
  'A rule in the kit is not a rule in force',
]
const policy = read(RULE_OWNER)
const guide = read('docs/GUIDE.md')
if (policy.missing === true || guide.missing === true) {
  claim('the development rules have one owner', false, `${policy.missing === true ? RULE_OWNER : 'docs/GUIDE.md'} is missing`)
} else {
  const absent = RULE_OPENINGS.filter((opening) => !policy.text.includes(opening))
  const copied = RULE_OPENINGS.filter((opening) => guide.text.includes(opening))
  claim(
    'the development rules have one owner',
    absent.length === 0 && copied.length === 0,
    absent.length > 0
      ? `absent from ${RULE_OWNER}: ${absent.join('; ')}`
      : copied.length > 0
        ? `docs/GUIDE.md repeats ${copied.join('; ')} - point at ${RULE_OWNER} instead`
        : `${RULE_OPENINGS.length} rule(s) in ${RULE_OWNER}, none copied into docs/GUIDE.md`,
  )
}


// The three-document rule, its state ban and its review dates, on the live tree.
for (const finding of checkDocuments(KIT)) {
  claim(`${finding.code} ${finding.path}`, false, finding.detail)
}
// The registry and the write gate, on the live tree. Existing unregistered documents are audit
// lines until B21; a new untracked .md is a failure, and so is an ephemeral name.
for (const finding of checkRegistry(KIT, { audit: true })) {
  if (finding.audit === true) process.stdout.write(`  [AUDIT] ${finding.code} ${finding.path} — ${finding.detail}\n`)
  else claim(`${finding.code} ${finding.path}`, false, finding.detail)
}

if (failures.length > 0) {
  process.stderr.write(`documentation claims FAILED\n${failures.map((entry) => `  - ${entry}`).join('\n')}\n`)
  process.exit(1)
}
process.stdout.write('documentation ok\n')
