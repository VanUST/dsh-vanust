/**
 * PURPOSE
 *   Decide WHEN to raise a desktop notification and build the exact command that raises it, *   for Linux and Windows (and macOS, which costs four lines more). The decision and the *   command are pure functions so both can be tested without a desktop, a shell or a *   notification daemon: the plugin that wires them to harness events contains no logic worth
 *   testing twice.
 *
 *   What this module refuses to do on purpose: it never builds a shell string. Every argument
 *   is passed as an argv element to a direct spawn, and the notification TEXT travels in
 *   environment variables, because a command line assembled from a model-authored summary is
 *   an injection waiting for a quote character.
 *
 * INPUTS
 *   `shouldNotify({ from, to, startedAt, now, minRunMs })` - two consecutive agent statuses.
 *   `notificationCommand({ platform, title, body })` - the platform to speak to.
 *   `questionSummary(request, max)` - a `user-questions/request` payload.
 *
 * OUTPUTS
 *   `shouldNotify` -> boolean. A turn that ran for less than `minRunMs` is not worth a popup.
 *   `notificationCommand` with `style: 'overlay'` (the default) -> an always-on-top window in
 *     the top-right corner; `style: 'daemon'` -> the platform's own notification. A zero
 *     `dismissMs` means the overlay waits for the human instead of expiring.
 *   `notificationCommand` -> `{ command, args, env }`, or null on a platform with no notifier
 *     this deployment knows. `env` is merged ON TOP of the process environment by the caller.
 *   `questionSummary` -> a one-line string, whitespace-collapsed and truncated; never throws,
 *     including for a payload with no questions at all.
 *
 * KEYWORDS
 *   notification, notify-send, toast, powershell, desktop, turn finished, user question,
 *   cross-platform, argv-not-shell
 *
 * BEHAVIOUR ON EDGE CASES
 *   - `startedAt` unknown (a status seen without the other one): the finish is not announced,
 *     because a popup saying "finished" for a turn nobody saw start is noise.
 *   - `now < startedAt` (a clock step): treated as a zero-length run and suppressed.
 *   - `minRunMs` absent or negative: treated as 0, so every finished turn notifies.
 *   - Notification text: truncated at 200 characters AFTER whitespace is collapsed, so a
 *     multi-line question cannot arrive as a wall of text.
 *   - Windows: if the WinRT toast calls are unavailable (an old PowerShell), the script falls
 *     back to a tray balloon, so the notification is not silently lost.
 *   - `notify-send` missing on the host: the caller's spawn fails and is swallowed; a machine
 *     with no notifier loses the popup, never a turn.
 * ACCEPTS: R-LIFECYCLE
 * PROOF: none
 */

export {
  APP_NAME, MAX_BODY_CHARS, MAX_LINE_CHARS, MAX_BODY_LINES, normaliseBody, createFinishAggregator,
  sessionLabel, sessionMessage, MAX_LABEL_CHARS, chooseDisplay, collapse, shouldNotify, questionSummary, isCoreAgent,
} from './lib/notify-text.mjs'
export {
  DEFAULT_DISMISS_MS, OVERLAY_WIDTH, OVERLAY_HEIGHT, OVERLAY_PITCH, OVERLAY_MARGIN, OVERLAY_MAX_SLOTS,
  SLOT_STALE_SECONDS, firstFreeSlot, OVERLAY_PYTHON_SCRIPT, WINDOWS_OVERLAY_SCRIPT, WINDOWS_APP_ID, WINDOWS_SCRIPT,
} from './lib/overlay-scripts.mjs'
export { platformFamily, notificationCommand } from './lib/notify-command.mjs'
