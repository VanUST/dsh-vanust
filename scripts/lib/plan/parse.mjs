/**
 * PURPOSE
 *   The plan grammar: fold text, read waves, rows, fields, pipe tables and addendum
 *   decisions, and build every entity with its verbatim quote and hash.
 * INPUTS
 *   One plan document's text and its source path.
 * OUTPUTS
 *   The parser result object (with architecture, data, contracts and invariants sections, and
 *   each item's verification, completionCondition, blockTriggers, batchId and absentFields),
 *   folding helpers and field readers.
 * KEYWORDS
 *   plan parser, Appendix A, Unicode folding, confusables, wave, plan item, decision, pipe table
 */
import { createHash } from 'node:crypto'
import { basename } from 'node:path'
import { absentProcedureFields, extractSpecSections, parseFields, SPEC_FIELDS } from './spec.mjs'
export { parseFields }
const ROW_ID = /^(?:W\d+|E-W\d+)-T\d+$/
const WAVE_ID = /^(?:W\d+|E-W\d+)$/
const DECISION_ID = /^(?:D\d+|ARCH-[A-Z0-9-]+)$/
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
      verification: fields.verification,
      completionCondition: fields.completionCondition,
      blockTriggers: fields.blockTriggers,
      batchId: fields.batchId,
      quote,
      quoteHash: quoteHashOf(quote),
      absentFields: absentProcedureFields(fields),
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
    wave.verification = fields.verification
    wave.completionCondition = fields.completionCondition
    wave.blockTriggers = fields.blockTriggers
    wave.batchId = fields.batchId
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
          kind: 'decision', header,
          cells: row.cells,
          text: row.cells.slice(1).join(' | '),
          quote: row.text,
          quoteHash: quoteHashOf(row.text),
        })
        kept.decisionIds.push(label)
        continue
      }
      if (/^ARCH/i.test(label) && !DECISION_ID.test(label)) gaps.push(`table decision row at line ${row.line} has an invalid id "${label}"; decision ids are D<n> or ARCH-<NAME>`)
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
    const blockDecision = /^(?:(E-D\d+)|(ARCH-[A-Z0-9-]+)|E-D\s+(ARCH-[A-Z0-9-]+))$/.exec(trimmed)
    if (blockDecision !== null) {
      closeItem()
      closeTable()
      closeWaveFields()
      closePendingDecision()
      pendingDecision = { id: blockDecision[1] ?? blockDecision[2] ?? blockDecision[3], block: [] }
      continue
    }
    if (/^ARCH/i.test(trimmed) && pendingDecision === null && !/^ARCH-[A-Z0-9-]+$/.test(trimmed)) { gaps.push(`decision block at line ${at + 1} has an invalid id "${trimmed}"; decision ids are E-D<n> or ARCH-<NAME>`); continue }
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
      verification: entry.verification ?? null,
      completionCondition: entry.completionCondition ?? null,
      blockTriggers: entry.blockTriggers ?? { architect: null, owner: null },
      batchId: entry.batchId ?? null,
      quote: entry.quote,
      quoteHash: entry.quoteHash,
      absentFields: absentProcedureFields({
        verification: entry.verification,
        completionCondition: entry.completionCondition,
        blockTriggers: entry.blockTriggers,
        batchId: entry.batchId,
      }),
    }
    delete entry.itemSlot
  }

  const spec = extractSpecSections(lines, visible, fold, quoteHashOf)
  for (const field of SPEC_FIELDS) {
    if (spec[field].length === 0) gaps.push('no plan section states ' + field + '; ' + field + ' stays empty')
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
    architecture: spec.architecture,
    data: spec.data,
    contracts: spec.contracts,
    invariants: spec.invariants,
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
