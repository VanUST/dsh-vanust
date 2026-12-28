'use strict'

// Bug reports live under state/workspace/reports, apart from the shared journal.
const fs = require('node:fs/promises')
const { constants } = require('node:fs')
const { createHash, randomUUID } = require('node:crypto')
const { isAbsolute, join, relative, resolve, sep } = require('node:path')
const { z } = require('zod')
const { defineTool } = require('@deepseek-ai/dsh-tools')
const { release } = require('./release.cjs')

const DIR = 'reports'
const FILE_LIMIT = 16 * 1024
const REPORT_LIMIT = 500
const LIST_LIMIT = 50
const NAME = /^r-[a-f0-9]{32}\.json$/

const id = z.string().regex(/^[A-Za-z0-9_-][A-Za-z0-9._:-]{0,95}$/).refine(v => !Object.hasOwn(Object.prototype, v))
const text = max => z.string().trim().min(1).max(max)
const input = z.strictObject({
  op: z.enum(['add', 'list']),
  id: id.optional(),
  expectation: text(400).optional(),
  fact: text(1500).optional(),
  reproduction: text(1500).optional(),
  impact: text(400).optional(),
  links: z.array(text(400)).max(12).optional(),
  limit: z.number().int().min(1).max(LIST_LIMIT).optional(),
})

function fail(code, message) {
  throw Object.assign(new Error(message), { code })
}

async function entry(path) {
  try { return await fs.lstat(path) }
  catch (e) { if (e.code === 'ENOENT') return null; throw e }
}

async function projectRoot(cwd) {
  if (!isAbsolute(cwd)) fail('invalid_root', 'Не задана рабочая область сессии.')
  let root
  try { root = await fs.realpath(cwd) } catch { fail('invalid_root', 'Рабочая область сессии недоступна.') }
  let dir = root
  for (const component of ['state', 'workspace']) {
    dir = join(dir, component)
    const info = await entry(dir)
    if (!info || !info.isDirectory() || info.isSymbolicLink() || await fs.realpath(dir) !== dir) {
      fail('invalid_path', 'Хранилище отчётов должно находиться в рабочей области без перенаправлений.')
    }
  }
  return root
}

async function reportsDir(cwd, create) {
  const root = await projectRoot(cwd)
  const dir = join(root, 'state', 'workspace', DIR)
  let info = await entry(dir)
  if (!info) {
    if (!create) return null
    try { await fs.mkdir(dir, { mode: 0o700 }) }
    catch (e) { if (e.code !== 'EEXIST') throw e }
    info = await entry(dir)
  }
  if (!info || !info.isDirectory() || info.isSymbolicLink() || await fs.realpath(dir) !== dir) {
    fail('invalid_path', 'Каталог отчётов должен быть обычным каталогом проекта.')
  }
  return { root, dir }
}

function isSecret(rel) {
  const parts = rel.split('/')
  if (parts.some(p => /^(?:\.git|\.dsh|\.ssh|\.gnupg|\.aws|secrets?|credentials)$/i.test(p))) return true
  const base = parts[parts.length - 1]
  return /^\.env(?:\.|$)/i.test(base) ||
    /^\.(?:npmrc|yarnrc|pypirc|netrc|git-credentials|htpasswd)$/i.test(base) ||
    /^id_(?:rsa|dsa|ecdsa|ed25519)(?:\.pub)?$/i.test(base) ||
    /\.(?:pem|key|p12|pfx|jks|kdbx)$/i.test(base) ||
    /(?:^|[._-])(?:secret|secrets|credential|credentials|token|password|passwd|private[-_]?key)(?:[._-]|$)/i.test(base)
}

async function verifyLinks(root, links = []) {
  const found = new Set()
  for (const raw of links) {
    if (raw.includes('\0') || isAbsolute(raw)) fail('invalid_link', 'Ссылка должна быть путём файла внутри проекта.')
    const parts = raw.split(/[\\/]/)
    if (!parts.length || parts.some(part => part === '' || part === '..')) {
      fail('invalid_link', 'Ссылка должна быть путём файла внутри проекта.')
    }
    const full = resolve(root, raw)
    const rel = relative(root, full)
    if (!rel || rel.startsWith('..') || isAbsolute(rel)) fail('invalid_link', 'Ссылка должна быть путём файла внутри проекта.')
    const normalized = rel.split(sep).join('/')
    if (isSecret(normalized)) fail('invalid_link', 'Ссылки на секреты и служебные каталоги запрещены.')
    let real
    try { real = await fs.realpath(full) } catch { fail('invalid_link', 'Ссылка должна указывать на существующий файл проекта.') }
    if (real !== full) fail('invalid_link', 'Ссылка должна указывать на обычный файл проекта без символических ссылок.')
    const info = await fs.lstat(full)
    if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1) {
      fail('invalid_link', 'Ссылка должна указывать на обычный файл проекта без символических ссылок.')
    }
    found.add(normalized)
  }
  return [...found].sort()
}

async function readText(path) {
  const info = await entry(path)
  if (!info) return null
  if (!info.isFile() || info.isSymbolicLink() || info.nlink !== 1) fail('invalid_path', 'Ожидался обычный файл отчёта без ссылок.')
  const h = await fs.open(path, constants.O_RDONLY | (constants.O_NOFOLLOW || 0) | (constants.O_NONBLOCK || 0))
  try {
    const st = await h.stat()
    if (!st.isFile() || st.nlink !== 1 || st.ino !== info.ino || st.dev !== info.dev) fail('storage_conflict', 'Файл отчёта заменён во время чтения.')
    if (st.size > FILE_LIMIT) fail('too_large', 'Файл отчёта превышает 16 КиБ.')
    const bytes = Buffer.alloc(st.size + 1)
    let used = 0
    while (used < bytes.length) {
      const { bytesRead } = await h.read(bytes, used, bytes.length - used, used)
      if (!bytesRead) break
      used += bytesRead
    }
    if (used !== st.size) fail('storage_conflict', 'Размер файла отчёта изменился во время чтения.')
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, used)) }
    catch { fail('invalid_record', 'Файл отчёта не в UTF-8.') }
  } finally { await h.close() }
}

function fingerprint(record) {
  const links = [...record.links].sort()
  return createHash('sha256').update(JSON.stringify([
    record.expectation, record.fact, record.reproduction, record.impact, links,
  ])).digest('hex')
}

function validRecord(record) {
  return !!record && typeof record === 'object' && record.v === 1 &&
    typeof record.id === 'string' && typeof record.at === 'string' &&
    ['expectation', 'fact', 'reproduction', 'impact'].every(key => typeof record[key] === 'string') &&
    Array.isArray(record.links) && record.links.every(link => typeof link === 'string') &&
    !!record.session && typeof record.session === 'object' && typeof record.session.id === 'string'
}

async function readRecord(path) {
  const raw = await readText(path)
  if (raw === null) return null
  let record
  try { record = JSON.parse(raw) } catch { fail('invalid_record', 'Файл отчёта повреждён.') }
  if (!validRecord(record)) fail('invalid_record', 'Файл отчёта повреждён.')
  return record
}

async function writeOnce(dir, target, record) {
  const text = JSON.stringify(record, null, 2) + '\n'
  const size = Buffer.byteLength(text)
  if (size > FILE_LIMIT) fail('too_large', 'Отчёт превышает 16 КиБ.')
  const tmp = join(dir, '.r-' + randomUUID() + '.tmp')
  const h = await fs.open(tmp, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | (constants.O_NOFOLLOW || 0), 0o600)
  let cleaned = false
  try {
    try {
      await h.writeFile(text)
      await h.sync()
      if ((await h.stat()).size !== size) fail('storage_conflict', 'Размер отчёта изменился при записи.')
    } finally { await h.close() }
    if (await fs.realpath(dir) !== dir) fail('invalid_path', 'Каталог отчётов заменён во время записи.')
    await fs.link(tmp, target)
    await fs.unlink(tmp)
    cleaned = true
    if (process.platform !== 'win32') {
      const parent = await fs.open(dir, 'r')
      try { await parent.sync() } finally { await parent.close() }
    }
  } finally {
    if (!cleaned) await fs.unlink(tmp).catch(() => {})
  }
}

function caller(ctx, agent) {
  const session = agent?.session
  if (!session?.header?.cwd || !id.safeParse(session.id).success || ['owner', 'none'].includes(session.id)) return null
  const policy = ctx.get?.('toolFamilies')
  if (policy?.allows?.(agent, 'harness_report') === false) return null
  const role = policy?.presetFor?.(session) ?? ctx.get?.('agentPresets')?.presetForSession?.(session) ?? session.header.agentPreset
  const cfg = session.requestHeader?.()?.config
  const route = cfg?.model && cfg?.provider
    ? { model: cfg.model, provider: cfg.provider, ...(cfg.reasoningEffort && { effort: cfg.reasoningEffort }) }
    : {}
  return { id: session.id, role, cwd: session.header.cwd, route }
}

function sessionOf(who) {
  return { id: who.id, ...(typeof who.role === 'string' && who.role && { role: who.role }), ...who.route }
}

function fileName(reportId) {
  return 'r-' + createHash('sha256').update(reportId).digest('hex').slice(0, 32) + '.json'
}

function previousReceipt(stored, record) {
  if (stored?.session.id !== record.session.id || stored.id !== record.id || fingerprint(stored) !== record.fingerprint) {
    return { ok: false, code: 'id_conflict', message: 'Отчёт с этим id уже записан. Для другого сообщения выберите новый id.' }
  }
  return { ok: true, id: record.id, at: stored.at, fingerprint: record.fingerprint, duplicate: true }
}

async function addReport(who, data) {
  for (const key of ['expectation', 'fact', 'reproduction', 'impact']) {
    if (!data[key]) return { ok: false, code: 'invalid_input', message: 'Нужны ожидание, факт, воспроизведение и влияние.' }
  }
  const { root, dir } = await reportsDir(who.cwd, true)
  const links = await verifyLinks(root, data.links ?? [])
  const reportId = data.id ?? randomUUID()
  const record = {
    v: 1, id: reportId, at: new Date().toISOString(),
    expectation: data.expectation, fact: data.fact, reproduction: data.reproduction, impact: data.impact,
    links, session: sessionOf(who), ...(release && { release }),
  }
  record.fingerprint = fingerprint(record)
  const target = join(dir, fileName(reportId))

  const existing = await readRecord(target)
  if (existing) return previousReceipt(existing, record)

  const used = (await fs.readdir(dir)).filter(name => NAME.test(name)).length
  if (used >= REPORT_LIMIT) return { ok: false, code: 'too_many', message: 'Хранилище отчётов заполнено: 500 записей.' }

  try { await writeOnce(dir, target, record) }
  catch (e) {
    if (e.code !== 'EEXIST') throw e
    return previousReceipt(await readRecord(target), record)
  }
  return { ok: true, id: reportId, at: record.at, fingerprint: record.fingerprint, duplicate: false }
}

async function listReports(who, limit) {
  const found = await reportsDir(who.cwd, false)
  if (!found) return { ok: true, total: 0, occurrences: 0, skipped: 0, reports: [] }
  const names = (await fs.readdir(found.dir)).filter(name => NAME.test(name)).sort()
  const records = []
  let skipped = Math.max(0, names.length - REPORT_LIMIT)
  for (const name of names.slice(0, REPORT_LIMIT)) {
    try {
      const record = await readRecord(join(found.dir, name))
      if (record) records.push(record)
      else skipped++
    } catch { skipped++ }
  }

  const groups = new Map()
  for (const record of records) {
    const key = fingerprint(record)
    let group = groups.get(key)
    if (!group) {
      group = {
        fingerprint: key, expectation: record.expectation, fact: record.fact,
        reproduction: record.reproduction, impact: record.impact, links: [...record.links].sort(),
        count: 0, firstAt: record.at, lastAt: record.at,
        sessions: [], releases: [], seenSessions: new Set(), seenReleases: new Set(),
      }
      groups.set(key, group)
    }
    group.count++
    if (record.at < group.firstAt) group.firstAt = record.at
    if (record.at > group.lastAt) group.lastAt = record.at
    const session = JSON.stringify(record.session)
    if (!group.seenSessions.has(session)) {
      group.seenSessions.add(session)
      group.sessions.push(record.session)
    }
    if (record.release) {
      const version = JSON.stringify(record.release)
      if (!group.seenReleases.has(version)) {
        group.seenReleases.add(version)
        group.releases.push(record.release)
      }
    }
  }
  const reports = [...groups.values()]
    .sort((left, right) => left.lastAt < right.lastAt ? 1 : left.lastAt > right.lastAt ? -1 : 0)
    .slice(0, limit ?? 10)
    .map(group => ({
      fingerprint: group.fingerprint, expectation: group.expectation, fact: group.fact,
      reproduction: group.reproduction, impact: group.impact, links: group.links,
      count: group.count, firstAt: group.firstAt, lastAt: group.lastAt,
      sessions: group.sessions, releases: group.releases,
    }))
  return {
    ok: true, total: groups.size, occurrences: records.length, skipped,
    ...(groups.size > reports.length && { truncated: true }),
    reports,
  }
}

exports.registerReports = function registerReports(ctx, writable) {
  const tool = defineTool({
    name: 'harness_report',
    description: 'Record a harness failure without touching the workspace plan. op=add requires expectation, fact, reproduction and impact; the session and installed release are attached automatically. links are project-relative paths to regular files or images; symlinks, paths outside the project and secrets are refused, and linked files are not read. op=list groups identical reports and shows the repeat count with the sessions and releases that reported them. Pass a stable id when retrying add.',
    parameters: {
      op: { type: 'string', required: true, enum: ['add', 'list'] },
      id: { type: 'string', description: 'Stable submission ID for idempotent add retries.' },
      expectation: { type: 'string', description: 'For add: what was expected to happen.' },
      fact: { type: 'string', description: 'For add: what actually happened.' },
      reproduction: { type: 'string', description: 'For add: steps or smallest input that reproduce the failure.' },
      impact: { type: 'string', description: 'For add: how the failure affected the work.' },
      links: { type: 'array', items: { type: 'string' }, description: 'For add: project-relative paths to regular files or images.' },
      limit: { type: 'integer', description: 'For list: maximum number of grouped reports to return (1-50, default 10).' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    isConcurrencySafe: args => args?.op === 'list',
    async execute(args, exec) {
      const who = caller(ctx, exec.agent)
      if (!who) return { ok: false, code: 'not_allowed', message: 'Нужна рабочая сессия агента.' }
      const parsed = input.safeParse(args)
      if (!parsed.success) return { ok: false, code: 'invalid_input', message: 'Проверьте поля и длины значений.' }
      try {
        if (parsed.data.op === 'add' && !writable(exec.agent.session)) return { ok: false, code: 'read_only', message: 'Запись отчёта запрещена в этой сессии.' }
        return parsed.data.op === 'add' ? await addReport(who, parsed.data) : await listReports(who, parsed.data.limit)
      } catch (e) {
        if (typeof e.code === 'string' && /^[a-z_]+$/.test(e.code)) return { ok: false, code: e.code, message: e.message }
        return { ok: false, code: 'storage_error', message: 'Хранилище отчётов недоступно. Повторите с тем же id или проверьте права.' }
      }
    },
  })
  ctx.tools.register(tool, { when: ({ agent }) => !!caller(ctx, agent) })
}
