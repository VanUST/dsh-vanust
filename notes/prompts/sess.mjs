import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'

/** Stream one session log through zstd, handing each JSON event to onEvent; stop when it returns false. */
export function sessionEvents(file, onEvent) {
  return new Promise((resolve, reject) => {
    const child = spawn('zstd', ['-dc', file], { stdio: ['ignore', 'pipe', 'ignore'] })
    let buf = ''
    let done = false
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => {
      if (done) return
      buf += chunk
      let at
      while ((at = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, at)
        buf = buf.slice(at + 1)
        if (line.trim() === '') continue
        let event
        try { event = JSON.parse(line) } catch { continue }
        if (onEvent(event) === false) { done = true; child.kill('SIGKILL'); resolve(); return }
      }
    })
    child.on('close', () => resolve())
    child.on('error', reject)
  })
}

/** The text of a system/message event. */
export function systemText(event) {
  const content = event?.data?.message?.content
  if (!Array.isArray(content)) return ''
  return content.filter((part) => part?.type === 'text').map((part) => part.text).join('')
}

/** The preset a session runs: the selection event wins over the creation header. */
export function presetOf(events) {
  for (const event of events) {
    const data = event?.data ?? {}
    if (event?.type === 'agent-preset/selected') return String(data.preset ?? data.agentPreset ?? data.id ?? '')
  }
  return ''
}

export const sha = (text) => createHash('sha256').update(text, 'utf8').digest('hex')
export const utf8 = (text) => Buffer.byteLength(text, 'utf8')
