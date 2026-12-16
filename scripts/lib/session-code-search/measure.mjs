/**
 * Shared argument, hashing, decoding and measurement helpers for
 * scripts/session/code-search-benchmark.mjs.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { join, relative, resolve } from "node:path"
import { execFileSync } from "node:child_process"

function take(argv, name, fallback = undefined) {
  const values = argv.filter((arg) => arg.startsWith(`${name}=`)).map((arg) => arg.slice(name.length + 1))
  for (let i = 0; i < argv.length; i++) if (argv[i] === name) values.push(argv[i + 1])
  return values.length === 0 ? fallback : values
}

function one(argv, name, fallback = undefined) {
  const values = take(argv, name)
  if (values === undefined) return fallback
  if (values.length !== 1 || values[0] === undefined || values[0].startsWith('--')) throw new Error(`${name} requires exactly one value`)
  return values[0]
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
}

function sha256(value) {
  return createHash('sha256').update(value).digest('hex')
}

function decode(path) {
  // Do not replace this with zstdDecompressSync(readFileSync(path)): Node's
  // convenience decoder may return only the first frame of an appended log.
  return execFileSync('zstd', ['-dc', path], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
}

function records(path) {
  const text = decode(path)
  const result = []
  for (const [index, line] of text.split('\n').entries()) {
    if (line.trim() === '') continue
    try {
      result.push(JSON.parse(line))
    } catch (error) {
      throw new Error(`${path}: decoded line ${index + 1} is not JSON: ${error.message}`)
    }
  }
  if (result.length === 0) throw new Error(`${path}: no decoded records`)
  return result
}

function textParts(message) {
  const content = message?.content
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.filter((part) => part?.type === 'text' && typeof part.text === 'string').map((part) => part.text).join('\n')
}

function headerTools(events) {
  const headers = events.filter((event) => event.type === 'request/header')
  if (headers.length === 0) throw new Error('session has no request/header; offered tools are unproven')
  const first = headers[0].data?.header?.tools
  if (!Array.isArray(first)) throw new Error('request/header data.header.tools is absent')
  for (const header of headers.slice(1)) {
    if (sha256(JSON.stringify(header.data?.header?.tools)) !== sha256(JSON.stringify(first))) {
      throw new Error('offered tool schemas changed between request/header records')
    }
  }
  return first
}

function measureLog(path) {
  const events = records(path)
  const tools = headerTools(events)
  const usage = events.filter((event) => event.type === 'assistant/message' && event.data?.usage).map((event) => {
    const value = event.data.usage
    const fresh = Number(value.inputTokens ?? 0)
    const cached = Number(value.cacheReadTokens ?? 0)
    return {
      time: event.time,
      turn: event.data.turn,
      step: event.data.step,
      freshInputTokens: fresh,
      cacheReadTokens: cached,
      promptTokens: fresh + cached,
      outputTokens: Number(value.outputTokens ?? 0),
      reportedTotalTokens: Number(value.totalTokens ?? 0),
    }
  })
  if (usage.length === 0) throw new Error(`${path}: no assistant/message data.usage records`)
  for (const entry of usage) {
    for (const key of ['freshInputTokens', 'cacheReadTokens', 'promptTokens', 'outputTokens']) {
      if (!Number.isSafeInteger(entry[key]) || entry[key] < 0) throw new Error(`${path}: invalid usage ${key}`)
    }
  }
  const calls = events.filter((event) => event.type === 'tool/call')
  const toolCallsByName = {}
  for (const call of calls) {
    const name = String(call.data?.name ?? '(missing)')
    toolCallsByName[name] = (toolCallsByName[name] ?? 0) + 1
  }
  const contexts = events.filter((event) => event.type === 'request/context').map((event) => ({
    provider: event.data?.provider,
    model: event.data?.model,
    contextWindow: event.data?.contextWindow,
  }))
  const requestConfig = events.find((event) => event.type === 'request/header')?.data?.header?.config ?? null
  const turnStart = events.find((event) => event.type === 'turn/start' && Number.isFinite(event.time))?.time
  const firstUser = events.find((event) => event.type === 'user/message' && Number.isFinite(event.time))?.time
  const assistants = events.filter((event) => event.type === 'assistant/message' && Number.isFinite(event.time))
  const startedAt = turnStart ?? firstUser ?? usage[0].time
  const endedAt = assistants.at(-1)?.time ?? usage.at(-1).time
  const finalAnswer = [...assistants].reverse().map((event) => textParts(event.data?.message)).find((text) => text.trim() !== '') ?? ''
  const sum = (key) => usage.reduce((total, entry) => total + entry[key], 0)
  const firstPrompt = usage[0]
  return {
    log: resolve(path),
    decoder: `zstd -dc ${resolve(path)}`,
    sessionRecordCount: events.length,
    route: contexts[0] ?? null,
    routeCount: contexts.length,
    requestConfig,
    offeredTools: tools.map((tool) => tool.name),
    offeredToolCount: tools.length,
    toolSchemaBytes: Buffer.byteLength(JSON.stringify(tools)),
    perToolSchema: tools.map((tool) => ({
      name: tool.name,
      schemaBytes: Buffer.byteLength(JSON.stringify(tool)),
      descriptionBytes: Buffer.byteLength(String(tool.description ?? '')),
      parametersBytes: Buffer.byteLength(JSON.stringify(tool.parameters ?? {})),
    })),
    requestCount: usage.length,
    freshInputTokens: sum('freshInputTokens'),
    cacheReadTokens: sum('cacheReadTokens'),
    promptTokens: sum('promptTokens'),
    outputTokens: sum('outputTokens'),
    reportedTotalTokens: sum('reportedTotalTokens'),
    firstRequest: {
      freshInputTokens: firstPrompt.freshInputTokens,
      cacheReadTokens: firstPrompt.cacheReadTokens,
      promptTokens: firstPrompt.promptTokens,
      outputTokens: firstPrompt.outputTokens,
    },
    usage,
    toolCalls: calls.length,
    toolCallsByName,
    logStartedAt: new Date(startedAt).toISOString(),
    logEndedAt: new Date(endedAt).toISOString(),
    logWallMs: endedAt - startedAt,
    finalAnswer,
  }
}

function sessionLogs(home) {
  const root = join(home, 'sessions')
  if (!existsSync(root)) return []
  const found = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/^session(?:\.v\d+)?\.jsonl\.zstd$/.test(entry.name)) found.push(path)
    }
  }
  walk(root)
  return found.sort()
}

function repositoryState(root) {
  const files = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      const rel = relative(root, path)
      // Serena writes language-server caches below .serena as tools are adopted
      // (for example .serena/cache/typescript/*.pkl). The adoption hooks write
      // SessionStart/counters below .dsh/serena-hooks. These two exact paths are
      // generated tool state, not repository source or Git metadata. Everything
      // else, including .git and any other .dsh content, remains hashed.
      if ((rel === '.serena' || rel === '.dsh/serena-hooks') && entry.isDirectory()) continue
      if (entry.isDirectory()) walk(path)
      else if (entry.isFile()) {
        const bytes = readFileSync(path)
        files.push({ path: rel, bytes: bytes.length, sha256: sha256(bytes) })
      } else throw new Error(`repository snapshot contains non-regular entry: ${path}`)
    }
  }
  walk(root)
  files.sort((a, b) => a.path.localeCompare(b.path))
  const manifest = JSON.stringify(files)
  return { fileCount: files.length, aggregateSha256: sha256(manifest), excludedGeneratedState: ['.serena/', '.dsh/serena-hooks/'], files }
}

function assertEnhancedProof(proofLog, requiredTools) {
  if (!proofLog) throw new Error('enhanced arm refused: --proof-log is required before any enhanced task starts')
  if (requiredTools.length < 2 || !requiredTools.some((name) => /serena/i.test(name)) || !requiredTools.some((name) => /octocode/i.test(name))) {
    throw new Error('enhanced arm refused: repeat --require-tool with exact Serena and Octocode tool names')
  }
  const measured = measureLog(proofLog)
  const missing = requiredTools.filter((name) => !measured.offeredTools.includes(name))
  if (missing.length > 0) throw new Error(`enhanced arm refused: proof request/header lacks ${missing.join(', ')}`)
  return {
    proofLog: resolve(proofLog),
    requiredTools,
    offeredTools: measured.offeredTools,
    route: measured.route,
  }
}

export { take, one, writeJson, sha256, decode, records, textParts, headerTools, measureLog, sessionLogs, repositoryState, assertEnhancedProof }
