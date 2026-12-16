/**
 * PURPOSE
 *   Read the document-level SPEC fields (architecture, data, contracts, invariants) from the
 *   plan's own headings and the procedure fields an item declares: verification, completion
 *   condition, block triggers (architect and owner) and batch id.
 * INPUTS
 *   Plan source lines and visible lines (fenced code blanked); an item's field text.
 * OUTPUTS
 *   parseFields result, parsed block triggers, absent field names and sections per SPEC field.
 *   A section carries its heading, text, verbatim quote and quote hash; an absent section is [].
 *   An absent procedure field is null and named by absentProcedureFields, never guessed.
 * KEYWORDS
 *   plan parser, architecture, data, contracts, invariants, verification, completion, batch
 */
export const SPEC_FIELDS = ['architecture', 'data', 'contracts', 'invariants']

const FIELD_LABEL = /(Objective|Non-scope|Scope|Accept|Oracle|Verification|Completion condition|Completion|Block triggers|Ask architect|Architect question|Ask owner|Owner question|Batch id|Batch):\s*/g

/** Split a Block triggers value into its architect and owner triggers; unattributed text stays null. */
export function parseBlockTriggers(text) {
  const triggers = { architect: null, owner: null }
  if (!text) return triggers
  for (const part of String(text).split(/\s*;\s*/)) {
    const match = part.match(/^(architect|owner)\b\s*(?:[:—–-]\s*)?(.*)$/i)
    if (match === null) continue
    const value = match[2].trim()
    if (value !== '') triggers[match[1].toLowerCase()] = value
  }
  return triggers
}

/** Split a field text into description and the labelled values; whitespace is folded. */
export function parseFields(text) {
  const fields = {
    description: '',
    objective: null,
    scope: null,
    nonScope: null,
    acceptance: null,
    oracle: null,
    verification: null,
    completionCondition: null,
    blockTriggers: { architect: null, owner: null },
    batchId: null,
  }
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
    else if (label === 'Verification') fields.verification = value || null
    else if (label === 'Completion condition' || label === 'Completion') fields.completionCondition = value || null
    else if (label === 'Block triggers') {
      const triggers = parseBlockTriggers(value)
      if (triggers.architect !== null) fields.blockTriggers.architect = triggers.architect
      if (triggers.owner !== null) fields.blockTriggers.owner = triggers.owner
    } else if (label === 'Ask architect' || label === 'Architect question') fields.blockTriggers.architect = value || null
    else if (label === 'Ask owner' || label === 'Owner question') fields.blockTriggers.owner = value || null
    else if (label === 'Batch id' || label === 'Batch') fields.batchId = value || null
  }
  if (accepts.length > 0) fields.acceptance = accepts.join(' ')
  return fields
}

/** Names of the procedure fields an item does not state; each stays null in the item. */
export function absentProcedureFields(item) {
  const absent = []
  if (!item.verification) absent.push('verification')
  if (!item.completionCondition) absent.push('completionCondition')
  if (!item.blockTriggers || !item.blockTriggers.architect) absent.push('blockTriggers.architect')
  if (!item.blockTriggers || !item.blockTriggers.owner) absent.push('blockTriggers.owner')
  if (!item.batchId) absent.push('batchId')
  return absent
}

/** The SPEC field named by a heading, or null; the part before a colon decides. */
function fieldOfHeading(line, fold, russian) {
  const folded = fold(line).toLowerCase().replace(/^#+\s*/, '').replace(/^\d+(?:\.\d+)*\.?\s*/, '')
  const lead = folded.split(/[:—–]/)[0]
  if (lead === '') return null
  const english = [
    ['architecture', /(?:^|[^a-z])architectures?(?:[^a-z]|$)/],
    ['data', /(?:^|[^a-z])data(?:[^a-z]|$)/],
    ['contracts', /(?:^|[^a-z])contracts?(?:[^a-z]|$)/],
    ['invariants', /(?:^|[^a-z])invariants?(?:[^a-z]|$)/],
  ]
  for (const [field, pattern] of english) if (pattern.test(lead)) return field
  for (const [field, stem] of russian) if (lead.includes(stem)) return field
  return null
}

/** All sections named by the four SPEC field headings, each with its verbatim quote and hash. */
export function extractSpecSections(lines, visible, fold, quoteHashOf) {
  const sections = { architecture: [], data: [], contracts: [], invariants: [] }
  const russian = [
    ['architecture', fold('архитектур').toLowerCase()],
    ['data', fold('данны').toLowerCase()],
    ['contracts', fold('контракт').toLowerCase()],
    ['invariants', fold('инвариант').toLowerCase()],
  ]
  const headings = []
  for (let at = 0; at < visible.length; at += 1) {
    const match = visible[at].match(/^(#{1,6})\s+(.*)$/)
    if (match !== null) headings.push({ at, level: match[1].length })
  }
  for (let index = 0; index < headings.length; index += 1) {
    const heading = headings[index]
    const field = fieldOfHeading(visible[heading.at], fold, russian)
    if (field === null) continue
    let end = lines.length
    for (let next = index + 1; next < headings.length; next += 1) {
      if (headings[next].level <= heading.level) {
        end = headings[next].at
        break
      }
    }
    const quote = lines.slice(heading.at, end).join('\n')
    sections[field].push({
      heading: lines[heading.at].trim(),
      level: heading.level,
      text: visible.slice(heading.at + 1, end).join('\n').trim(),
      quote,
      quoteHash: quoteHashOf(quote),
    })
  }
  return sections
}
