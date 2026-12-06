#!/usr/bin/env node
/**
 * PURPOSE
 *   Opening a long chat moves megabytes: the opening snapshot of a Session is bounded by a MESSAGE
 *   count (maxMessages: 500 in the client's HISTORY_PAGE_OPTIONS), never by bytes, and it carries
 *   records no view draws. Measured on the biggest local Session log: 667 records, 2 418 796 bytes
 *   of JSON, of which 219 records are drawn (12 user/message, 69 assistant/message, 66 tool/call,
 *   72 tool/result); the rest is structure the chat rebuilds from its own projections.
 *
 *   The owner's decision: the first screen shows the last messages, older ones load on scroll. The
 *   patch bounds the OPENING snapshot by bytes and leaves out the record types no browser bundle
 *   reads, while every older page keeps today's behaviour byte for byte - the scroll path is the
 *   same function's other branch, untouched.
 *
 * WHY A HARNESS PATCH AND NOT A PLUGIN
 *   The cut is made inside the pinned harness (paginate() in
 *   @deepseek-ai/dsh-api-session-controller), on both sides of the wire: the client picks the
 *   message budget, the server builds the page. A plugin cannot reach either. This script edits the
 *   built module, so INSTALLING ANOTHER HARNESS VERSION REPLACES THE PATCH: --check reports whether
 *   it is still there, --apply is idempotent, --revert undoes it.
 *
 * WHAT IT CHANGES (two marks in each of two files of
 * <install>/node_modules/@deepseek-ai/dsh/node_modules/@deepseek-ai/dsh-api-session-controller)
 *   1. lib/index.js         - the module the running harness imports;
 *   2. lib/types/history.js - the same paginate() for ./types consumers.
 *   The marks add the byte ceiling and the record filter to paginate()'s return:
 *   - a record type no browser bundle reads stays out of the opening snapshot. The list is exactly
 *     job/registered, job/settled, session-log-deepseek/delivery-accepted: no lib/client.js of any
 *     installed package reads them (the only mention is the protocol vocabulary list in this
 *     package's own client bundle), and the kit's panel plugins do not read raw Session events.
 *     step/start, step/end, tool/ptc-dispatch and agent/inbox/spliced are DRAWN: the chat rebuilds
 *     turns and inbox rows from them and throws when a visible message lacks its marker
 *     ("assistant-step start requires step/start"), so they stay.
 *   - the opening snapshot is cut at the oldest boundary whose drawn records fit OPENING_MAX_BYTES:
 *     a Turn start when a whole Turn fits (the boundary a turn jump already produces), otherwise a
 *     message start, otherwise the newest message group - a first screen that renders nothing is
 *     worse than an oversize one. hasMore stays true, so the scroll still reaches the rest.
 *   beforeSeq requests (scroll, turn jump) return exactly what they returned before.
 *
 * INPUTS
 *   --check          (default) report the patch state of the INSTALLED harness and the package
 *                    version; exit 0 patched, 1 unpatched, 2 refused
 *   --apply          patch the target (idempotent; a second run changes no byte)
 *   --revert         restore the <file>.pre-history-budget backups of the staged copy (or of
 *                    --package, or of the installed package with --in-place)
 *   --package <dir>  the dsh-api-session-controller package directory to inspect or patch; default:
 *                    the installed one (searched under the npm prefix, then $DSH_HOME profiles)
 *   --in-place       patch the installed package itself (the deployment step; safe while a server
 *                    runs - it keeps the module it loaded). WITHOUT it --apply stages a copy at
 *                    .tmp/history-budget/patched and never touches the running install.
 *   --json           one JSON document on stdout instead of the human lines
 *
 * OUTPUTS
 *   Human lines, or { state, path, targetKind, packageVersion, harnessVersion, maxBytes, patches }.
 *   state is 'patched' | 'unpatched' | 'refused' | 'absent'; patches carry { file, applied, sha256 },
 *   the shape scripts/kit-update.mjs already reads from the other harness patches.
 *   Exit 0 when the requested state holds, 1 when it does not, 2 on a named refusal (no package, an
 *   anchor that does not occur exactly once, a missing backup).
 *
 * INVARIANTS
 *   - An anchor that does not occur exactly once is refused before anything is written: a future
 *     harness that words paginate() differently stops here, it is never edited by guesswork.
 *   - --apply writes only the marks that are missing; a second --apply changes no byte.
 *   - The live install is written only with --in-place, and then with a backup beside each file.
 *   - Only the opening snapshot changes; the scroll branch is the same expression it was.
 *
 * KEYWORDS
 *   harness, history, opening snapshot, bytes, paginate, patch, idempotent, convergence
 */
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const KIT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PACKAGE_SEGMENTS = ['node_modules', '@deepseek-ai', 'dsh', 'node_modules', '@deepseek-ai', 'dsh-api-session-controller']
const STAGED = join(KIT, '.tmp', 'history-budget', 'patched', 'dsh-api-session-controller')
const BACKUP_SUFFIX = '.pre-history-budget'
const MARK = 'dsh-kit history budget'
/** Text that only the bounded tail of paginate carries, never the helper definition beside it. */
const CUT_APPLIED = 'const start = historyBudgetOpeningStart(events, cut, end);'
const OPENING_MAX_BYTES = 512 * 1024

const HELPER = [
  '// ' + MARK + ': the opening snapshot is the newest messages, bounded by bytes.',
  'const HISTORY_BUDGET_MAX_BYTES = ' + String(OPENING_MAX_BYTES) + ';',
  'const HISTORY_BUDGET_UNDRAWN = new Set(["job/registered", "job/settled", "session-log-deepseek/delivery-accepted"]);',
  'const historyBudgetDrawn = (event) => !HISTORY_BUDGET_UNDRAWN.has(event.type);',
  '/**',
  ' * Start of the opening snapshot: the oldest boundary whose drawn wire records fit the ceiling -',
  ' * a Turn start when a whole Turn fits, else a message start, so the chat renders from the top.',
  ' */',
  'function historyBudgetOpeningStart(events, cut, end) {',
  '  const suffix = new Array(end - cut + 1).fill(0);',
  '  for (let index = end - 1; index >= cut; index--) {',
  '    const event = events[index];',
  '    suffix[index - cut] = suffix[index - cut + 1] + (historyBudgetDrawn(event) ? Buffer.byteLength(JSON.stringify({ type: "event", event })) : 0);',
  '  }',
  '  const turns = [];',
  '  const messages = [];',
  '  for (let index = cut; index < end; index++) {',
  '    const event = events[index];',
  '    if (event.type === "turn/start") turns.push(index);',
  '    if (!MESSAGE_TYPES.has(event.type) || !isAppendSurfaceEvent(event)) continue;',
  '    let start = event.seq;',
  '    if (event.sourceEventSeqs !== undefined) for (const source of event.sourceEventSeqs) if (source < start) start = source;',
  '    messages.push(Math.max(start, cut));',
  '  }',
  '  // The whole page fits under the ceiling: the page cut stands, unchanged.',
  '  if (suffix[0] <= HISTORY_BUDGET_MAX_BYTES) return cut;',
  '  // A whole Turn renders as a Turn; its start is the boundary the chat already gets on a jump.',
  '  for (const start of turns) if (suffix[start - cut] <= HISTORY_BUDGET_MAX_BYTES) return start;',
  '  for (const start of messages) if (suffix[start - cut] <= HISTORY_BUDGET_MAX_BYTES) return start;',
  '  // A first screen that renders nothing is worse than an oversize one: keep the newest group.',
  '  return messages.length > 0 ? messages[messages.length - 1] : cut;',
  '}',
  '',
].join('\n')

/** The two edits per file: the helper before paginate, the bounded tail in its return. */
const PATCHES = {
  'lib/index.js': {
    helperFind: '/**\n* Cut one message-aligned backwards page from a contiguous event prefix.',
    helper: HELPER.split('\n').map((line) => (line === '' ? '' : '\t' + line)).join('\n'),
    cut: {
      find: '\treturn {\n\t\tevents: events.slice(cut, end),\n\t\thasMore: cut > 0\n\t};',
      replace: [
        '\tif (beforeSeq !== void 0) return {',
        '\t\tevents: events.slice(cut, end),',
        '\t\thasMore: cut > 0',
        '\t};',
        '\tconst start = historyBudgetOpeningStart(events, cut, end);',
        '\treturn {',
        '\t\tevents: events.slice(start, end).filter(historyBudgetDrawn),',
        '\t\thasMore: start > 0',
        '\t};',
      ].join('\n'),
    },
  },
  'lib/types/history.js': {
    helperFind: '/**\n * Cut one message-aligned backwards page from a contiguous event prefix.',
    helper: HELPER,
    cut: {
      find: '    return { events: events.slice(cut, end), hasMore: cut > 0 };',
      replace: [
        '    if (beforeSeq !== undefined)',
        '        return { events: events.slice(cut, end), hasMore: cut > 0 };',
        '    const start = historyBudgetOpeningStart(events, cut, end);',
        '    return { events: events.slice(start, end).filter(historyBudgetDrawn), hasMore: start > 0 };',
      ].join('\n'),
    },
  },
}

function flag(argv, name) {
  const at = argv.indexOf(name)
  return at >= 0 && at + 1 < argv.length ? argv[at + 1] : undefined
}

/** The places the harness package is installed, first that exists wins. */
function installedPackage() {
  const candidates = [
    process.env.DSH_INSTALL_DIR && join(process.env.DSH_INSTALL_DIR, ...PACKAGE_SEGMENTS),
    process.env.APPDATA && join(process.env.APPDATA, 'npm', ...PACKAGE_SEGMENTS),
    join(homedir(), '.npm', ...PACKAGE_SEGMENTS),
    process.env.DSH_HOME && join(process.env.DSH_HOME, 'profiles', 'web', ...PACKAGE_SEGMENTS),
    join(homedir(), '.dsh', 'profiles', 'web', ...PACKAGE_SEGMENTS),
  ].filter((path) => typeof path === 'string' && existsSync(join(path, 'package.json')))
  return candidates[0]
}

/** Version of the package under inspection, and of the harness install above it when there is one. */
function versions(dir) {
  const read = (path) => {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch {
      return undefined
    }
  }
  const own = read(join(dir, 'package.json'))
  const harness = read(join(dir, '..', '..', '..', 'package.json'))
  return {
    packageVersion: own?.version ?? null,
    harnessVersion: harness?.name === '@deepseek-ai/dsh' ? harness.version : null,
    maxBytes: OPENING_MAX_BYTES,
  }
}

function inspect(dir, targetKind) {
  const patches = Object.entries(PATCHES).map(([file, patch]) => {
    const text = readFileSync(join(dir, file), 'utf8')
    return {
      file,
      applied: text.includes(MARK) && text.includes(CUT_APPLIED),
      sha256: createHash('sha256').update(text).digest('hex'),
    }
  })
  const state = patches.every((entry) => entry.applied) ? 'patched' : 'unpatched'
  return { state, path: dir, targetKind, ...versions(dir), patches }
}

/** Insert every missing mark; refuse the whole write when an anchor is not exactly once. */
function apply(dir, targetKind) {
  const applied = []
  const planned = []
  for (const [file, patch] of Object.entries(PATCHES)) {
    const path = join(dir, file)
    const text = readFileSync(path, 'utf8')
    let next = text
    if (!next.includes(MARK)) {
      const count = next.split(patch.helperFind).length - 1
      if (count !== 1) throw new Error('helper anchor in ' + file + ' occurs ' + count + ' time(s), expected exactly 1; the harness version changed, nothing was written')
      next = next.replace(patch.helperFind, () => patch.helper + patch.helperFind)
      applied.push(file + ':helper')
    }
    if (!next.includes(CUT_APPLIED)) {
      const count = next.split(patch.cut.find).length - 1
      if (count !== 1) throw new Error('return anchor in ' + file + ' occurs ' + count + ' time(s), expected exactly 1; the harness version changed, nothing was written')
      next = next.replace(patch.cut.find, () => patch.cut.replace)
      applied.push(file + ':cut')
    }
    if (next !== text) planned.push({ path, text: next })
  }
  for (const { path, text } of planned) {
    const backup = path + BACKUP_SUFFIX
    if (!existsSync(backup)) writeFileSync(backup, readFileSync(path))
    writeFileSync(path, text)
  }
  return { ...inspect(dir, targetKind), applied }
}

/** Restore the backups this script wrote, if any. */
function revert(dir, targetKind) {
  const restored = []
  for (const file of Object.keys(PATCHES)) {
    const backup = join(dir, file) + BACKUP_SUFFIX
    if (!existsSync(backup)) continue
    cpSync(backup, join(dir, file))
    rmSync(backup)
    restored.push(file)
  }
  if (restored.length === 0) return { state: 'absent', detail: 'no backup; nothing to revert', ...inspect(dir, targetKind) }
  return { ...inspect(dir, targetKind), restored }
}

/** Copy the installed package into the staging directory, so the running server keeps its module. */
function stage(from, to) {
  if (existsSync(to)) return
  mkdirSync(dirname(to), { recursive: true })
  cpSync(from, to, { recursive: true })
}

async function main(argv) {
  const json = argv.includes('--json')
  const command = argv.includes('--apply') ? 'apply' : argv.includes('--revert') ? 'revert' : 'check'
  const inPlace = argv.includes('--in-place')
  const explicit = flag(argv, '--package')
  const live = installedPackage()
  let target = explicit === undefined ? undefined : resolve(explicit)
  let targetKind = explicit === undefined ? 'installed' : 'explicit'
  let stagedFrom

  if (target === undefined) {
    if (live === undefined) {
      process.stderr.write('history-budget: no dsh-api-session-controller package found; pass --package <dir>\n')
      return 2
    }
    if (command === 'check' || inPlace) {
      // --check answers for the harness that runs: the installed package, unless --in-place writes it.
      target = live
    } else if (command === 'apply') {
      stage(live, STAGED)
      target = STAGED
      targetKind = 'copy'
      stagedFrom = live
    } else {
      // --revert restores where an apply could have written: the staged copy, else nothing.
      target = STAGED
      targetKind = 'copy'
    }
  }
  if (!existsSync(join(target, 'package.json'))) {
    if (command === 'revert') {
      const absent = { state: 'absent', path: target, targetKind, detail: 'no staged copy and no backup; nothing to revert' }
      if (json) process.stdout.write(JSON.stringify(absent) + '\n')
      else process.stdout.write('history-budget: absent - ' + absent.detail + '\n')
      return 0
    }
    process.stderr.write('history-budget: no package at ' + target + '\n')
    return 2
  }

  let report
  let code
  try {
    if (command === 'apply') {
      report = apply(target, targetKind)
      code = report.state === 'patched' ? 0 : 1
    } else if (command === 'revert') {
      report = revert(target, targetKind)
      code = report.state === 'patched' ? 1 : 0
    } else {
      report = inspect(target, targetKind)
      code = report.state === 'patched' ? 0 : 1
    }
  } catch (error) {
    report = { state: 'refused', target, targetKind, detail: String(error.message ?? error), ...versions(target) }
    code = 2
  }
  if (stagedFrom !== undefined) report.source = stagedFrom

  if (json) {
    process.stdout.write(JSON.stringify(report) + '\n')
    return code
  }
  if (code === 2) {
    process.stderr.write('history-budget: ' + report.state + ' - ' + String(report.detail ?? 'refused') + '\n')
    return code
  }
  if (report.state === 'patched') {
    process.stdout.write('history-budget: patched in ' + report.path + ' (v' + report.packageVersion + ', opening snapshot <= ' + report.maxBytes + ' bytes)\n')
  } else {
    process.stdout.write('history-budget: unpatched in ' + report.path + ' (v' + report.packageVersion + ')\n')
  }
  if (report.targetKind === 'installed' && existsSync(join(STAGED, 'package.json'))) {
    process.stdout.write('  a patched copy is staged at ' + STAGED + '; install it or use --in-place\n')
  }
  if (report.applied !== undefined && report.applied.length === 0) process.stdout.write('  nothing to change; the patch was already there\n')
  if (report.applied !== undefined && report.applied.length > 0) process.stdout.write('  wrote: ' + report.applied.join(', ') + ' (backups: *' + BACKUP_SUFFIX + ')\n')
  if (report.restored !== undefined) process.stdout.write('  restored: ' + report.restored.join(', ') + '\n')
  if (stagedFrom !== undefined) process.stdout.write('  staged a copy of ' + stagedFrom + '; the installed package was not touched\n')
  if (command !== 'check') {
    if (command === 'apply') process.stdout.write('  INSTALLING ANOTHER HARNESS VERSION REPLACES THIS PATCH: re-run --apply after every harness upgrade\n')
    process.stdout.write('  takes effect when dsh web next starts; a running server keeps the module it loaded\n')
  }
  return code
}

process.exitCode = await main(process.argv.slice(2))
