import { APP_NAME, collapse, normaliseBody } from './notify-text.mjs'
import { DEFAULT_DISMISS_MS, OVERLAY_PYTHON_SCRIPT, WINDOWS_OVERLAY_SCRIPT, WINDOWS_SCRIPT, WINDOWS_APP_ID } from './overlay-scripts.mjs'

/**
 * The platform family this module knows how to notify.
 *
 * @param platform - A `process.platform` value.
 * @returns `linux`, `windows`, `macos`, or null when nothing is known for it.
 */
export function platformFamily(platform) {
  if (platform === 'win32') return 'windows'
  if (platform === 'darwin') return 'macos'
  if (typeof platform === 'string' && platform.length > 0) return 'linux'
  return null
}

/**
 * Build the command that raises one desktop notification.
 *
 * @param input - `{ platform, style, title, body, url, slotsDir, dismissMs, pythonPath,
 *   notifySendPath, powershellPath, appId }`. The path overrides exist because a plugin cannot
 *   assume where a launcher lives; they are the only absolute paths this function will ever use,
 *   and they come from the caller's configuration. `style` is `overlay` (a borderless
 *   always-on-top window in the top-right corner) or `daemon` (the platform's own notification
 *   mechanism); macOS has no positioned overlay through `osascript`, so it falls back to
 *   `daemon` there and says so. `url` is what a click on the notification opens - the RUNNING
 *   GUI, so no second server is started - and `slotsDir` is where concurrent notifications
 *   claim a stack row so they cannot overlap.
 * @returns `{ command, args, env }` to spawn with `shell: false`, or null on a platform with no
 *   notifier. `env` carries the TEXT - always, because the text is never interpolated into a
 *   command string - and is meant to be merged over the process environment.
 */
export function notificationCommand(input = {}) {
  const family = platformFamily(input.platform)
  const title = collapse(input.title ?? APP_NAME, 120)
  // One line per finished session: the line breaks are the aggregation, so they survive.
  const { body, lines } = normaliseBody(input.body ?? '')
  const dismissMs = Number.isFinite(input.dismissMs) && input.dismissMs >= 0 ? Math.floor(input.dismissMs) : DEFAULT_DISMISS_MS
  const overlay = input.style !== 'daemon'
  const url = typeof input.url === 'string' ? input.url : ''
  const slotsDir = typeof input.slotsDir === 'string' ? input.slotsDir : ''
  const overlayEnv = {
    DSH_NOTIFY_TITLE: title,
    DSH_NOTIFY_BODY: body,
    DSH_NOTIFY_LINES: String(lines),
    DSH_NOTIFY_MS: String(dismissMs),
    DSH_NOTIFY_URL: url,
    DSH_NOTIFY_SLOTS: slotsDir,
  }
  if (overlay && family === 'windows') {
    return {
      command: typeof input.powershellPath === 'string' && input.powershellPath !== '' ? input.powershellPath : 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_OVERLAY_SCRIPT],
      env: overlayEnv,
    }
  }
  if (overlay && family === 'linux') {
    return {
      command: typeof input.pythonPath === 'string' && input.pythonPath !== '' ? input.pythonPath : 'python3',
      args: ['-c', OVERLAY_PYTHON_SCRIPT],
      env: overlayEnv,
    }
  }
  if (family === 'windows') {
    // The DAEMON path (style: daemon, or a macOS overlay that has no positioned form).
    return {
      command: typeof input.powershellPath === 'string' && input.powershellPath !== '' ? input.powershellPath : 'powershell.exe',
      args: ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_SCRIPT],
      env: {
        DSH_NOTIFY_TITLE: title,
        DSH_NOTIFY_BODY: body,
        DSH_NOTIFY_APPID: typeof input.appId === 'string' && input.appId !== '' ? input.appId : WINDOWS_APP_ID,
      },
    }
  }
  if (family === 'macos') {
    // AppleScript string quoting: a backslash or a quote inside the text is escaped, and the
    // text never reaches a shell - `osascript -e` receives it as one argv element.
    const quoted = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`
    return {
      command: 'osascript',
      args: ['-e', `display notification ${quoted(body)} with title ${quoted(title)}`],
      env: {},
    }
  }
  if (family === 'linux') {
    return {
      command: typeof input.notifySendPath === 'string' && input.notifySendPath !== '' ? input.notifySendPath : 'notify-send',
      // `-a` attributes the popup to the app rather than to the launcher, `-u normal` keeps it
      // out of the "critical" style, `-r` reuses ONE bubble id so an aggregated update replaces
      // the previous card instead of stacking a second one, and the two text arguments are
      // argv elements: no shell, so a quote in a question is a character, not a syntax break.
      args: ['-a', APP_NAME, '-u', 'normal', '-t', String(dismissMs), '-r', '4242', title, body],
      env: {},
    }
  }
  return null
}
