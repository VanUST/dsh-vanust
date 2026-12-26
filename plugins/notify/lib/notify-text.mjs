/** The app name a Linux notification is attributed to, and the default title. */
export const APP_NAME = 'DeepSeek Harness'

/** Longest notification text this module will produce, after collapsing whitespace. */
export const MAX_BODY_CHARS = 200

/** Longest single line of an aggregated notification, after collapsing its whitespace. */
export const MAX_LINE_CHARS = 130

/** How many session lines one notification shows before it says how many were left out. */
export const MAX_BODY_LINES = 8

/**
 * Normalise notification text while KEEPING the author's line breaks.
 *
 * One line is the common case and keeps the old 200-character budget. An aggregated
 * "these sessions finished" body is one line per session, so its limit is a line count: the
 * whole point of the aggregation is that a human reads several sessions at once instead of
 * dismissing several popups. Blank lines are dropped, because a gap in a small dark card
 * reads as a broken layout rather than as spacing.
 *
 * @param text - Anything; a non-string is read as an empty string.
 * @returns `{ body, lines }` - the text with each line collapsed and the line count.
 */
export function normaliseBody(text) {
  const raw = typeof text === 'string' ? text : ''
  if (!raw.includes('\n')) return { body: collapse(raw, MAX_BODY_CHARS), lines: raw.trim() === '' ? 0 : 1 }
  const lines = raw
    .split('\n')
    .map((line) => collapse(line, MAX_LINE_CHARS))
    .filter((line) => line !== '')
  if (lines.length === 0) return { body: '', lines: 0 }
  if (lines.length <= MAX_BODY_LINES) return { body: lines.join('\n'), lines: lines.length }
  const kept = lines.slice(0, MAX_BODY_LINES - 1)
  kept.push(`and ${lines.length - kept.length} more`)
  return { body: kept.join('\n'), lines: kept.length }
}

/**
 * Collect the sessions that finished, so the human gets ONE card instead of a stack.
 *
 * A popup per session is what made the old behaviour a chore: three chats finishing a minute
 * apart left three always-on-top windows, each needing its own click. This keeps the finished
 * sessions in one place and hands the caller the whole body to render, so the card is
 * REPLACED as sessions join it and one dismissal clears them all.
 *
 * Pure except for the clock: it spawns and draws nothing, so the ordering can be exercised
 * without a desktop.
 *
 * @param options - `{ ttlMs }`, default 10 minutes; older entries are forgotten.
 * @returns `{ finish, resume, clear, entries, body, size }`.
 */
export function createFinishAggregator(options = {}) {
  const ttlMs = Number.isFinite(options.ttlMs) && options.ttlMs > 0 ? options.ttlMs : 10 * 60 * 1000
  const sessions = new Map()
  const live = () => {
    const now = Date.now()
    for (const [id, entry] of sessions) if (now - entry.at > ttlMs) sessions.delete(id)
    return [...sessions.values()]
  }
  return {
    /** Record a finished session and return the body for that instant. */
    finish(id, entry) {
      sessions.set(id, { ...entry, at: Date.now() })
      return this.body()
    },
    /**
     * Drop a session that started working again.
     *
     * Returns null when that session was not on the card, so a session that merely starts
     * its next turn does not make the caller redraw an unchanged card (which would kill and
     * respawn the overlay for nothing).
     */
    resume(id) {
      if (!sessions.delete(id)) return null
      return this.body()
    },
    /** Forget everything (the card was dismissed). */
    clear() {
      sessions.clear()
    },
    /** Sessions currently rendered, oldest first. */
    entries() {
      return live()
    },
    /** How many lines the card would show. */
    size() {
      return live().length
    },
    /** One line per session: the label, then what happened. */
    body() {
      const rows = live().sort((a, b) => a.at - b.at)
      return rows.map((row) => normaliseBody(sessionMessage(row.label, row.message)).body).join('\n')
    },
  }
}

/**
 * Which session a notification is about, in one line.
 *
 * Without this a popup says only "Finished after 93s", which is useless the moment two chats
 * are open: the human cannot tell WHICH one wants them. The label is built from the two fields
 * the harness itself uses for session identity - `agent.session.header.cwd` (26 uses inside the
 * harness) and `agent.session.id` (24) - so it needs no service and no guess:
 *
 *     dsh-kit - #5fbab0a6          project and the short session id
 *     dsh-kit - Into the Unknown   when the header happens to carry a title
 *     #5fbab0a6                    no cwd to name
 *     dsh-kit                      no id to quote
 *     ''                           neither, so the caller omits the separator
 *
 * Everything is read defensively and nothing is invented: a field that moved yields a shorter
 * label rather than a wrong one, and a notification is never worth a thrown error.
 *
 * @param agent - The `agent` from an `agent/status` or `user-questions/request` payload.
 * @returns A non-empty label, or '' when the agent carries no usable identity.
 */
export function sessionLabel(agent) {
  let cwd = ''
  let id = ''
  let title = ''
  try {
    cwd = typeof agent?.session?.header?.cwd === 'string' ? agent.session.header.cwd : ''
    const rawId = agent?.session?.id ?? agent?.session?.header?.id
    id = typeof rawId === 'string' ? rawId : ''
    title = typeof agent?.session?.header?.title === 'string' ? agent.session.header.title : ''
  } catch {
    return ''
  }
  const project = cwd.split(/[\\/]+/).filter((part) => part !== '').pop() ?? ''
  const short = id.replace(/^session[-_]/, '').slice(0, 8)
  const name = title.trim() === '' ? (short === '' ? '' : `#${short}`) : title.trim()
  return [project, name].filter((part) => part !== '').join(' - ')
}

/**
 * Prefix a message with the session it came from, or leave it alone.
 *
 * The session goes FIRST, because that is the part a human scans for when several chats are
 * open; the label is dropped entirely rather than joined with a separator when there is none.
 *
 * @param label - {@link sessionLabel}'s output, possibly ''.
 * @param message - What happened, without the session.
 * @returns `label - message`, or just the message.
 */
export function sessionMessage(label, message) {
  const text = typeof message === 'string' ? message : ''
  return typeof label === 'string' && label !== '' ? `${label} - ${text}` : text
}

/** The maximum characters a session label may contribute. */
export const MAX_LABEL_CHARS = 60

/**
 * Choose the X display an overlay should draw on.
 *
 * A harness server commonly inherits a VIRTUAL display: on the machine this was written for,
 * the desktop runs on `:1` (gnome-shell) while the server's environment says `:99` (Xvfb,
 * 1920x1080, nobody watching). Drawing there raises the notification correctly and shows it
 * to no one - the failure mode this function exists to prevent. So a display that is known
 * to be virtual is not accepted as `current`; the lowest-numbered real socket wins, and the
 * caller's own value is the last resort rather than the first choice.
 *
 * Pure on purpose: the caller supplies the sockets and the virtual list, so the rule can be
 * tested without an X server and without scanning `/proc`.
 *
 * @param input - `{ current, nodes, virtual }`. `nodes` are display names like `:0`; `virtual`
 *   is the subset of them known to be virtual.
 * @returns A display name, or null when there is nothing to choose from.
 */
export function chooseDisplay(input = {}) {
  const current = typeof input.current === 'string' && input.current.trim() !== '' ? input.current : null
  const virtual = Array.isArray(input.virtual) ? input.virtual : []
  const nodes = Array.isArray(input.nodes) ? input.nodes : []
  if (current !== null && !virtual.includes(current)) return current
  const real = nodes
    .filter((node) => typeof node === 'string' && !virtual.includes(node))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)))
  if (real.length > 0) return real[0]
  return current ?? (nodes.length > 0 ? nodes[0] : null)
}

/**
 * Collapse whitespace and cut a string to a length a notification can display.
 *
 * @param text - Anything; a non-string is read as an empty string.
 * @param max - Maximum characters. Absent or non-finite: {@link MAX_BODY_CHARS}.
 * @returns A single-line string, at most `max` characters plus the ellipsis, never null.
 */
export function collapse(text, max = MAX_BODY_CHARS) {
  const limit = Number.isFinite(max) && max > 0 ? Math.floor(max) : MAX_BODY_CHARS
  const flat = String(text ?? '').replace(/\s+/g, ' ').trim()
  return flat.length <= limit ? flat : `${flat.slice(0, limit - 1)}…`
}

/**
 * Whether a finished turn deserves a popup.
 *
 * @param input - `{ from, to, startedAt, now, minRunMs }`. `from`/`to` are agent statuses;
 *   `startedAt` is when the agent entered `running`, in milliseconds.
 * @returns True only for a `running -> idle` transition whose run lasted at least `minRunMs`.
 */
export function shouldNotify(input = {}) {
  const { from, to, startedAt, now } = input
  if (from !== 'running' || to !== 'idle') return false
  if (!Number.isFinite(startedAt) || !Number.isFinite(now)) return false
  const minRunMs = Number.isFinite(input.minRunMs) && input.minRunMs > 0 ? input.minRunMs : 0
  const ran = now - startedAt
  return ran >= minRunMs
}

/**
 * A one-line summary of what the agent is asking.
 *
 * @param request - A `user-questions/request` payload: `{ questions: [{ question, header }] }`.
 * @param max - Maximum characters, forwarded to {@link collapse}.
 * @returns The first question, preceded by its heading when there is one. Empty string when
 *   the payload carries no question, which the caller reads as "notify with a generic body".
 */
export function questionSummary(request, max = MAX_BODY_CHARS) {
  const questions = Array.isArray(request?.questions) ? request.questions : []
  const first = questions.find((item) => item !== null && typeof item === 'object')
  if (first === undefined) return ''
  const heading = typeof first.header === 'string' && first.header.trim() !== '' ? `${first.header.trim()}: ` : ''
  const question = typeof first.question === 'string' ? first.question : ''
  const suffix = questions.length > 1 ? ` (+${questions.length - 1} more)` : ''
  return collapse(`${heading}${question}${suffix}`, max)
}

/**
 * Whether a notification event belongs to a core chat session.
 *
 * Three independent marks of a child, because one of them is routinely absent: a `delegate_task`
 * child carries `delegationDepth: 1`, but a `subagent`/`subagent_fork` child can report depth 0
 * while still naming a `parentSession` and `origin: 'subagent'`. Testing depth alone is what let
 * a helper's turn pop a notification the human never asked for.
 *
 * @param agent - The agent named by an event payload.
 * @returns True when the agent is a root/core chat agent.
 */
export function isCoreAgent(agent) {
  const header = agent?.session?.header ?? {}
  const depth = Number(header.delegationDepth ?? 0)
  if (Number.isFinite(depth) && depth > 0) return false
  const parent = header.parentSession ?? agent?.parentSession
  if (typeof parent === 'string' && parent !== '') return false
  if (header.origin === 'subagent' || agent?.origin === 'subagent') return false
  return true
}
