/**
 * PURPOSE
 *   Turn one pasted plan-format document into entity values for document intake: plan items,
 *   requirements, cases and decisions, each with a stable id and its own verbatim text.
 * INPUTS
 *   One markdown document's text.
 * OUTPUTS
 *   {items, requirements, cases, decisions, unrecognized}; entities carry id, raw and quoteHash
 *   plus their fields; no path, document hash, line or span is carried.
 * KEYWORDS
 *   document intake, plan parser, fold, slug, requirement, case, decision, unrecognized
 */
import { parsePlan, fold, slugOf, quoteHashOf } from './parse.mjs'

const ENTITY_HEADING = /^#{1,6}\s+(Requirement|Case|Decision|Item|Plan item|Требование|Кейс|Решение|Пункт плана)\b\s*[:—–-]?\s*(.*)$/iu
const ENTITY_BULLET = /^\s*[-*]\s+(Requirement|Case|Decision|Item|Plan item|Требование|Кейс|Решение|Пункт плана)\b\s*[:—–-]?\s*(.*)$/iu
const FIELD_LINE = /^\s*(?:[-*]\s+)?([\p{L}][\p{L}0-9 _-]*)\s*:\s*(.*)$/u
const ARRAY_FIELDS = new Set(['acceptance', 'steps', 'alternatives', 'requirementids', 'criteria', 'tags', 'surfacefiles', 'coveredcriterionids', 'requirements', 'stopreasons', 'caseids', 'taskids', 'links'])

function kindOf(word) {
  const key = fold(word).toLowerCase()
  if (key === 'requirement' || key === 'требование') return 'requirement'
  if (key === 'case' || key === 'кейс') return 'case'
  if (key === 'decision' || key === 'решение') return 'decision'
  return 'item'
}

function normalizeKey(value) {
  return fold(String(value ?? '')).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

function cleanCell(value) {
  return String(value ?? '').replace(/\*\*/g, '').replace(/^[\s`"'*]+|[\s`"'*]+$/g, '').trim()
}

function cleanId(value) {
  const text = cleanCell(value)
  return text.replace(/^(?:id\s*[:=]\s*)/i, '').trim()
}

function listOf(value) {
  if (Array.isArray(value)) return value.map((entry) => String(entry).trim()).filter((entry) => entry !== '')
  const text = String(value ?? '').trim()
  if (text === '') return []
  if ((text.startsWith('[') && text.endsWith(']')) || (text.startsWith('"') && text.endsWith('"'))) {
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed.map((entry) => String(entry).trim()).filter((entry) => entry !== '')
      if (typeof parsed === 'string') return [parsed.trim()]
    } catch {
      // Not JSON: fall through to the plain text split.
    }
  }
  return text.split(/\s*;\s*|\n+/).map((entry) => entry.replace(/^[-*]\s*/, '').trim()).filter((entry) => entry !== '')
}

function boolOf(value) {
  if (value === true || value === false) return value
  return /^(?:true|yes|1|да)$/i.test(String(value ?? '').trim())
}

function slugFor(title) {
  return slugOf(String(title ?? ''))
}

function headingBefore(lines, lineNumber) {
  for (let at = Math.min(lineNumber - 1, lines.length) - 1; at >= 0; at -= 1) {
    const line = lines[at].trim()
    if (/^#{1,6}\s/.test(line)) return line
  }
  return ''
}

function fieldMap(entries) {
  const map = new Map()
  for (const [key, value] of entries) {
    const normalized = normalizeKey(key)
    if (normalized === '') continue
    const canonical = ({
      id: 'id', identifier: 'id',
      title: 'title', name: 'title', heading: 'title', путь: 'title', сценарий: 'title', название: 'title', заголовок: 'title',
      text: 'text', statement: 'text', description: 'text', текст: 'text',
      capability: 'capability', capabilitystatement: 'capability', возможность: 'capability',
      acceptance: 'acceptance', accept: 'acceptance', criteria: 'acceptance', criterion: 'acceptance',
      acceptancecriteria: 'acceptance', namedcheck: 'acceptance', checks: 'acceptance', критерии: 'acceptance', критерий: 'acceptance',
      kind: 'kind', type: 'kind', тип: 'kind',
      decision: 'decision', choice: 'decision', решение: 'decision',
      rationale: 'rationale', why: 'rationale', обоснование: 'rationale',
      alternatives: 'alternatives', альтернативы: 'alternatives',
      requirement: 'requirement', requirementtext: 'requirement', требование: 'requirement',
      requirementids: 'requirementids', requirements: 'requirementids', requirementid: 'requirementids', reqids: 'requirementids',
      reqid: 'reqid', req: 'reqid',
      expected: 'expected', expectation: 'expected', expectedoutcome: 'expected', observation: 'expected', наблюдение: 'expected', ожидание: 'expected', ожидаемыйрезультат: 'expected',
      steps: 'steps', procedure: 'steps', шаги: 'steps',
      reason: 'reason', причина: 'reason',
      testpath: 'testpath', testfile: 'testpath', файлтеста: 'testpath',
      runcommand: 'runcommand', command: 'runcommand', команда: 'runcommand',
      automated: 'automated', auto: 'automated', автоматический: 'automated',
      source: 'source', origin: 'source', источник: 'source',
      status: 'status', статус: 'status',
      tags: 'tags', теги: 'tags',
      fixture: 'fixture',
      oracle: 'oracle',
      linkedtaskid: 'linkedtaskid',
      authorrole: 'authorrole',
      purpose: 'purpose',
      newrequirementwhy: 'newrequirementwhy',
      wave: 'wave',
      role: 'role',
      changeclass: 'changeclass', class: 'changeclass',
      objective: 'objective',
      scope: 'scope',
      nonscope: 'nonscope',
      surfaces: 'surfacefiles', surfacefiles: 'surfacefiles',
      coveredcriterionids: 'coveredcriterionids',
      order: 'order', порядок: 'order',
      verification: 'verification', verificationlevel: 'verification', уровеньпроверки: 'verification',
      completioncondition: 'completioncondition', completion: 'completioncondition', donewhen: 'completioncondition', условиезавершения: 'completioncondition',
      stopreasons: 'stopreasons', stopreason: 'stopreasons', blocktriggers: 'stopreasons', причиныостановки: 'stopreasons',
      batchid: 'batchid', batch: 'batchid', пакет: 'batchid',
      caseids: 'caseids', cases: 'caseids', кейсы: 'caseids',
      taskids: 'taskids', tasks: 'taskids', задачи: 'taskids',
      links: 'links', связи: 'links',
      body: 'text', тело: 'text',
    })[normalized]
    if (canonical === undefined) continue
    if (Array.isArray(value)) { map.set(canonical, value); continue }
    if (map.has(canonical)) {
      const current = map.get(canonical)
      if (ARRAY_FIELDS.has(canonical)) map.set(canonical, [...listOf(current), ...listOf(value)])
      else map.set(canonical, String(value).trim() === '' ? current : String(value).trim())
    } else {
      map.set(canonical, ARRAY_FIELDS.has(canonical) ? listOf(value) : String(value).trim())
    }
  }
  return map
}

function linksOf(map) {
  const links = []
  const add = (kind, value) => {
    const id = String(value ?? '').trim()
    if (id === '' || links.some((link) => link.kind === kind && link.id === id)) return
    links.push({ kind, id })
  }
  for (const value of listOf(map.get('requirementids') ?? [])) add('req', value)
  if (String(map.get('reqid') ?? '').trim() !== '') add('req', map.get('reqid'))
  for (const value of listOf(map.get('caseids') ?? [])) add('case', value)
  for (const value of listOf(map.get('taskids') ?? [])) add('task', value)
  for (const entry of listOf(map.get('links') ?? [])) {
    const match = String(entry).match(/^(req|requirement|test|case|task)\s*[:=]\s*(.+)$/i)
    if (match !== null) {
      const word = match[1].toLowerCase()
      add(word === 'requirement' || word === 'req' ? 'req' : word === 'task' ? 'task' : word === 'case' ? 'case' : 'test', match[2])
      continue
    }
    if (/^REQ-\d+$/.test(entry)) add('req', entry)
    else if (/^TEST-\d+$/.test(entry)) add('test', entry)
    else if (/^TASK-\d+$/.test(entry)) add('task', entry)
    else add('req', entry)
  }
  return links
}

function entityFromFields(kind, map, raw, quoteHash, fallbackTitle = '') {
  let title = String(map.get('title') ?? fallbackTitle ?? '').trim()
  let explicitId = cleanId(map.get('id') ?? '')
  if (kind === 'decision' && explicitId === '') {
    const match = title.match(/^(ARCH-[A-Z0-9-]+)(?:\s*[:—–-]\s*([\s\S]*))?$/)
    if (match !== null) {
      explicitId = match[1]
      if (match[2] !== undefined && match[2].trim() !== '') {
        title = match[2].trim()
        map.set('title', title)
        if (String(map.get('text') ?? '').trim() === '') map.set('text', title)
      }
    }
  }
  const text = String(map.get('text') ?? map.get('requirement') ?? '').trim()
  const capability = String(map.get('capability') ?? '').trim()
  const decision = String(map.get('decision') ?? '').trim()
  const base = kind === 'requirement' ? (title || text || capability)
    : kind === 'case' ? (title || text || String(map.get('requirement') ?? ''))
      : kind === 'decision' ? (title || decision || text)
        : (title || text)
  const id = explicitId || slugFor(base)
  if (id === '') return { ok: false }
  if (kind === 'decision' && explicitId !== '') {
    if (/^ARCH/i.test(explicitId) && !/^ARCH-[A-Z0-9-]+$/.test(explicitId)) return { ok: false, reason: `decision id "${explicitId}" is invalid; use ARCH-<NAME> where NAME is uppercase letters, digits and hyphens` }
    if (/^E-D/i.test(explicitId) && !/^E-D\d+$/.test(explicitId)) return { ok: false, reason: `decision id "${explicitId}" is invalid; use E-D<n> or ARCH-<NAME>` }
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(explicitId)) return { ok: false, reason: `decision id "${explicitId}" is not a valid identifier` }
  }
  const quoteHashValue = quoteHash ?? quoteHashOf(raw)
  if (kind === 'requirement') {
    const acceptance = listOf(map.get('acceptance') ?? [])
    const body = text || capability || title
    return { ok: true, entity: {
      id, kind: String(map.get('kind') ?? 'FR').trim().toUpperCase() || 'FR',
      title: title || body, text: body, capability, acceptance,
      ...(String(map.get('newrequirementwhy') ?? '').trim() === '' ? {} : { newRequirementWhy: String(map.get('newrequirementwhy')).trim() }),
      raw, quoteHash: quoteHashValue,
    } }
  }
  if (kind === 'case') {
    const body = String(map.get('requirement') ?? text ?? title).trim() || title
    return { ok: true, entity: {
      id, title: title || body, requirement: body,
      expected: String(map.get('expected') ?? '').trim() || body,
      steps: listOf(map.get('steps') ?? []),
      kind: ['regression', 'scenario'].includes(String(map.get('kind') ?? '').trim().toLowerCase()) ? String(map.get('kind')).trim().toLowerCase() : 'regression',
      source: String(map.get('source') ?? 'human').trim() || 'human',
      ...(String(map.get('reason') ?? '').trim() === '' ? {} : { reason: String(map.get('reason')).trim() }),
      ...(String(map.get('testpath') ?? '').trim() === '' ? {} : { testPath: String(map.get('testpath')).trim() }),
      ...(String(map.get('runcommand') ?? '').trim() === '' ? {} : { runCommand: String(map.get('runcommand')).trim() }),
      ...(map.has('automated') ? { automated: boolOf(map.get('automated')) } : {}),
      ...(String(map.get('reqid') ?? '').trim() === '' ? {} : { reqId: String(map.get('reqid')).trim() }),
      ...(String(map.get('authorrole') ?? '').trim() === '' ? {} : { authorRole: String(map.get('authorrole')).trim() }),
      ...(String(map.get('oracle') ?? '').trim() === '' ? {} : { oracle: String(map.get('oracle')).trim() }),
      ...(listOf(map.get('tags') ?? []).length === 0 ? {} : { tags: listOf(map.get('tags')) }),
      raw, quoteHash: quoteHashValue,
    } }
  }
  if (kind === 'decision') {
    return { ok: true, entity: {
      id, decision: decision || text || title, text: decision || text || title,
      rationale: String(map.get('rationale') ?? '').trim(),
      alternatives: listOf(map.get('alternatives') ?? []),
      requirementIds: listOf(map.get('requirementids') ?? map.get('requirement') ?? []),
      raw, quoteHash: quoteHashValue,
    } }
  }
  const orderText = String(map.get('order') ?? '').trim()
  const statusText = String(map.get('status') ?? '').trim().toLowerCase()
  const body = text || title || ''
  return { ok: true, entity: {
    id, title: title || text || 'Item', role: String(map.get('role') ?? '').trim() || null,
    wave: String(map.get('wave') ?? '').trim() || null,
    changeClass: String(map.get('changeclass') ?? '').trim() || null,
    description: text || title || null,
    body,
    order: /^\d+$/.test(orderText) ? Number(orderText) : null,
    status: ['proposed', 'approved', 'rejected'].includes(statusText) ? statusText : null,
    verification: String(map.get('verification') ?? '').trim() || null,
    completionCondition: String(map.get('completioncondition') ?? '').trim() || null,
    stopReasons: listOf(map.get('stopreasons') ?? []),
    batchId: String(map.get('batchid') ?? '').trim() || null,
    requirementIds: listOf(map.get('requirementids') ?? []),
    caseIds: listOf(map.get('caseids') ?? []),
    taskIds: listOf(map.get('taskids') ?? []),
    ...(map.has('links') || map.has('requirementids') || map.has('reqid') || map.has('caseids') || map.has('taskids') ? { links: linksOf(map) } : {}),
    ...(listOf(map.get('acceptance') ?? []).length === 0 ? {} : { acceptance: listOf(map.get('acceptance')) }),
    raw, quoteHash: quoteHashValue,
  } }
}

function tableEntities(base, lines, pushUnrecognized) {
  const found = { requirements: [], cases: [], decisions: [] }
  for (const table of base.tables) {
    if (!Array.isArray(table.header) || table.header.length === 0) continue
    const keys = table.header.map(normalizeKey)
    const heading = String(table.heading ?? '')
    const foldedHeading = fold(heading).toLowerCase()
    const has = (pattern) => keys.some((key) => pattern.test(key))
    let entityKind = null
    if (has(/capability|namedcheck|acceptance|acceptancetext|acceptancecriteria|критери/)) entityKind = 'requirements'
    else if (has(/expected|steps|testpath|runcommand|caseid|наблюдение|ожидание/) || /cases?|кейс|при[её]мочн/.test(foldedHeading)) entityKind = 'cases'
    else if (has(/decision|recommendation|рекомендац|вопрос|решение/)) entityKind = 'decisions'
    else if (/requirements?|требовани/.test(foldedHeading) && has(/^(?:id|#|title|name|text|requirement|требование)$/)) entityKind = 'requirements'
    if (entityKind === null) continue
    const idIndex = keys.findIndex((key) => ['id', '#', 'reqid', 'caseid', 'код'].includes(key))
    for (const row of table.rows) {
      const cells = Array.isArray(row.cells) ? row.cells : []
      const raw = row.quote ?? ''
      const quoteHash = row.quoteHash ?? quoteHashOf(raw)
      const entries = []
      for (let at = 0; at < keys.length; at += 1) {
        const value = cells[at] ?? ''
        if (at === idIndex) continue
        if (value.trim() === '') continue
        entries.push([table.header[at], value])
      }
      const idValue = cleanId(cells[idIndex >= 0 ? idIndex : 0] ?? '')
      if (idValue !== '') entries.push(['id', idValue])
      const map = fieldMap(entries)
      const firstText = cells.map((cell, at) => at === (idIndex >= 0 ? idIndex : 0) ? '' : cleanCell(cell)).find((cell) => cell !== '') ?? ''
      if (entityKind === 'requirements') {
        const capability = String(map.get('capability') ?? '').trim()
        const text = String(map.get('text') ?? '').trim()
        const title = String(map.get('title') ?? '').trim()
        if (!map.has('title') && (text !== '' || capability !== '')) map.set('title', text || capability)
        if (!map.has('text')) map.set('text', capability || text || title || firstText)
        if (!map.has('capability') && map.has('capability')) map.set('capability', capability)
      }
      if (entityKind === 'cases') {
        if (!map.has('title')) map.set('title', firstText)
        if (!map.has('requirement')) map.set('requirement', String(map.get('title') ?? firstText))
      }
      if (entityKind === 'decisions') {
        if (!map.has('decision')) {
          const decisionValue = firstText || String(map.get('title') ?? '')
          if (decisionValue !== '') map.set('decision', decisionValue)
        }
      }
      const built = entityFromFields(entityKind === 'requirements' ? 'requirement' : entityKind === 'cases' ? 'case' : 'decision', map, raw, quoteHash)
      if (!built.ok) {
        pushUnrecognized({ heading, reason: built.reason ?? 'table row has no id and no folded title to derive one', raw })
        continue
      }
      found[entityKind].push(built.entity)
    }
    for (const line of table.irregularRows ?? []) {
      pushUnrecognized({ heading, reason: 'table row does not match the header width; it was not guessed into an entity', raw: lines[line - 1] ?? '' })
    }
  }
  return found
}

function blockEntities(text, base, pushUnrecognized) {
  const lines = String(text).split(/\r?\n/)
  const visible = []
  let fenced = false
  for (let at = 0; at < lines.length; at += 1) {
    const trimmed = lines[at].trim()
    if (/^(?:```|~~~)/.test(trimmed)) { fenced = !fenced; visible[at] = ''; continue }
    visible[at] = fenced ? '' : lines[at]
  }
  const headings = []
  for (let at = 0; at < visible.length; at += 1) if (/^#{1,6}\s+/.test(visible[at].trim())) headings.push(at)
  const found = { items: [], requirements: [], cases: [], decisions: [] }
  const parseBlock = (kind, headingLine, content, raw) => {
    const entries = []
    const prose = []
    let lastArrayKey = null
    for (const line of content) {
      const trimmed = line.trim()
      if (trimmed === '') continue
      const field = trimmed.match(FIELD_LINE)
      if (field !== null) {
        const key = normalizeKey(field[1])
        entries.push([field[1], field[2].trim()])
        lastArrayKey = ARRAY_FIELDS.has(({ acceptance: 'acceptance', шаги: 'steps', steps: 'steps', alternatives: 'alternatives', альтернативы: 'alternatives', requirementids: 'requirementids', requirements: 'requirementids', tags: 'tags', stopreasons: 'stopreasons', stopreason: 'stopreasons' })[key] ?? '') ? key : null
        continue
      }
      if (lastArrayKey !== null && /^[-*]\s+/.test(trimmed)) {
        entries.push([lastArrayKey, trimmed.replace(/^[-*]\s+/, '')])
        continue
      }
      prose.push(trimmed)
    }
    const map = fieldMap(entries)
    if (map.size === 0) {
      pushUnrecognized({ heading: headingLine, reason: 'no id, title or recognised field; the block was not guessed into an entity', raw })
      return
    }
    if (prose.length > 0 && !map.has('text') && !map.has('title')) map.set('text', prose.join(' '))
    const built = entityFromFields(kind, map, raw, quoteHashOf(raw), '')
    if (!built.ok) {
      pushUnrecognized({ heading: headingLine, reason: built.reason ?? 'no id or folded-title slug; the block was not guessed into an entity', raw })
      return
    }
    const bucket = kind === 'requirement' ? 'requirements' : kind === 'case' ? 'cases' : kind === 'decision' ? 'decisions' : 'items'
    found[bucket].push(built.entity)
  }
  for (const at of headings) {
    const headingLine = visible[at].trim()
    const match = headingLine.match(ENTITY_HEADING)
    if (match === null) continue
    const kind = kindOf(match[1])
    const rest = match[2].trim()
    let title = rest
    let idHint = ''
    const hint = rest.match(/^([A-Za-zА-Яа-я][\w.-]*\d[\w.-]*)\s*[:—–-]\s*(.+)$/u)
    if (hint !== null) { idHint = hint[1]; title = hint[2].trim() }
    let end = lines.length
    for (const next of headings) if (next > at) { end = next; break }
    const raw = lines.slice(at, end).join('\n').replace(/\s+$/, '')
    const content = [idHint === '' ? '' : 'id: ' + idHint, title === '' ? '' : 'title: ' + title, ...lines.slice(at + 1, end)].filter((line) => line !== '')
    parseBlock(kind, headingLine, content, raw)
  }
  for (let at = 0; at < visible.length; at += 1) {
    const line = visible[at]
    const match = line.match(ENTITY_BULLET)
    if (match === null) continue
    const rawLines = [line]
    const rest = match[2].trim()
    let title = rest
    let idHint = ''
    const hint = rest.match(/^([A-Za-zА-Яа-я][\w.-]*\d[\w.-]*)\s*[:—–-]\s*(.+)$/u)
    if (hint !== null) { idHint = hint[1]; title = hint[2].trim() }
    const content = [idHint === '' ? '' : 'id: ' + idHint, title === '' ? '' : 'title: ' + title]
    for (let next = at + 1; next < visible.length; next += 1) {
      const trimmed = visible[next].trim()
      if (trimmed === '' || /^#{1,6}\s/.test(trimmed) || ENTITY_BULLET.test(visible[next]) || /^\s*[-*]\s+/.test(visible[next]) && !/^\s+/.test(visible[next])) break
      rawLines.push(visible[next])
      content.push(visible[next])
    }
    parseBlock(kindOf(match[1]), line.trim(), content.filter((entry) => entry !== ''), rawLines.join('\n'))
  }
  return found
}

/** Stable initiative named in the document header, or ''. Not persisted as an entity field. */
export function documentInitiative(text) {
  const match = String(text ?? '').match(/\*{0,2}Initiative\*{0,2}\s*:\s*\*{0,2}\s*`?([a-z0-9][a-z0-9-]{0,63})`?/i)
  return match === null ? '' : match[1]
}

/** The document intake parse: the parser result plus the entity shapes Appendix A names. */
export function parseDocument(text) {
  const source = String(text ?? '')
  const base = parsePlan(source, 'PLAN.md')
  const lines = source.split(/\r?\n/)
  const unrecognized = []
  const pushUnrecognized = (entry) => {
    if (entry.heading === undefined || entry.reason === undefined) return
    unrecognized.push({ heading: String(entry.heading ?? ''), reason: String(entry.reason), raw: String(entry.raw ?? '') })
  }
  for (const row of base.unclassified) {
    pushUnrecognized({ heading: headingBefore(lines, row.line), reason: row.reason, raw: lines[row.line - 1] ?? row.text ?? '' })
  }
  const tables = tableEntities(base, lines, pushUnrecognized)
  const blocks = blockEntities(source, base, pushUnrecognized)
  const dedupe = (rows) => {
    const seen = new Set()
    const out = []
    for (const row of rows) {
      if (seen.has(row.id)) continue
      seen.add(row.id)
      out.push(row)
    }
    return out
  }
  const items = dedupe([
    ...base.items.map((item) => ({ ...item, raw: item.quote, body: item.body ?? item.description ?? '',
      stopReasons: Array.isArray(item.stopReasons) ? item.stopReasons : [item.blockTriggers?.architect, item.blockTriggers?.owner].filter((value) => typeof value === 'string' && value.trim() !== ''),
      ...(Array.isArray(item.links) ? { links: item.links } : {}),
    })),
    ...blocks.items,
  ])
  const decisions = dedupe([
    ...tables.decisions,
    ...blocks.decisions,
    ...base.decisions.map((decision) => {
      const entries = []
      const cells = Array.isArray(decision.cells) ? decision.cells : []
      if (Array.isArray(decision.header) && decision.header.length > 0) {
        for (let at = 1; at < cells.length; at += 1) {
          if (String(cells[at] ?? '').trim() !== '') entries.push([String(decision.header[at] ?? ''), cells[at]])
        }
      } else {
        for (const line of cells.slice(1)) {
          const match = String(line).match(/^\s*([\p{L}][\p{L}0-9 _-]*)\s*:\s*(.*)$/u)
          if (match !== null) entries.push([match[1], match[2]])
        }
      }
      const map = fieldMap(entries)
      const decisionText = String(map.get('decision') ?? map.get('text') ?? '').trim() || decision.text || ''
      return {
        id: decision.id, decision: decisionText, text: decisionText,
        rationale: String(map.get('rationale') ?? '').trim() || decision.recommendation || '',
        alternatives: listOf(map.get('alternatives') ?? []),
        requirementIds: listOf(map.get('requirementids') ?? map.get('requirement') ?? []),
        raw: decision.quote, quoteHash: decision.quoteHash,
      }
    }),
  ])
  return {
    items,
    requirements: dedupe([...tables.requirements, ...blocks.requirements]).map((entity) => ({ ...entity })),
    cases: dedupe([...tables.cases, ...blocks.cases]).map((entity) => ({ ...entity })),
    decisions,
    unrecognized,
  }
}
