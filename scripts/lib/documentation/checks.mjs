/**
 * PURPOSE
 *   The documentation checks: reference-document state and review-date rules, the
 *   redirect for ephemeral names, and the harness pin claims shared with fixture modes.
 * INPUTS
 *   A kit root (or fixture root), the registry and the documents it names.
 * OUTPUTS
 *   Findings for reference documents, and one row per pin claim.
 * KEYWORDS
 *   documentation, registry, review date, state ban, harness pin, fixture
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { EPHEMERAL_NAME, REGISTRY_PATH, parseRegistry } from '../../../plugins/project-state/lib/docs-registry.mjs'

/*
 * ONE REGISTRY, ONE STALE CALCULATION.
 *
 * docs/INDEX.md owns registration and staleness: checkRegistry below refuses an unregistered
 * author .md, and projectRow decides stale from the registry row's review date and its declared
 * links. A file mentioned in a document is not a dependency; only the row's links are.
 *
 * The rules a REFERENCE document carries in its own text stay here: no STATE (a version
 * `N.N.N`, a task number `TASK-…`/`task-…`, a counter `N из M`), a REVIEW DATE
 * (`Дата проверки: YYYY-MM-DD`) and a review not older than DOCUMENT_MAX_AGE_DAYS. They run on
 * the registry's `справочник`/`решение` rows under docs/ — the registry names the documents, no
 * fixed path list is kept. A domain document or a procedure keeps its review schedule in its
 * registry row and is not judged here.
 *
 * THE RULES RUN ON A FIXTURE ROOT TOO (`--documents-only --root <dir>`), so the test in
 * check-documentation.test.mjs never depends on the live docs/ while they are being rewritten.
 */
/** Files that existed before the registry; audit only until B21 moves their facts to the journal. */
export const DOCUMENT_LEGACY_AUDIT = Object.freeze(['HANDOFF.md'])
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
/** Days since the epoch, so a review age is one subtraction. */
const dayNumber = (date) => Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000)

/**
 * Judge the reference documents the registry names under `root`.
 * @param {string} root - a workspace root (the kit, or a fixture in a test).
 * @param {Date} now - the reference day; a fixture passes a fixed one.
 * @returns {{code: string, path: string, detail: string}[]} findings; empty means the rules hold.
 */
export function checkDocuments(root, now = new Date()) {
  const findings = []
  const registryPath = join(root, REGISTRY_PATH)
  if (!existsSync(registryPath)) return findings
  for (const row of parseRegistry(readFileSync(registryPath, 'utf8')).rows) {
    // THE REGISTRY NAMES THE DOCUMENTS. A domain document, a procedure at the root and the
    // registry itself take their review schedule from their row; a reference document under
    // docs/ carries its own date line and the state ban. No fixed path list is kept.
    if (row.path === REGISTRY_PATH || !row.path.startsWith('docs/')) continue
    if (row.type !== 'справочник' && row.type !== 'решение') continue
    const path = join(root, row.path)
    // A missing document is projectRow's finding; one reason, one owner.
    if (!existsSync(path)) continue
    const text = readFileSync(path, 'utf8')
    // THE HARNESS PIN IS NOT STATE. The existing claim requires docs/GUIDE.md to name the
    // `@deepseek-ai/dsh@<version>` pin its own check compares; the state ban targets a version
    // used as prose ("работает на 0.2.2"), not the pin that has an owner and a check of its own.
    // Any other `N.N.N` in a document is refused.
    const withoutPin = text.replace(/@deepseek-ai\/dsh@([^\s"'`),;\\]+)/g, '@deepseek-ai/dsh@<pin>')
    for (const rule of DOCUMENT_STATE) {
      const match = (rule.code === 'state_version' ? withoutPin : text).match(rule.pattern)
      if (match !== null) findings.push({ code: rule.code, path: row.path, detail: `${rule.what} в документе ("${match[0]}"); состоянием владеет журнал, не документ` })
    }
    const dateMatch = text.match(DOCUMENT_DATE)
    if (dateMatch === null) {
      findings.push({ code: 'document_date_missing', path: row.path, detail: `нет строки "Дата проверки: YYYY-MM-DD" в ${row.path}` })
      continue
    }
    const date = dateMatch[1]
    const age = dayNumber(now) - dayNumber(new Date(`${date}T00:00:00Z`))
    if (!Number.isFinite(age) || age > DOCUMENT_MAX_AGE_DAYS) {
      findings.push({ code: 'document_stale', path: row.path, detail: `дата проверки ${date} старше ${DOCUMENT_MAX_AGE_DAYS} дней` })
    }
  }
  return findings
}



/** The redirect an ephemeral name gets: where the fact belongs instead of a new document. */
export function ephemeralFinding(rel) {
  return { code: 'document_ephemeral', path: rel, detail: 'ephemeral name: write the fact to docs/cases/ (journal, case, run) or state/views/ (projection); a live document must be registered in docs/INDEX.md' }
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
