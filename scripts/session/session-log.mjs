/**
 * PURPOSE
 *   Shared reading of stored session logs, so the session diagnostics in this
 *   directory measure the same bytes the harness wrote instead of each carrying
 *   its own version of the format. The format has two properties that make a
 *   naive reader wrong: the file is a concatenation of independent zstd frames
 *   (one per append, hundreds per session), and provider token accounting hangs
 *   off `assistant/message` records rather than the request header.
 *
 * INPUTS
 *   Sessions are located under `<home>/sessions/<workspace>/<session-id>/`, where
 *   `<home>` is `$DSH_HOME`; else `~/.dsh`, or the legacy `~/.npm/dsh` when `~/.dsh` has no profiles.
 *
 * OUTPUTS
 *   `resolveHome()` → absolute harness home.
 *   `sessionFiles(home)` → every `session.*.jsonl.zstd` path, newest first.
 *   `decodeSession(bytes)` → the log's text.
 *   `usageSeries(text)` → one entry per billed request: `{turn, step, time,
 *   billed, cached, prompt, output, reasoning}`, where `time` is the record's
 *   epoch milliseconds (null when the record carries none) so a caller can price
 *   a request against the provider's peak-hour tariff without a second scan.
 *   `recordTimeline(text)` → one entry per timestamped record, `{time, type}`,
 *   in file order, which is what a caller measures elapsed or concurrent agent
 *   time from.
 *   Exports only pure functions; no file is written and no process state is read
 *   beyond the home directory.
 *
 * KEYWORDS
 *   session log, zstd frames, token usage, cache read, diagnostics, shared reader
 *
 * BEHAVIOUR ON EDGE CASES
 *   - A file that is not zstd (an older plain JSON Lines log) is returned as text.
 *   - A frame that fails to decompress, or whose size the format walk cannot bound,
 *     is skipped, because a four-byte magic can occur inside compressed data; the
 *     surrounding frames still decode. Each frame is decompressed from its own byte
 *     slice: decompressing every suffix of the file kept N overlapping copies of the
 *     remaining text (quadratic memory) and made the decoded text a repetition of the
 *     log instead of the log.
 *   - A line that is not valid JSON is skipped; one damaged record never hides a
 *     whole session.
 *   - A message without a `usage` object contributes no entry, so callers can
 *     distinguish "no usage data" from "zero tokens".
 *   - A record whose `time` is absent or not a finite number contributes no
 *     timeline entry; it is skipped rather than dated to zero, which would place
 *     it in 1970 and stretch every interval computed from it.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { zstdDecompressSync } from 'node:zlib'

/** Zstd frame magic; the boundary between frames in a session file. */
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd])

/**
 * Resolve the harness home: `$DSH_HOME`; else `~/.dsh` (canonical); else the legacy
 * `~/.npm/dsh` only when `~/.dsh` has no profiles directory and the legacy home does.
 * The legacy alias keeps installed machines with profiles under `~/.npm/dsh` working.
 * Never throws and never consults the working directory.
 */
export function resolveHome() {
  if (typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME !== '') return process.env.DSH_HOME
  const canonical = join(homedir(), '.dsh')
  const legacy = join(homedir(), '.npm', 'dsh')
  if (!existsSync(join(canonical, 'profiles')) && existsSync(join(legacy, 'profiles'))) return legacy
  return canonical
}

/**
 * List every session log under a harness home.
 *
 * @param home - Absolute harness home.
 * @returns Absolute file paths, newest modification first. An absent `sessions`
 *   directory yields an empty array rather than throwing.
 */
export function sessionFiles(home) {
  const root = join(home, 'sessions')
  if (!existsSync(root)) return []
  const found = []
  for (const bucket of readdirSync(root)) {
    const bucketPath = join(root, bucket)
    if (!statSync(bucketPath).isDirectory()) continue
    for (const entry of readdirSync(bucketPath)) {
      const sessionPath = join(bucketPath, entry)
      if (!statSync(sessionPath).isDirectory()) continue
      for (const file of readdirSync(sessionPath)) {
        if (file.startsWith('session.') && file.endsWith('.zstd')) found.push(join(sessionPath, file))
      }
    }
  }
  return found.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)
}

/**
 * Decode a session file.
 *
 * Walks frame boundaries by magic and decompresses each frame independently; a
 * one-shot decompression of the whole file would return only the first frame and
 * report no error, which is the failure this function exists to avoid.
 *
 * @param bytes - The file's bytes.
 * @returns The concatenated log text.
 */
export function decodeSession(bytes) {
  if (bytes.indexOf(MAGIC) !== 0) return bytes.toString('utf8')
  const chunks = []
  let cursor = bytes.indexOf(MAGIC, 0)
  while (cursor >= 0 && cursor < bytes.length) {
    const end = frameEnd(bytes, cursor)
    // Decompress THIS frame only. The previous shape decompressed every suffix of the file
    // (`bytes.subarray(cursor)`), so a log of N append-frames kept N overlapping copies of the
    // remaining text: quadratic in both time and memory (measured 2026-12-02: a 2.7 MB session
    // with 1 970 frames grew context-budget to 12.5 GB RSS and the kernel killed it).
    if (end > cursor && end <= bytes.length) {
      try {
        chunks.push(zstdDecompressSync(bytes.subarray(cursor, end)))
      } catch {
        // A magic sequence inside compressed payload: skip it and keep scanning.
      }
    }
    cursor = bytes.indexOf(MAGIC, cursor + MAGIC.length)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/**
 * The end offset of the zstd frame that starts at `start`, or -1 when its header is not one we
 * can bound.
 *
 * WHY A FORMAT WALK. A one-shot decompression of a multi-frame buffer returns only the frames
 * after the offset it is given (a suffix), and the stream API behaves the same for a Buffer
 * handed to `end()`; the frame has no length field, so
 * the only dependency-free way to give each frame its own slice is to walk the format: magic,
 * frame header, then 3-byte block headers until the last-block flag, then the optional checksum.
 * The walk reads sizes only; the bytes are decompressed by the caller.
 *
 * @param bytes - The file's bytes.
 * @param start - Offset of a frame magic.
 * @returns Offset just past the frame, or -1 when the bytes there are not a boundable frame.
 */
export function frameEnd(bytes, start) {
  let at = start + MAGIC.length
  if (at >= bytes.length) return -1
  const descriptor = bytes[at]
  at += 1
  // Frame_Header_Descriptor: bits 7-6 FCS flag, 5 single-segment, 4 unused, 3 reserved,
  // 2 content checksum, 1-0 dictionary-id flag.
  if (((descriptor >> 3) & 1) !== 0) return -1
  const fcsFlag = descriptor >> 6
  const singleSegment = (descriptor >> 5) & 1
  const checksum = (descriptor >> 2) & 1
  const dictFlag = descriptor & 3
  if (singleSegment === 0) at += 1
  at += [0, 1, 2, 4][dictFlag]
  at += fcsFlag === 0 ? (singleSegment === 1 ? 1 : 0) : fcsFlag === 1 ? 2 : fcsFlag === 2 ? 4 : 8
  if (at > bytes.length) return -1
  for (;;) {
    if (at + 3 > bytes.length) return -1
    const header = bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16)
    at += 3
    const last = header & 1
    const blockType = (header >> 1) & 3
    const blockSize = header >>> 3
    // Block type 3 is reserved; an RLE block stores one byte whatever its decompressed size says.
    if (blockType === 3) return -1
    at += blockType === 1 ? 1 : blockSize
    if (at > bytes.length) return -1
    if (last === 1) break
  }
  at += checksum === 1 ? 4 : 0
  return at > bytes.length ? -1 : at
}

/**
 * Extract the per-request usage series from a decoded session log.
 *
 * @param text - Decoded session text.
 * @returns One entry per `assistant/message` carrying usage:
 *   `{turn, step, time, billed, cached, prompt, output, reasoning}` where `billed`
 *   is provider-reported uncached input, `cached` is cache-read input, `prompt` is
 *   their sum — the prompt size that request actually sent — and `time` is the
 *   record's epoch milliseconds, null when it has none.
 */
export function usageSeries(text) {
  const series = []
  for (const line of text.split('\n')) {
    if (line.trim().length === 0) continue
    let record
    try {
      record = JSON.parse(line)
    } catch {
      continue
    }
    if (record.type !== 'assistant/message') continue
    const usage = record.data?.usage
    if (!usage) continue
    const billed = usage.inputTokens ?? 0
    const cached = usage.cacheReadTokens ?? 0
    series.push({
      turn: record.data?.turn,
      step: record.data?.step,
      time: Number.isFinite(record.time) ? record.time : null,
      billed,
      cached,
      prompt: billed + cached,
      output: usage.outputTokens ?? 0,
      reasoning: usage.reasoningTokens ?? 0,
    })
  }
  return series
}

/** Read and decode one session file path. Thin wrapper for callers with a path. */
export function readSession(path) {
  return decodeSession(readFileSync(path))
}

/**
 * Extract the timestamped record timeline from a decoded session log.
 *
 * Every record the harness appends carries a millisecond epoch `time`, which is
 * the only wall-clock evidence a session log holds; the usage series has no
 * timestamps at all. Returning here — beside the record walking that already
 * exists — keeps one reader of the format rather than a second JSON scan in each
 * caller that needs time rather than tokens.
 *
 * @param text - Decoded session text.
 * @returns `{time, type}[]` in file order, where `time` is the record's epoch
 *   milliseconds. Records without a finite numeric `time` are omitted. The array
 *   is empty, never null, when the log holds no timestamped record.
 */
export function recordTimeline(text) {
  const timeline = []
  for (const line of text.split('\n')) {
    if (line.trim().length === 0) continue
    let record
    try {
      record = JSON.parse(line)
    } catch {
      continue
    }
    if (!Number.isFinite(record.time)) continue
    timeline.push({ time: record.time, type: record.type })
  }
  return timeline
}
