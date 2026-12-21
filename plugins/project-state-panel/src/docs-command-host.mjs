/* The host-side /docs command: registration writes docs/INDEX.md; clipboard and overview delegate to the state service. */
import { statSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, normalize } from 'node:path'

const DOC_TYPES = ['справочник', 'решение', 'доменный', 'проекция', 'реестр', 'эфемерное']
const REGISTRY = 'docs/INDEX.md'
const DATE = /^\d{4}-\d{2}-\d{2}$/
const cell = (value) => String(value ?? '').trim().replace(/\r?\n/g, ' ').replace(/\|/g, '/')

function isHuman(invocation) {
  const origin = String(invocation?.origin ?? invocation?.agent?.origin ?? invocation?.agent?.session?.origin ?? invocation?.agent?.session?.header?.origin ?? invocation?.agent?.session?.summary?.origin ?? '').toLowerCase()
  if (origin === 'agent' || origin === 'subagent') return false
  if (Number(invocation?.agent?.session?.header?.delegationDepth) > 0) return false
  if (invocation?.agent?.session?.parentSession) return false
  return true
}

const refuse = (code, message) => ({ kind: 'error', text: 'docs: ' + code + '; ' + message })

/** Register one document row in docs/INDEX.md; the file must already exist. */
export function registerDocsCommand(ctx) {
  if (typeof ctx.commands?.register !== 'function') return
  ctx.commands.register({
    name: 'docs',
    description: 'The Project state panel document registry write. {"op":"register","path":"docs/…","type":"справочник","owner":"orchestrator","purpose":"…","reviewed":"YYYY-MM-DD","nextReview":"YYYY-MM-DD","links":["docs/GUIDE.md"]} appends one row to docs/INDEX.md after checking the document exists. The owner-origin panel path only.',
    recordInput: false,
    handler: async (invocation) => {
      let op
      try {
        op = JSON.parse(invocation?.rawInput ?? '')
      } catch {
        return refuse('bad_input', 'expected a JSON operation')
      }
      const cwd = typeof invocation?.agent?.session?.header?.cwd === 'string' && invocation.agent.session.header.cwd !== '' ? invocation.agent.session.header.cwd : process.cwd()
      if (op?.op === 'clipboard' || op?.op === 'overview') {
        const state = ctx.ccProjectState ?? null
        if (state === null) return refuse('docs_service_unavailable', 'the project state service is not mounted')
        if (op.op === 'overview') {
          if (typeof state.docsOverview !== 'function') return refuse('docs_service_unavailable', 'the project state service has no overview')
          return { kind: 'success', text: JSON.stringify(state.docsOverview(cwd)) }
        }
        if (typeof state.docsClipboard !== 'function') return refuse('docs_service_unavailable', 'the project state service has no clipboard')
        return { kind: 'success', text: JSON.stringify(state.docsClipboard(cwd, { scope: op.scope, selected: op.selected })) }
      }
      if (String(op?.op ?? '') !== 'register') return refuse('unknown_op', 'the panel sends "register", "clipboard" or "overview"')
      if (!isHuman(invocation)) return refuse('human_origin_required', 'the document registry is the owner\'s; an agent-origin call writes nothing')
      const relative = String(op.path ?? '').trim()
      if (relative === '' || relative.includes('\0') || isAbsolute(relative) || relative.includes('\\')) return refuse('path_invalid', 'path must be workspace-relative')
      const clean = normalize(relative)
      if (clean === '..' || clean.startsWith('..' + '/') || clean.split('/').includes('..')) return refuse('path_invalid', 'path must stay inside the workspace')
      let stat
      try {
        stat = statSync(join(cwd, clean))
      } catch {
        return refuse('document_missing', clean + ' does not exist in the workspace')
      }
      if (!stat.isFile()) return refuse('document_missing', clean + ' is not a file')
      const type = String(op.type ?? '').trim()
      if (!DOC_TYPES.includes(type)) return refuse('type_invalid', 'type must be one of ' + DOC_TYPES.join(', '))
      const owner = cell(op.owner)
      const purpose = cell(op.purpose)
      if (owner === '') return refuse('owner_required', 'an owner is required')
      if (purpose === '') return refuse('purpose_required', 'a purpose is required')
      const reviewed = String(op.reviewed ?? '').trim()
      const nextReview = String(op.nextReview ?? '').trim()
      if (!DATE.test(reviewed) || !DATE.test(nextReview)) return refuse('date_invalid', 'reviewed and nextReview must be YYYY-MM-DD')
      const links = (Array.isArray(op.links) ? op.links : String(op.links ?? '').split(',')).map((entry) => cell(entry)).filter((entry) => entry !== '').join(', ')
      let text
      try {
        text = readFileSync(join(cwd, REGISTRY), 'utf8')
      } catch {
        return refuse('registry_missing', REGISTRY + ' could not be read')
      }
      const eol = text.includes('\r\n') ? '\r\n' : '\n'
      const lines = text.split(/\r?\n/)
      const headerAt = lines.findIndex((line) => /^\s*\|/.test(line) && /Путь/.test(line))
      if (headerAt < 0) return refuse('registry_invalid', REGISTRY + ' has no table header with "Путь"')
      let end = headerAt + 1
      while (end < lines.length && /^\s*\|/.test(lines[end])) end += 1
      for (let at = headerAt + 1; at < end; at += 1) {
        const cells = lines[at].split('|').slice(1, -1).map((value) => value.trim().replace(/^\x60|\x60$/g, '').trim())
        if (cells[0] === clean) return refuse('document_exists', clean + ' is already registered in ' + REGISTRY)
      }
      const row = '| ' + [clean, type, owner, purpose, nextReview, reviewed, links].join(' | ') + ' |'
      lines.splice(end, 0, row)
      writeFileSync(join(cwd, REGISTRY), lines.join(eol) + (text.endsWith('\n') ? eol : ''), 'utf8')
      return { kind: 'success', text: JSON.stringify({ ok: true, path: clean, registry: REGISTRY }) }
    },
  })
}
