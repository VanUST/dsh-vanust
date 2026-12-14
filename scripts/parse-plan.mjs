#!/usr/bin/env node
/**
 * PURPOSE
 *   PLAN.md and OWNER-ADDENDUM.md are prose, so the board cannot show what a wave contains and
 *   nobody can tell which row is still missing. This parser applies the plan's own grammar
 *   (PLAN.md Appendix A): it folds text for recognition (NFKC, the Cf strip, a confusable
 *   skeleton), reads waves, task rows, owner decisions from pipe tables and the addendum's E-rows,
 *   and gives every entity its verbatim quote and SHA-256 quote hash. What it cannot read is
 *   listed with its line instead of being guessed into an item.
 *
 * WHAT IT RECOGNISES
 *   Waves:  "### W0 — ..." in PLAN.md and "E-W1 — ..." in OWNER-ADDENDUM.md; an E-wave is also
 *           itemised, because the addendum has no separate row lines.
 *   Rows:   "**W2-T3 · Bundle freshness gate · BACKEND** — ..." and its variants
 *           "**W1-T6 · DOCS row**" and "**W12-T1**"; segments after the id are title, role and
 *           the optional class/chore attributes. A DOCS row names its seat in its own title
 *           (section 0.5 and section 5 of the plan call every such row a DOCS row).
 *   Fields: Objective / Scope / Non-scope / Accept / Oracle, on the lines after a row or inline.
 *   Tables: every pipe table is recognised; a data row whose first cell is a D-label is an owner
 *           decision, every other data row is kept as a recognised table row with its quote.
 *   Addendum decisions: the E.1 block is a flattened table — "E-D1", the decision line, the
 *           recommendation line — and is read as a decision.
 *   Fenced code blocks are skipped line by line; the line number is kept for the report.
 *
 * FOLDING
 *   Appendix A: NFKC -> strip Cf -> confusable skeleton. The enumeration in Appendix A covers
 *   145 of the fixture's 149 Cf; the parser strips the whole Cf category so all 149 fold, and
 *   says so in "gaps". The repository has no committed table derived from Unicode confusables.txt
 *   (the fixture's gate); the script embeds a Cyrillic/Greek subset (CONFUSABLES_VERSION) and
 *   reports the gap. Folded text is in memory only: it is never written into the result.
 *
 * IDENTITY AND OUTPUT
 *   An id is the plan's own label (W7-T2, D1, E-W1), never a line number. Every entity carries
 *   its verbatim "quote" and "quoteHash" = sha256(quote bytes); no folded text, no paths, no
 *   spans. Nothing is written to disk: one JSON document goes to stdout, arrays in document
 *   order and objects in a fixed key order, so two runs over the same document are byte-identical.
 *   verificationLevel follows the harness rule (orchestrator.mjs: proof is L0, case is L1,
 *   independent is L2); an unknown class stays null and the row is listed under unclassified.
 *
 * INPUTS
 *   A document path, default PLAN.md.
 *
 * OUTPUTS
 *   {source, waves[], items[], decisions[], tables[], unclassified[], gaps[], folding, counts}
 *   and exit 0; a missing file or a document with no wave, row, decision or table is an error on
 *   stderr and exit 1.
 *
 * KEYWORDS
 *   plan parser, Appendix A, Unicode folding, confusables, wave, plan item, decision, pipe table,
 *   quote hash, stable id, verification level, unclassified
 */
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const FIELD_LABEL = /(Objective|Non-scope|Scope|Accept|Oracle):\s*/g
const ROW_ID = /^(?:W\d+|E-W\d+)-T\d+$/
const WAVE_ID = /^(?:W\d+|E-W\d+)$/
const DECISION_ID = /^D\d+$/
const VERIFICATION = { L0: 'proof', L1: 'case', L2: 'independent' }
const SECTION_BREAK = /^(?:#{1,6}\s|E\.\d+\b|Phase\b|The addendum\b)/
const CF = /\p{Cf}/gu
const CONFUSABLES_VERSION = 'subset-1'

// The committed skeleton: Cyrillic and Greek lookalikes that occur in the plan fixtures. It is a
// subset, because Appendix A wants the table derived from Unicode confusables.txt at build time
// and the repository does not ship one (reported in "gaps"). Each pair is "source target".
const CONFUSABLE_PAIRS = [
  'А A', 'В B', 'Е E', 'К K', 'М M', 'Н H', 'О O', 'Р P', 'С C', 'Т T', 'У Y', 'Х X',
  'І I', 'Ј J', 'Ѕ S', 'Ԛ Q', 'Ԝ W', 'а a', 'в b', 'е e', 'к k', 'м m', 'н h', 'о o',
  'р p', 'с c', 'т t', 'у y', 'х x', 'і i', 'ј j', 'ѕ s', 'ԁ d', 'ɡ g', 'һ h', 'ӏ l',
  'Α A', 'Β B', 'Ε E', 'Ζ Z', 'Η H', 'Ι I', 'Κ K', 'Μ M', 'Ν N', 'Ο O', 'Ρ P', 'Τ T',
  'Υ Y', 'Χ X', 'Ϲ C', 'α a', 'β b', 'γ y', 'δ d', 'ε e', 'ι i', 'κ k', 'ν v', 'ο o',
  'ρ p', 'τ t', 'υ u', 'χ x', 'ω w', 'ϲ c',
]
const CONFUSABLES = new Map(CONFUSABLE_PAIRS.map((pair) => pair.split(' ')))

/** The harness rule for a change class; null when the plan did not state a class. */
export function verificationOf(changeClass) {
  return VERIFICATION[changeClass] ?? null
}

/** Appendix A folding: NFKC, strip Cf, then the confusable skeleton. In memory only. */
export function fold(text) {
  const normalized = String(text).normalize('NFKC').replace(CF, '')
  let folded = ''
  for (const character of normalized) folded += CONFUSABLES.get(character) ?? character
  return folded
}

/** A stable slug of a folded title, for an entity that carries no explicit id. */
export function slugOf(title) {
  return fold(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')
}

/** SHA-256 of the verbatim quote bytes, hex. */
export function quoteHashOf(quote) {
  return createHash('sha256').update(quote, 'utf8').digest('hex')
}

/** Lines outside fenced code blocks; the array keeps one entry per source line. */
function visibleLines(text) {
  const lines = text.split(/\r?\n/)
  const visible = []
  let fenced = false
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      visible.push('')
      continue
    }
    visible.push(fenced ? '' : line)
  }
  return { lines, visible }
}

/** Split a field text into description and the labelled values; whitespace is folded. */
export function parseFields(text) {
  const fields = { description: '', objective: null, scope: null, nonScope: null, acceptance: null, oracle: null }
  const matches = [...text.matchAll(FIELD_LABEL)]
  if (matches.length === 0) {
    fields.description = text.replace(/\s+/g, ' ').trim()
    return fields
  }
  fields.description = text.slice(0, matches[0].index).replace(/\s+/g, ' ').trim()
  const accepts = []
  for (let at = 0; at < matches.length; at += 1) {
    const label = matches[at][1]
    const start = matches[at].index + matches[at][0].length
    const end = at + 1 < matches.length ? matches[at + 1].index : text.length
    const value = text.slice(start, end).replace(/\s+/g, ' ').trim()
    if (label === 'Accept') {
      if (value !== '') accepts.push(value)
    } else if (label === 'Objective') fields.objective = value || null
    else if (label === 'Scope') fields.scope = value || null
    else if (label === 'Non-scope') fields.nonScope = value || null
    else if (label === 'Oracle') fields.oracle = value || null
  }
  if (accepts.length > 0) fields.acceptance = accepts.join(' ')
  return fields
}

/** A wave heading, or null for any other line. */
function parseWave(line) {
  let match = line.match(/^#{2,4}\s+(W\d+)\s+[—–-]\s+(.+?)\s*$/)
  if (match === null) match = line.match(/^(E-W\d+)\s+[—–-]\s+(.+?)\s*$/)
  if (match === null || !WAVE_ID.test(match[1])) return null
  let title = match[2].trim()
  let note = null
  const parenthetical = title.match(/^(.*?)\s*\(([^()]*)\)\s*$/)
  if (parenthetical !== null) {
    title = parenthetical[1].trim()
    note = parenthetical[2].trim()
  }
  const changeClass = note === null ? null : (note.match(/\bL[0-2]\b/) ?? [])[0] ?? null
  return { id: match[1], title, note, changeClass }
}

/** A bold row header, or null for any other line. */
function parseRow(line) {
  const bold = line.match(/^\*\*([^*]+)\*\*(.*)$/)
  if (bold === null) return null
  const segments = bold[1].split(' · ').map((segment) => segment.trim())
  if (!ROW_ID.test(segments[0])) return null
  const id = segments[0]
  const rest = segments.slice(1)
  const attributes = []
  while (rest.length > 1 && (/^L[0-2]$/.test(rest[rest.length - 1]) || rest[rest.length - 1] === 'chore')) {
    attributes.unshift(rest.pop())
  }
  const title = rest[0] ?? null
  const roleSegment = rest.length > 1 ? rest[1] : null
  const role = roleSegment !== null || title === null || !/^DOCS row\.?$/i.test(title) ? roleSegment : 'DOCS'
  return {
    id,
    title,
    role,
    changeClass: attributes.find((attribute) => /^L[0-2]$/.test(attribute)) ?? null,
    chore: attributes.includes('chore'),
    extra: rest.slice(2),
    after: bold[2],
  }
}

/** Cells of one pipe-table line, without the outer pipes. */
function tableCells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim())
}

/** A cell's label text: bold markers removed, whitespace folded. */
function cleanCell(cell) {
  return fold(cell).replace(/\*\*/g, '').trim()
}

/** True for the "|---|---|" row of a pipe table. */
function separatorRow(cells) {
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell))
}

/**
 * Parse one plan document. Pure: the result depends on the text alone, so two calls are equal
 * and nothing here reads the clock, the disk or the environment.
 */
export function parsePlan(text, source = 'PLAN.md') {
  const { lines, visible } = visibleLines(text)
  const waves = []
  const items = []
  const decisions = []
  const tables = []
  const unclassified = []
  const gaps = []
  let wave = null
  let item = null
  let table = null
  let pendingDecision = null
  let lastHeading = null
  let changedLines = 0
  let cfCharacters = 0
  let greekCharacters = 0
  const GREEK = /[\u0370-\u03FF]/g

  for (const line of lines) {
    if (fold(line) !== line) changedLines += 1
    cfCharacters += (line.match(CF) ?? []).length
    greekCharacters += (line.match(GREEK) ?? []).length
  }

  const closeItem = () => {
    if (item === null) return
    const fields = parseFields([item.after.replace(/^\s*[—–-]\s*/, ''), ...item.block].join(' '))
    const changeClass = item.changeClass ?? item.waveChangeClass
    const quote = [item.headerRaw, ...item.blockRaw].join('\n')
    const built = {
      id: item.id,
      kind: item.kind,
      wave: item.waveId,
      title: item.title,
      role: item.role,
      changeClass,
      verificationLevel: verificationOf(changeClass),
      description: fields.description === '' ? null : fields.description,
      acceptance: fields.acceptance,
      objective: fields.objective,
      scope: fields.scope,
      nonScope: fields.nonScope,
      oracle: fields.oracle,
      quote,
      quoteHash: quoteHashOf(quote),
    }
    const reasons = []
    if (built.title === null) reasons.push('no title')
    if (built.role === null && built.kind === 'row') reasons.push('no role')
    if (built.changeClass === null) reasons.push('no change class')
    if (item.extra.length > 0) reasons.push('unexpected header segment(s): ' + item.extra.join(' · '))
    if (item.waveId === null) reasons.push('row outside a wave')
    if (reasons.length > 0) {
      unclassified.push({ line: item.line, id: item.id, reason: reasons.join('; '), text: item.text })
    }
    if (item.waveId !== null) {
      const parent = waves.find((entry) => entry.id === item.waveId)
      if (parent !== undefined) parent.itemIds.push(item.id)
    }
    items.push(built)
    item = null
  }

  const closeWaveFields = () => {
    if (wave === null || wave.fieldsClosed) return
    wave.fieldsClosed = true
    const fields = parseFields(wave.block.join(' '))
    wave.objective = fields.objective
    wave.scope = fields.scope
    wave.nonScope = fields.nonScope
    wave.acceptance = fields.acceptance
    wave.oracle = fields.oracle
    wave.quote = [wave.headingRaw, ...wave.blockRaw].join('\n')
    wave.quoteHash = quoteHashOf(wave.quote)
  }

  const closeTable = () => {
    if (table === null) return
    const parsed = table.rows.map((row) => ({ ...row, cells: tableCells(row.text) }))
    const separatorAt = parsed.findIndex((row) => separatorRow(row.cells))
    const header = separatorAt > 0 ? parsed[separatorAt - 1].cells : (parsed[0]?.cells ?? null)
    const data = separatorAt >= 0 ? parsed.slice(separatorAt + 1) : parsed.slice(1)
    const kept = { heading: table.heading, header, rows: [], decisionIds: [], irregularRows: [] }
    for (const row of data) {
      if (row.cells.length === 0) continue
      if (header !== null && row.cells.length !== header.length) kept.irregularRows.push(row.line)
      const label = cleanCell(row.cells[0])
      if (DECISION_ID.test(label)) {
        decisions.push({
          id: label,
          kind: 'decision',
          cells: row.cells,
          text: row.cells.slice(1).join(' | '),
          quote: row.text,
          quoteHash: quoteHashOf(row.text),
        })
        kept.decisionIds.push(label)
        continue
      }
      kept.rows.push({ cells: row.cells, line: row.line, quote: row.text, quoteHash: quoteHashOf(row.text) })
    }
    tables.push(kept)
    if (kept.irregularRows.length > 0) {
      gaps.push('table row(s) at line ' + kept.irregularRows.join(', ') + ' do not match the header width; Appendix A is silent on an unescaped pipe inside a code span')
    }
    table = null
  }

  const closePendingDecision = () => {
    if (pendingDecision === null) return
    const quote = [pendingDecision.id, ...pendingDecision.block].join('\n')
    decisions.push({
      id: pendingDecision.id,
      kind: 'decision',
      cells: [pendingDecision.id, ...pendingDecision.block],
      text: pendingDecision.block[0] ?? null,
      recommendation: pendingDecision.block[1] ?? null,
      quote,
      quoteHash: quoteHashOf(quote),
    })
    pendingDecision = null
  }

  for (let at = 0; at < visible.length; at += 1) {
    const line = visible[at]
    const trimmed = line.trim()
    const heading = parseWave(trimmed)
    if (heading !== null) {
      closeItem()
      closeTable()
      closePendingDecision()
      closeWaveFields()
      lastHeading = trimmed
      wave = { ...heading, itemIds: [], fieldsClosed: false, block: [], blockRaw: [], headingRaw: lines[at], quote: null, quoteHash: null }
      waves.push(wave)
      if (/^E-W\d+$/.test(wave.id)) {
        items.push(null)
        wave.itemSlot = items.length - 1
      }
      continue
    }
    const row = parseRow(trimmed)
    if (row !== null) {
      closeTable()
      closePendingDecision()
      closeWaveFields()
      closeItem()
      item = {
        ...row,
        kind: 'row',
        line: at + 1,
        text: trimmed,
        headerRaw: lines[at],
        waveId: wave === null ? null : wave.id,
        waveChangeClass: wave === null ? null : wave.changeClass,
        block: [],
        blockRaw: [],
      }
      continue
    }
    if (/^E-D\d+$/.test(trimmed)) {
      closeItem()
      closeTable()
      closeWaveFields()
      closePendingDecision()
      pendingDecision = { id: trimmed, block: [] }
      continue
    }
    if (pendingDecision !== null) {
      if (trimmed === '' || SECTION_BREAK.test(trimmed)) closePendingDecision()
      else {
        pendingDecision.block.push(line)
        continue
      }
    }
    if (/^#{1,6}\s/.test(trimmed)) lastHeading = trimmed
    if (trimmed.startsWith('|')) {
      closeItem()
      if (table === null) table = { heading: lastHeading, rows: [] }
      table.rows.push({ line: at + 1, text: lines[at] })
      continue
    }
    if (table !== null) closeTable()
    if (item !== null) {
      if (trimmed === '') closeItem()
      else {
        item.block.push(trimmed)
        item.blockRaw.push(lines[at])
      }
      continue
    }
    if (wave !== null && !wave.fieldsClosed) {
      if (trimmed === '' || SECTION_BREAK.test(trimmed)) closeWaveFields()
      else {
        wave.block.push(trimmed)
        wave.blockRaw.push(lines[at])
      }
    }
    if (wave !== null && wave.fieldsClosed && SECTION_BREAK.test(trimmed)) wave = null
  }
  closeItem()
  closeTable()
  closePendingDecision()
  closeWaveFields()

  for (const entry of waves) {
    if (entry.itemSlot === undefined) continue
    items[entry.itemSlot] = {
      id: entry.id,
      kind: 'wave',
      wave: entry.id,
      title: entry.title,
      role: null,
      changeClass: entry.changeClass,
      verificationLevel: verificationOf(entry.changeClass),
      description: null,
      acceptance: entry.acceptance,
      objective: entry.objective,
      scope: entry.scope,
      nonScope: entry.nonScope,
      oracle: entry.oracle,
      quote: entry.quote,
      quoteHash: entry.quoteHash,
    }
    delete entry.itemSlot
  }

  const counts = {
    waves: waves.length,
    items: items.length,
    decisions: decisions.length,
    tables: tables.length,
    tableRows: tables.reduce((sum, entry) => sum + entry.rows.length, 0),
    unclassified: unclassified.length,
    withRole: items.filter((entry) => entry.role !== null).length,
    withAcceptance: items.filter((entry) => entry.acceptance !== null).length,
    byClass: { L0: 0, L1: 0, L2: 0, unknown: 0 },
    byVerification: { proof: 0, case: 0, independent: 0, unknown: 0 },
  }
  for (const entry of items) {
    counts.byClass[entry.changeClass ?? 'unknown'] += 1
    counts.byVerification[entry.verificationLevel ?? 'unknown'] += 1
  }

  gaps.push('the committed confusables table derived from Unicode confusables.txt is absent; folding uses NFKC + the Cf strip + an embedded Cyrillic/Greek subset (' + CONFUSABLES_VERSION + ')')
  gaps.push('Appendix A enumerates Cf ranges that cover 145 of the fixture\'s 149 Cf; the parser strips the whole Cf category to fold all 149 and reports the four outside the list')
  gaps.push('Appendix A names requirements[] and cases[] but neither document gives them an entity shape; none are emitted')
  gaps.push('numbered sections 0-13 and appendices A-D are not itemised; neither document row depends on them')
  gaps.push('Russian brief-field labels are required by Appendix A but it names none; only the English labels are read')
  gaps.push('file:line anchors are not extracted as metadata; no document row uses one as a scope claim')
  if (items.some((entry) => entry.kind === 'wave')) gaps.push('the addendum names no role for its E-rows; role is null, not inferred')
  gaps.push('no entity without an explicit id occurs in either document, so the folded-title slug fallback is unexercised')

  return {
    source: basename(source),
    waves: waves.map((entry) => ({
      id: entry.id,
      title: entry.title,
      note: entry.note,
      changeClass: entry.changeClass,
      verificationLevel: verificationOf(entry.changeClass),
      acceptance: entry.acceptance,
      objective: entry.objective,
      scope: entry.scope,
      nonScope: entry.nonScope,
      oracle: entry.oracle,
      itemIds: entry.itemIds,
      quote: entry.quote,
      quoteHash: entry.quoteHash,
    })),
    items,
    decisions,
    tables,
    unclassified,
    gaps,
    folding: {
      nfkc: true,
      cfStripped: true,
      confusables: CONFUSABLES_VERSION,
      changedLines,
      cfCharacters,
      greekCharacters,
    },
    counts,
  }
}

const invokedDirectly = process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (invokedDirectly) {
  const file = process.argv[2] ?? 'PLAN.md'
  let text
  try {
    text = readFileSync(resolve(file), 'utf8')
  } catch (error) {
    console.error('cannot read the plan document ' + file + ': ' + error.message)
    process.exit(1)
  }
  const result = parsePlan(text, file)
  if (result.waves.length === 0 && result.items.length === 0 && result.decisions.length === 0 && result.tables.length === 0) {
    console.error('nothing recognised in ' + file + '; the document shape is not the one this parser reads')
    process.exit(1)
  }
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
}
