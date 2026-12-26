import { mkdir, open, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parse, serialize } from './format.mjs'
import { DIRS, KINDS, sha256 } from './state-base.mjs'

export function createStateFiles(fields) {
  const { DIRS, KINDS, abs, now, root, sha256 } = fields
  let seqTemp = 0
  async function readJournal() {
    let text
    try {
      text = await readFile(join(root, 'events.jsonl'), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return []
      throw error
    }
    const events = []
    for (const line of text.split('\n')) {
      if (line.trim() === '') continue
      try {
        events.push(JSON.parse(line))
      } catch {
        events.push({ malformed: line })
      }
    }
    return events
  }

  /**
   * THE SEQ COUNTER, next to the journal.
   *
   * WHY. `appendJournal` used to read and parse the WHOLE journal before every write, only to
   * learn the highest `seq`: measured 140 ms on the 7.69 MB / 3158-line journal of
   * ~/tasks/autolabel_pipeline (2026-11-27), and the cost grew with every event ever written.
   * `events.seq` holds that number as one line; it is written atomically (temp + rename) right
   * after the event's own append, so the two cannot disagree by more than one crash.
   *
   * WHY THE TAIL IS READ TOO. A crash between the append and the counter write, a journal edited
   * by hand, or a merged journal all leave the counter behind the file. The last 64 KB of the
   * journal are parsed on every append (a constant-size read) and the higher of the two wins, so
   * a number is never handed out twice. Without a counter at all (the first run of this version)
   * the journal is read once, as before, and the counter is seeded from it.
   */
  const SEQ_FILE = 'events.seq'

  /** The highest `seq` in the journal's last 64 KB, or 0. A malformed line is not a source. */
  async function journalTailSeq() {
    let handle
    try {
      handle = await open(join(root, 'events.jsonl'), 'r')
    } catch (error) {
      if (error.code === 'ENOENT') return 0
      throw error
    }
    try {
      const { size } = await handle.stat()
      const span = Math.min(size, 64 * 1024)
      if (span === 0) return 0
      const buffer = Buffer.alloc(span)
      await handle.read(buffer, 0, span, size - span)
      let max = 0
      for (const line of buffer.toString('utf8').split('\n')) {
        const text = line.trim()
        if (text === '' || text[0] !== '{') continue
        try {
          const parsed = JSON.parse(text)
          if (typeof parsed?.seq === 'number' && parsed.seq > max) max = parsed.seq
        } catch {
          // A line cut by the 64 KB window, or a malformed one: not a seq source.
        }
      }
      return max
    } finally {
      await handle.close()
    }
  }

  async function readSeqCounter() {
    try {
      const value = Number.parseInt((await readFile(join(root, SEQ_FILE), 'utf8')).trim(), 10)
      return Number.isSafeInteger(value) && value >= 0 ? value : null
    } catch {
      return null
    }
  }

  async function writeSeqCounter(seq) {
    const target = join(root, SEQ_FILE)
    const temp = `${target}.${process.pid}.${++seqTemp}.tmp`
    // A workspace with no state yet still has a journal position (zero); the counter write is
    // what creates `state/` there, so a first regenerate can answer instead of failing ENOENT.
    await mkdir(root, { recursive: true })
    await writeFile(temp, `${seq}\n`, { encoding: 'utf8' })
    await rename(temp, target)
  }

  /** The journal's highest `seq`, in constant time; see the counter note above. */
  async function journalLastSeq() {
    const counter = await readSeqCounter()
    if (counter === null) {
      const events = await readJournal()
      const migrated = events.reduce((max, entry) => (typeof entry?.seq === 'number' && entry.seq > max ? entry.seq : max), 0)
      await writeSeqCounter(migrated)
      return migrated
    }
    const tail = await journalTailSeq()
    if (tail > counter) {
      await writeSeqCounter(tail)
      return tail
    }
    return counter
  }

  async function appendJournal(event) {
    await mkdir(root, { recursive: true })
    // `seq` is the line number, not an identity: a merged journal can hold a malformed line, so
    // the next number is one past the HIGHEST, never the line count (which would repeat a number).
    const seq = (await journalLastSeq()) + 1
    const record = { seq, at: now(), ...event }
    // `eid` is the event's content identity: two machines can write the same change, and the
    // state merge (scripts/state-merge.mjs) deduplicates on it. `seq` cannot serve, because each
    // machine numbers its own lines.
    record.eid = sha256([record.at, record.op ?? '', record.kind ?? '', record.id ?? '', JSON.stringify(record.record ?? null), typeof record.body === 'string' ? record.body : '', JSON.stringify(record.change ?? null), record.operationId ?? '', record.requirementId ?? ''].join('|'))
    await writeFile(join(root, 'events.jsonl'), `${JSON.stringify(record)}\n`, { flag: 'a', encoding: 'utf8' })
    // AFTER the append: a counter that ran ahead would leave a hole in the numbering if the
    // process died here, while a counter that lags is repaired by the tail read above.
    await writeSeqCounter(seq)
    return record
  }

  async function readEntity(rel) {
    let text
    try {
      text = await readFile(abs(rel), 'utf8')
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
    const parsed = parse(text)
    if (parsed.ok === false) return { invalid: true, rel, error: parsed.error, line: parsed.line, text }
    return { rel, text, frontmatter: parsed.frontmatter, body: parsed.body }
  }

  async function writeEntity(rel, frontmatter, body) {
    const text = serialize({ frontmatter, body })
    await mkdir(dirname(abs(rel)), { recursive: true })
    await writeFile(abs(rel), text, { encoding: 'utf8' })
    return text
  }

  /** The next sequence number for a kind, from the files that exist now. */
  async function peekNextId(kind) {
    const dir = join(root, DIRS[kind])
    let names = []
    try {
      names = await readdir(dir)
    } catch (error) {
      if (error.code === 'ENOENT') return `${KINDS[kind].prefix}-001`
      throw error
    }
    let max = 0
    for (const name of names) {
      const match = /^([A-Z]+)-(\d+)\.md$/.exec(name)
      if (match === null) continue
      max = Math.max(max, Number(match[2]))
    }
    return `${KINDS[kind].prefix}-${String(max + 1).padStart(3, '0')}`
  }

  return { readJournal, SEQ_FILE, journalTailSeq, readSeqCounter, writeSeqCounter, journalLastSeq, appendJournal, readEntity, writeEntity, peekNextId, seqTemp }
}
