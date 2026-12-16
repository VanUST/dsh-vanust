#!/usr/bin/env node
/**
 * PURPOSE
 *   The glossary in `docs/TERMINOLOGY.md` is the one source of the words a report uses (FR14) and,
 *   since ARCH-LANGUAGE-1, of the language rules for a record. This check reads the two registers
 *   of that dictionary: by default it proves the dictionary is whole, and with
 *   `--emit-language-rules` it prints the rules as JSON for the record lint. There is no second
 *   editable list to drift from the dictionary.
 *   WHAT IT CHECKS (no flag)
 *   1. both registers exist and every row of each is complete;
 *   2. no term is defined twice with the same definition, and no definition is empty;
 *   3. every table row of the file sits inside one of the two registers;
 *   4. each report-template term is defined here and still used in the root policy.
 *   WHAT IT PRINTS (--emit-language-rules)
 *   One JSON document built from the same rows and the same forbidden-substitute list:
 *   forbiddenSubstitutes             a substituted word -> what to say instead;
 *   internalNames                    an internal name, the fact it explains, when to use it;
 *   identifiersRequiringGlossaryRow  every identifier the dictionary explains.
 *   The record lint refuses a substituted word, and an internal name used without its fact.
 * INPUTS
 *   docs/TERMINOLOGY.md and the glossary registers; --emit-language-rules prints the rules JSON.
 * OUTPUTS
 *   Dictionary completeness problems or emitted language rules; exit 1 on a finding.
 * KEYWORDS
 *   glossary, terminology, language rules, dictionary, verify gate
 *
 * USAGE
 *   node scripts/check-glossary.mjs [--json]
 *   node scripts/check-glossary.mjs --emit-language-rules
 */
import { readFile } from 'node:fs/promises'
import { ROOT_POLICY } from '../plugins/orchestrator/lib/orch-policy.mjs'
import { join } from 'node:path'

const KIT = process.cwd()
export const TEMPLATE_TERMS = ['Итог', 'Цель', 'Изменения', 'Доказательства', 'Решения', 'Риски', 'Дальше']
const OWNER_REGISTER = '## Слова владельца'
const INTERNAL_REGISTER = '## Внутренние имена'
const FORBIDDEN_SECTION = '## Запрещённые заменители'

const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The lines after one "## " heading, up to the next one. */
function section(lines, heading) {
  const start = lines.findIndex((line) => line.trim() === heading)
  if (start < 0) return null
  const end = lines.findIndex((line, at) => at > start && /^##\s/.test(line))
  return lines.slice(start + 1, end < 0 ? lines.length : end)
}

/**
 * Data rows of every markdown table in the block, as arrays of cells. A repeated header
 * (each owner-word section has its own table) is skipped, not read as a term.
 */
function tableRows(lines) {
  const rows = []
  let header = null
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) continue
    const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim())
    if (cells.every((cell) => /^:?-{3,}:?$/.test(cell))) continue
    if (!header) {
      header = cells
      continue
    }
    if (cells.join('\u0000') === header.join('\u0000')) continue
    if (cells[0] === 'Слово' || cells[0] === 'Внутреннее имя') {
      header = cells
      continue
    }
    rows.push(cells)
  }
  return rows
}

/** Both registers, the problems that stop the dictionary being whole, and the forbidden list. */
function readGlossary(text) {
  const lines = text.split(/\r?\n/)
  const problems = []
  const ownerAt = lines.findIndex((line) => line.trim() === OWNER_REGISTER)
  const internalAt = lines.findIndex((line) => line.trim() === INTERNAL_REGISTER)
  if (ownerAt < 0) problems.push(`register missing: ${OWNER_REGISTER}`)
  if (internalAt < 0) problems.push(`register missing: ${INTERNAL_REGISTER}`)
  if (ownerAt >= 0 && internalAt >= 0 && internalAt < ownerAt) {
    problems.push(`register order: ${INTERNAL_REGISTER} must follow ${OWNER_REGISTER}`)
  }

  const ownerBlock = ownerAt >= 0 && internalAt > ownerAt ? lines.slice(ownerAt + 1, internalAt) : []
  const internalEnd = internalAt >= 0
    ? lines.findIndex((line, at) => at > internalAt && /^##\s/.test(line))
    : -1
  const internalBlock = internalAt >= 0
    ? lines.slice(internalAt + 1, internalEnd < 0 ? lines.length : internalEnd)
    : []

  const owner = tableRows(ownerBlock)
  const internal = tableRows(internalBlock)

  if (owner.length === 0) problems.push('first register has no word rows')
  if (internal.length === 0) problems.push('second register has no internal-name rows')

  for (const row of owner) {
    if (row.length !== 4) {
      problems.push(`owner-word row has ${row.length} cells instead of 4: ${row.join(' | ')}`)
      continue
    }
    if (!row[0]) problems.push('owner-word row has an empty word')
    if (!row[1]) problems.push(`owner word "${row[0]}" has an empty identifier`)
    if (!row[2]) problems.push(`owner word "${row[0]}" has an empty definition`)
    if (!row[3]) problems.push(`owner word "${row[0]}" has no human-facing wording`)
  }
  const seenWords = new Map()
  for (const row of owner) {
    if (row.length !== 4) continue
    const key = `${row[0]}\u0000${row[2]}`
    if (seenWords.has(key)) problems.push(`duplicate owner word with the same definition: "${row[0]}"`)
    seenWords.set(key, true)
  }

  const seenNames = new Set()
  for (const row of internal) {
    if (row.length !== 3) {
      problems.push(`internal-name row has ${row.length} cells instead of 3: ${row.join(' | ')}`)
      continue
    }
    const name = row[0].replace(/`/g, '')
    if (!name) problems.push('internal-name row has an empty name')
    if (!row[1]) problems.push(`internal name "${name}" explains no fact`)
    if (!row[2]) problems.push(`internal name "${name}" says no place to use it`)
    if (seenNames.has(name)) problems.push(`duplicate internal name: "${name}"`)
    seenNames.add(name)
  }

  const counted = tableRows(lines).length
  if (counted !== owner.length + internal.length) {
    problems.push(`${counted - owner.length - internal.length} table row(s) sit outside the two registers`)
  }

  const forbidden = forbiddenRules(section(lines, FORBIDDEN_SECTION) ?? [])
  if (forbidden.length === 0) problems.push(`no rules under ${FORBIDDEN_SECTION}`)

  return { owner, internal, forbidden, problems }
}

/** "«гейт» → «условие приёмки» или «проверка»" becomes one rule per forbidden word. */
function forbiddenRules(block) {
  const rules = []
  for (const line of block) {
    if (!line.trim().startsWith('- «')) continue
    const arrow = line.indexOf('→')
    if (arrow < 0) continue
    const left = line.slice(0, arrow)
    const right = line.slice(arrow + 1)
    let terms = [...left.matchAll(/«([^»]+)»/g)].map((match) => match[1])
    let says = [...right.matchAll(/«([^»]+)»/g)].map((match) => match[1])
    if (terms.length === 1 && terms[0].includes(' / ')) {
      terms = terms[0].split(' / ').map((term) => term.trim())
    }
    if (says.length === 1 && says[0].includes(' / ')) {
      says = says[0].split(' / ').map((say) => say.trim())
    }
    if (terms.length === 0 || says.length === 0) continue
    if (terms.length === says.length) {
      terms.forEach((term, at) => rules.push({ term, say: says[at] }))
    } else {
      const say = says.join('; ')
      terms.forEach((term) => rules.push({ term, say }))
    }
  }
  return rules
}

/** Every identifier the dictionary explains: a record may write one only because its row exists. */
function glossaryIdentifiers(text, internal) {
  const found = new Set()
  for (const match of text.matchAll(/`([^`]+)`/g)) {
    const token = match[1].trim()
    if (/^[A-Za-z_.<-][A-Za-z0-9_.\/<>\[\]-]*$/.test(token)) found.add(token)
  }
  for (const row of internal) found.add(row[0].replace(/`/g, ''))
  return [...found].sort()
}
async function main() {
  const glossary = await readFile(join(KIT, 'docs', 'TERMINOLOGY.md'), 'utf8')
  const { owner, internal, forbidden, problems } = readGlossary(glossary)
  if (process.argv.includes('--emit-language-rules')) {
    if (problems.length > 0) {
      console.error(`glossary check: cannot emit rules, the dictionary is broken: ${problems.join('; ')}`)
      process.exit(1)
    }
    const internalNames = internal.map((row) => ({
      name: row[0].replace(/`/g, ''),
      fact: row[1],
      when: row[2],
    }))
    const identifiers = glossaryIdentifiers(glossary, internal)
    const rules = {
      source: 'docs/TERMINOLOGY.md',
      registers: { ownerWords: owner.length, internalNames: internal.length },
      rules: {
        forbiddenSubstitutes: forbidden,
        internalNames,
        identifiersRequiringGlossaryRow: identifiers,
      },
      counts: {
        forbiddenSubstitutes: forbidden.length,
        internalNames: internalNames.length,
        identifiersRequiringGlossaryRow: identifiers.length,
        total: forbidden.length + internalNames.length + identifiers.length,
      },
    }
    console.log(JSON.stringify(rules, null, 2))
    process.exit(0)
  }
  const policy = ROOT_POLICY
  const missingInGlossary = []
  const missingInTemplate = []
  for (const term of TEMPLATE_TERMS) {
    const inGlossary = new RegExp(`(?<![\\p{L}])${escape(term)}(?![\\p{L}])`, 'iu').test(glossary)
    if (!inGlossary) missingInGlossary.push(term)
    if (!policy.includes(term)) missingInTemplate.push(term)
  }
  const ok = problems.length === 0 && missingInGlossary.length === 0 && missingInTemplate.length === 0
  const result = {
    ok,
    registers: { ownerWords: owner.length, internalNames: internal.length },
    terms: TEMPLATE_TERMS.length,
    problems,
    missingInGlossary,
    missingInTemplate,
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(result, null, 2))
  else {
    for (const problem of problems) console.error(`glossary check: ${problem}`)
    if (missingInGlossary.length > 0) console.error(`glossary check: undefined template terms: ${missingInGlossary.join(', ')} — define them in docs/TERMINOLOGY.md before using them`)
    if (missingInTemplate.length > 0) console.error(`glossary check: template terms missing from the root policy: ${missingInTemplate.join(', ')} — the template or the list is stale`)
    if (ok) console.log(`glossary ok (${owner.length} owner words, ${internal.length} internal names, ${forbidden.length} forbidden substitutes; ${TEMPLATE_TERMS.length} template terms defined and present in the root policy)`)
  }
  process.exit(ok ? 0 : 1)
}
main().catch((error) => {
  console.error(`glossary check: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
