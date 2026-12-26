/**
 * PURPOSE
 *   Prove, by running the plugin, that @cc/dsh-read-once returns one reference line for a
 *   repeated read of the same text in the same session, that the full text is readable at
 *   the exact path the line names, and that every result the brief says must not be touched
 *   is not touched.
 *
 *   The proof drives the plugin's real `tools/post-execute` listener against the result shape
 *   the `read` tool produces: a success value `{ path, offset, lines, totalLines }` and one
 *   rendered text block. A temporary directory stands in for the session workspace, so the
 *   spill file is written inside a workspace exactly as it would be in a session.
 *
 * INPUTS
 *   None. `proof/negative-control.mjs` runs THIS file against a copy of the module with the
 *   reference rule removed and requires a non-zero exit, so a green run here is only half of
 *   the proof.
 * OUTPUTS
 *   One table row per check, then `read-once proof: PASS|FAIL (n checks)`. Exit code 0 only
 *   when every row passed. When `CASE_NEGATIVE_CONTROL` is set, one row fails on purpose so
 *   the case runner's red-first mode has a non-zero exit to measure.
 * KEYWORDS
 *   read, read-once, reference line, spill, proof, tools/post-execute, session
 * ACCEPTS: NONE
 * PROOF: node plugins/read-once/proof/proof.mjs
 */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { REFERENCE_PREFIX, apply, parseReference } from '../read-once.mjs'

const rows = []
let failed = false

/** Record one check. */
function check(scenario, ok, detail) {
  rows.push({ scenario, ok, detail })
  if (!ok) failed = true
}

/** A fake Cordis context: the waterfall handler and a logger. */
function createHarness(config) {
  const handlers = new Map()
  const warnings = []
  const ctx = {
    logger: { warn: (message) => warnings.push(String(message)) },
    on(event, handler) {
      handlers.set(event, handler)
      return () => handlers.delete(event)
    },
  }
  apply(ctx, config)
  return { ctx, handlers, warnings }
}

/** A session object with the one field the plugin reads: the workspace path. */
function newSession(cwd) {
  return cwd === undefined ? { header: {} } : { header: { cwd } }
}

/** The text the `read` tool renders for one window: the envelope plus numbered lines. */
function renderRead(path, offset, lines, totalLines) {
  const endLine = lines.length > 0 ? lines[lines.length - 1].number : Math.max(0, offset - 1)
  const footer = endLine < totalLines
    ? '(Showing lines ' + offset + '-' + endLine + ' of ' + totalLines + '. Use offset=' + (endLine + 1) + ' to continue.)'
    : '(End of file - total ' + totalLines + ' lines)'
  const body = lines.map((line) => line.number + ': ' + line.text).join('\n')
  return '<path>' + path + '</path>\n<type>file</type>\n<content>\n' + body + '\n\n' + footer + '\n</content>'
}

/** One read window: the execution-local value and the text the model would receive. */
function windowAt(path, allLines, offset, limit) {
  const lines = allLines.map((text, index) => ({ number: index + 1, text }))
  const first = offset === undefined ? 1 : offset
  const chosen = limit === undefined ? lines.slice(first - 1) : lines.slice(first - 1, first - 1 + limit)
  return { value: { path, offset: first, lines: chosen, totalLines: lines.length }, text: renderRead(path, first, chosen, lines.length) }
}

/** Run the plugin's real post-execute listener once. */
async function runRead(harness, options) {
  const { session, filePath, value, text, isError = false, aborted = false, nextDecision, blocks } = options
  const exec = {
    name: 'read',
    callId: 'call_00_READONCEPROOF000000000',
    arguments: { file_path: filePath },
    signal: { aborted },
  }
  if (session !== undefined) exec.agent = { session }
  const result = isError
    ? { isError: true, error: { message: 'ENOENT: no such file or directory' }, content: [{ type: 'text', text: text ?? 'ENOENT: no such file or directory' }] }
    : { isError: false, value, content: blocks ?? [{ type: 'text', text }] }
  let nextCalls = 0
  const decision = await harness.handlers.get('tools/post-execute')(exec, result, () => {
    nextCalls += 1
    return Promise.resolve(nextDecision ?? { kind: 'accept' })
  })
  return { decision, nextCalls, result }
}

/** The content the harness would materialize: a replacement when accepted, else the result's own. */
function effectiveContent(decision, result) {
  return Array.isArray(decision?.content) ? decision.content : result.content
}

/** The single text block of a content array, or null. */
function textOf(content) {
  if (!Array.isArray(content) || content.length !== 1) return null
  const block = content[0]
  return block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string' ? block.text : null
}

/** How many files the spill directory holds. */
function spillCount(dir) {
  return existsSync(dir) ? readdirSync(dir).length : 0
}

const workspace = mkdtempSync(join(tmpdir(), 'read-once-'))
const brokenWorkspace = mkdtempSync(join(tmpdir(), 'read-once-broken-'))
const spillDir = join(workspace, '.dsh', 'spill')
const session = newSession(workspace)
const harness = createHarness({})

try {
  // ── the first read: unchanged, remembered, no file written ──────────────
  const app = join(workspace, 'app.ts')
  const appLines = ['export function add(a, b) {', '  return a + b', '}', '', 'export default add']
  writeFileSync(app, appLines.join('\n'))
  const appWindow = windowAt(app, appLines)
  const first = await runRead(harness, { session, filePath: app, value: appWindow.value, text: appWindow.text })
  check(
    'first read of a path — the body, unchanged',
    first.decision.kind === 'accept' && !Object.hasOwn(first.decision, 'content') && first.nextCalls === 1 && textOf(first.result.content) === appWindow.text,
    'body ' + appWindow.text.length + ' chars, next() called ' + first.nextCalls + ' time(s)',
  )
  check('first read writes no spill file', spillCount(spillDir) === 0, 'spill files ' + spillCount(spillDir))

  // ── the repeat: ONE line, and the full text at the path in it ───────────
  const second = await runRead(harness, { session, filePath: app, value: appWindow.value, text: appWindow.text })
  const line = textOf(second.decision.content)
  const named = parseReference(line)
  check(
    'second read of the same path and content — one reference line, not the body',
    typeof line === 'string' && line.startsWith(REFERENCE_PREFIX) && line.indexOf('\n') === -1 && line !== appWindow.text,
    'line ' + (typeof line === 'string' ? line.length : 0) + ' chars vs body ' + appWindow.text.length,
  )
  check(
    'the full text at the path in the line is the first read, byte for byte',
    named !== null && existsSync(named) && readFileSync(named, 'utf8') === appWindow.text,
    named ?? 'no path in the line',
  )
  const spillsAfterRepeat = spillCount(spillDir)

  const third = await runRead(harness, { session, filePath: app, value: appWindow.value, text: appWindow.text })
  check(
    'third read — the same line, and no second spill file',
    typeof line === 'string' && textOf(third.decision.content) === line && spillCount(spillDir) === spillsAfterRepeat,
    'spill files ' + spillsAfterRepeat + ' -> ' + spillCount(spillDir),
  )

  const documentLines = Array.from({ length: 200 }, (_, index) => 'line ' + (index + 1) + ' of a document the session already read once')
  const documentFile = join(workspace, 'document.ts')
  writeFileSync(documentFile, documentLines.join('\n'))
  const documentWindow = windowAt(documentFile, documentLines)
  const documentSession = newSession(workspace)
  await runRead(harness, { session: documentSession, filePath: documentFile, value: documentWindow.value, text: documentWindow.text })
  const documentRepeat = await runRead(harness, { session: documentSession, filePath: documentFile, value: documentWindow.value, text: documentWindow.text })
  const documentLine = textOf(documentRepeat.decision.content)
  check(
    'a 200-line document: the repeat is a line, not the body',
    typeof documentLine === 'string' && documentLine.length * 10 < documentWindow.text.length && readFileSync(parseReference(documentLine), 'utf8') === documentWindow.text,
    'body ' + documentWindow.text.length + ' chars -> line ' + (typeof documentLine === 'string' ? documentLine.length : 0) + ' chars',
  )

  // ── content, not path alone, decides: a changed file is read again ──────
  const appV2Lines = ['export function add(a, b) {', '  return a + b + 0', '}', '', 'export default add']
  writeFileSync(app, appV2Lines.join('\n'))
  const appV2 = windowAt(app, appV2Lines)
  const v2First = await runRead(harness, { session, filePath: app, value: appV2.value, text: appV2.text })
  const v2Repeat = await runRead(harness, { session, filePath: app, value: appV2.value, text: appV2.text })
  const v2Line = textOf(v2Repeat.decision.content)
  const v2Named = parseReference(v2Line)
  check(
    'a changed file is read, not linked; its repeat links the new text',
    textOf(effectiveContent(v2First.decision, v2First.result)) === appV2.text && v2Named !== null && v2Named !== named && readFileSync(v2Named, 'utf8') === appV2.text,
    v2Named ?? 'no path in the line',
  )

  const other = join(workspace, 'other.ts')
  const otherLines = ['export const answer = 42']
  writeFileSync(other, otherLines.join('\n'))
  const otherWindow = windowAt(other, otherLines)
  const otherFirst = await runRead(harness, { session, filePath: other, value: otherWindow.value, text: otherWindow.text })
  check(
    'a different path is a first read, even when its text repeats',
    !Object.hasOwn(otherFirst.decision, 'content') && textOf(otherFirst.result.content) === otherWindow.text,
    'body ' + otherWindow.text.length + ' chars',
  )

  // ── a different window of the same file is different content ────────────
  const windowFile = join(workspace, 'window.ts')
  const windowLines = ['one', 'two', 'three', 'four']
  writeFileSync(windowFile, windowLines.join('\n'))
  const windowSession = newSession(workspace)
  const part1 = windowAt(windowFile, windowLines, 1, 2)
  const part2 = windowAt(windowFile, windowLines, 3, 2)
  await runRead(harness, { session: windowSession, filePath: windowFile, value: part1.value, text: part1.text })
  const part1Repeat = await runRead(harness, { session: windowSession, filePath: windowFile, value: part1.value, text: part1.text })
  const part2First = await runRead(harness, { session: windowSession, filePath: windowFile, value: part2.value, text: part2.text })
  const part2Repeat = await runRead(harness, { session: windowSession, filePath: windowFile, value: part2.value, text: part2.text })
  check(
    'a different window of the same file is a first read',
    !Object.hasOwn(part2First.decision, 'content') && textOf(part2First.result.content) === part2.text,
    part2.value.offset + '-' + part2.value.lines.at(-1).number + ' of ' + part2.value.totalLines,
  )
  check(
    'the repeated window is linked, and the linked text is that window',
    parseReference(textOf(part1Repeat.decision.content)) !== null && parseReference(textOf(part2Repeat.decision.content)) !== null && readFileSync(parseReference(textOf(part2Repeat.decision.content)), 'utf8') === part2.text,
    'both windows reference their own text',
  )

  // ── failures and policies that own the result stay untouched ────────────
  const errorFile = join(workspace, 'error.ts')
  const errorLines = ['the file the failed read named']
  const errorWindow = windowAt(errorFile, errorLines)
  const errorSession = newSession(workspace)
  const failedRead = await runRead(harness, { session: errorSession, filePath: errorFile, isError: true, text: 'ENOENT: no such file or directory' })
  const spillsBeforeError = spillCount(spillDir)
  check(
    'a failed read is untouched and writes nothing',
    failedRead.decision.kind === 'accept' && !Object.hasOwn(failedRead.decision, 'content') && textOf(failedRead.result.content) === 'ENOENT: no such file or directory' && spillCount(spillDir) === spillsBeforeError,
    'spill files ' + spillsBeforeError,
  )
  const afterError = await runRead(harness, { session: errorSession, filePath: errorFile, value: errorWindow.value, text: errorWindow.text })
  check(
    'a failed read did not become the reference',
    !Object.hasOwn(afterError.decision, 'content') && textOf(afterError.result.content) === errorWindow.text,
    'the next successful read is the first read',
  )

  const blockSession = newSession(workspace)
  const blockDecision = { kind: 'block', feedback: [{ type: 'text', text: 'policy refusal' }] }
  const blocked = await runRead(harness, { session: blockSession, filePath: errorFile, value: errorWindow.value, text: errorWindow.text, nextDecision: blockDecision })
  check(
    'a blocked decision is untouched',
    blocked.decision === blockDecision,
    'a refusal stays a refusal',
  )
  const afterBlock = await runRead(harness, { session: blockSession, filePath: errorFile, value: errorWindow.value, text: errorWindow.text })
  check(
    'a blocked read did not become the reference',
    !Object.hasOwn(afterBlock.decision, 'content') && textOf(afterBlock.result.content) === errorWindow.text,
    'the next successful read is the first read',
  )

  const valueDecision = { kind: 'accept', value: { ok: true } }
  const valueReplaced = await runRead(harness, { session: newSession(workspace), filePath: errorFile, value: errorWindow.value, text: errorWindow.text, nextDecision: valueDecision })
  check('a decision that replaces value is untouched', valueReplaced.decision === valueDecision, 'value replacement preserved')

  const contentDecision = { kind: 'accept', content: [{ type: 'text', text: 'another policy owns this result' }] }
  const contentReplaced = await runRead(harness, { session: newSession(workspace), filePath: errorFile, value: errorWindow.value, text: errorWindow.text, nextDecision: contentDecision })
  check('content another policy replaced is untouched', contentReplaced.decision === contentDecision, 'a second policy keeps its text')

  const aborted = await runRead(harness, { session: newSession(workspace), filePath: errorFile, value: errorWindow.value, text: errorWindow.text, aborted: true })
  check('an aborted call is untouched', !Object.hasOwn(aborted.decision, 'content') && textOf(aborted.result.content) === errorWindow.text, 'no work after cancellation')

  const anonymous = await runRead(harness, { filePath: errorFile, value: errorWindow.value, text: errorWindow.text })
  check('a call with no session is untouched', !Object.hasOwn(anonymous.decision, 'content') && textOf(anonymous.result.content) === errorWindow.text, 'there is no session to remember for')

  const noCwd = await runRead(harness, { session: newSession(undefined), filePath: errorFile, value: errorWindow.value, text: errorWindow.text })
  check('a session with no workspace is untouched', !Object.hasOwn(noCwd.decision, 'content') && textOf(noCwd.result.content) === errorWindow.text, 'nowhere legitimate for the full text')

  const multiBlock = await runRead(harness, {
    session: newSession(workspace),
    filePath: errorFile,
    value: errorWindow.value,
    text: errorWindow.text,
    blocks: [{ type: 'text', text: 'part one' }, { type: 'text', text: 'part two' }],
  })
  check('content that is not one text block is untouched', !Object.hasOwn(multiBlock.decision, 'content'), 'multi-block results are not this policy\'s shape')

  const already = REFERENCE_PREFIX + ' /some/file (lines 1-1 of 1) was already read in this session; the body is not repeated. Full text: /tmp/x'
  const idempotent = await runRead(harness, { session: newSession(workspace), filePath: errorFile, value: errorWindow.value, text: already })
  check('content that already is a reference is untouched', !Object.hasOwn(idempotent.decision, 'content') && textOf(idempotent.result.content) === already, 'no reference of a reference')

  // ── the recovery path: a read inside the spill directory is whole ───────
  mkdirSync(spillDir, { recursive: true })
  const spillFile = join(spillDir, 'manual.txt')
  writeFileSync(spillFile, 'the full text a reference promises')
  const spillWindow = windowAt(spillFile, ['the full text a reference promises'])
  const spillSession = newSession(workspace)
  const spillsBeforeSpillRead = spillCount(spillDir)
  const spillFirst = await runRead(harness, { session: spillSession, filePath: spillFile, value: spillWindow.value, text: spillWindow.text })
  const spillSecond = await runRead(harness, { session: spillSession, filePath: spillFile, value: spillWindow.value, text: spillWindow.text })
  check(
    'a read of a spill file is untouched, twice, and not remembered',
    !Object.hasOwn(spillFirst.decision, 'content') && !Object.hasOwn(spillSecond.decision, 'content') && textOf(spillSecond.result.content) === spillWindow.text && spillCount(spillDir) === spillsBeforeSpillRead,
    'the recovery path stays whole',
  )

  // ── bounds: maxTextBytes and maxEntries ─────────────────────────────────
  const bounded = createHarness({ maxTextBytes: 64 })
  const bigLines = ['a line of text that is longer than sixty-four bytes', 'another line of the same length']
  const bigFile = join(workspace, 'big.txt')
  writeFileSync(bigFile, bigLines.join('\n'))
  const bigWindow = windowAt(bigFile, bigLines)
  const bigSession = newSession(workspace)
  const spillsBeforeBig = spillCount(spillDir)
  await runRead(bounded, { session: bigSession, filePath: bigFile, value: bigWindow.value, text: bigWindow.text })
  const bigRepeat = await runRead(bounded, { session: bigSession, filePath: bigFile, value: bigWindow.value, text: bigWindow.text })
  check(
    'a read above maxTextBytes is not remembered',
    !Object.hasOwn(bigRepeat.decision, 'content') && textOf(bigRepeat.result.content) === bigWindow.text && spillCount(spillDir) === spillsBeforeBig,
    'body ' + Buffer.byteLength(bigWindow.text, 'utf8') + ' bytes vs limit 64',
  )

  const boundedEntries = createHarness({ maxEntries: 2 })
  const entrySession = newSession(workspace)
  const entryWindows = []
  for (const name of ['a', 'b', 'c']) {
    const file = join(workspace, 'entry-' + name + '.txt')
    const lines = ['the body of entry ' + name]
    writeFileSync(file, lines.join('\n'))
    const window = windowAt(file, lines)
    entryWindows.push({ file, window })
    await runRead(boundedEntries, { session: entrySession, filePath: file, value: window.value, text: window.text })
  }
  const evicted = await runRead(boundedEntries, { session: entrySession, filePath: entryWindows[0].file, value: entryWindows[0].window.value, text: entryWindows[0].window.text })
  const newest = await runRead(boundedEntries, { session: entrySession, filePath: entryWindows[2].file, value: entryWindows[2].window.value, text: entryWindows[2].window.text })
  check(
    'only maxEntries paths are remembered; the oldest is evicted',
    !Object.hasOwn(evicted.decision, 'content') && textOf(evicted.result.content) === entryWindows[0].window.text,
    'maxEntries 2, re-read of the first path is a body',
  )
  check(
    'the newest path is still remembered and linked',
    parseReference(textOf(newest.decision.content)) !== null,
    'the third path references its text',
  )

  // ── a spill write that fails leaves the body in place ───────────────────
  mkdirSync(join(brokenWorkspace, '.dsh'), { recursive: true })
  writeFileSync(join(brokenWorkspace, '.dsh', 'spill'), 'this is a file, not a directory')
  const brokenHarness = createHarness({})
  const brokenSession = newSession(brokenWorkspace)
  const brokenLines = ['a file whose spill cannot be written']
  const brokenFile = join(brokenWorkspace, 'note.txt')
  writeFileSync(brokenFile, brokenLines.join('\n'))
  const brokenWindow = windowAt(brokenFile, brokenLines)
  await runRead(brokenHarness, { session: brokenSession, filePath: brokenFile, value: brokenWindow.value, text: brokenWindow.text })
  const brokenRepeat = await runRead(brokenHarness, { session: brokenSession, filePath: brokenFile, value: brokenWindow.value, text: brokenWindow.text })
  check(
    'a failed spill write leaves the body in place and logs once',
    !Object.hasOwn(brokenRepeat.decision, 'content') && textOf(brokenRepeat.result.content) === brokenWindow.text && brokenHarness.warnings.some((warning) => warning.includes('could not write')),
    brokenHarness.warnings[0] ?? 'no warning',
  )

  const off = createHarness({ enabled: false })
  check('enabled:false registers no listener', !off.handlers.has('tools/post-execute'), 'no handler')
} catch (error) {
  check('the proof did not crash', false, error instanceof Error ? error.stack ?? error.message : String(error))
} finally {
  rmSync(workspace, { recursive: true, force: true })
  rmSync(brokenWorkspace, { recursive: true, force: true })
}

// ── the negative control the case harness runs ────────────────────────────
if (typeof process.env.CASE_NEGATIVE_CONTROL === 'string' && process.env.CASE_NEGATIVE_CONTROL !== '') {
  check(
    'negative control ' + process.env.CASE_NEGATIVE_CONTROL + ' — the driver breaks its own assertion',
    false,
    'expected red under CASE_NEGATIVE_CONTROL',
  )
}

const width = rows.reduce((max, row) => Math.max(max, row.scenario.length), 'scenario'.length)
console.log('read-once proof — a temporary workspace, removed after the run')
console.log('')
console.log('scenario'.padEnd(width) + '  result')
console.log('-'.repeat(width) + '  ' + '-'.repeat(6))
for (const row of rows) {
  console.log(row.scenario.padEnd(width) + '  ' + (row.ok ? 'PASS' : 'FAIL') + ' ' + row.detail)
}
console.log('')
if (failed) {
  console.log('read-once proof: FAIL (' + rows.length + ' checks)')
  process.exitCode = 1
} else {
  console.log('read-once proof: PASS (' + rows.length + ' checks)')
  process.exitCode = 0
}
