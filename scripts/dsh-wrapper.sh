#!/usr/bin/env bash
# dsh wrapper (installed by dsh-kit): pin the Node 24 runtime and make a plain
# `dsh web` the ONLY command a human needs - it converges the machine on the kit,
# refuses to boot a stale profile, and restarts on request.
#
# WHY THIS EXISTS
#   The harness composes a profile once, at boot. A kit change (a repacked plugin,
#   a new profile row) therefore needs an install/restart pair. Running it here
#   means every launch is that pair, without anyone remembering.
#
# WHAT IT DECIDES, AND ON WHOSE ANSWER
#   It asks `kit-update --check --json` - the one owner of "is this machine the
#   kit" and "does a server answer on the profile port" - and then takes exactly
#   one of three paths:
#     no drift            -> exec the harness (fast, touches nothing)
#     drift, port free    -> apply, verify the remaining plan is empty, then exec. The
#                            harness is skipped (--no-harness) unless the check's plan
#                            names install-harness: a kit that pins another harness is
#                            one drift a boot cannot survive.
#     drift, server live  -> REFUSE (exit 1): booting now would run the profile the
#                            machine already had, which is the failure this file
#                            exists to prevent. `dsh web --restart` does the whole
#                            sequence: stop the server, converge, start.
#
#   It used to guess with `pgrep -f "node .*(bin\.js|dsh) web"`: any match printed
#   "kit update skipped" and the launch went ahead on the old profile. That is how
#   a machine stayed two orchestrator builds behind its own tree with no warning.
#   The port probe in kit-update is the measurement; a second, string-shaped answer
#   here would be the "rule lives in two places" defect this kit keeps paying for.
#
# SAFETY AND ESCAPES
#   - DSH_KIT_BOOT=0 skips the whole decision and execs the harness as-is.
#   - DSH_KIT_DIR overrides the kit location; DSH_HOME overrides the harness home.
#   - Divergence is decided by kit-update (content hashes), never by this script.
#   - A failed convergence prints one line and exits 1: booting the previous
#     profile after a failed apply is a silent stale start, not a rescue.
#   - Every decision is appended to <DSH_HOME>/kit-boot.log, so a refused or
#     skipped boot leaves a record instead of a mystery.
# The kit's node and npm prefix when the machine has them, else the node and the npm global
# bin this shell resolves. A hardcoded ~/.npm/node made this file unrunnable on a machine whose
# node comes from nvm: the path the installer wrote never existed, so every launch died at the
# exec below with "not found" before any convergence could happen.
NODE="$HOME/.npm/node/bin/node"
[ -x "$NODE" ] || NODE="$(command -v node 2>/dev/null || true)"
if [ -z "$NODE" ] || [ ! -x "$NODE" ]; then
  echo "dsh: Node.js not found - install Node >= 24.9.0 first." >&2
  exit 1
fi
KIT="${DSH_KIT_DIR:-@KIT_DIR@}"
if [ -n "${DSH_HOME:-}" ]; then
  HOME_DIR="$DSH_HOME"
elif [ ! -d "$HOME/.dsh/profiles" ] && [ -d "$HOME/.npm/dsh/profiles" ]; then
  HOME_DIR="$HOME/.npm/dsh"
else
  HOME_DIR="$HOME/.dsh"
fi
# The harness ENTRY is the JavaScript file behind the npm shim named dsh. Never call that name
# here: this file is installed as dsh and would recurse. The shim sits next to node when node
# belongs to the npm prefix; otherwise take the first dsh on PATH that is not this file.
ENTRY="$(readlink -f "$(dirname "$NODE")/dsh" 2>/dev/null || true)"
if [ -z "$ENTRY" ] || [ ! -f "$ENTRY" ]; then
  SELF="$(readlink -f "$0" 2>/dev/null || printf '%s' "$0")"
  OLD_IFS="$IFS"
  IFS=:
  for dir in $PATH; do
    [ -n "$dir" ] || continue
    candidate="$dir/dsh"
    [ -f "$candidate" ] || continue
    [ "$(readlink -f "$candidate" 2>/dev/null || printf '%s' "$candidate")" = "$SELF" ] && continue
    ENTRY="$(readlink -f "$candidate" 2>/dev/null || printf '%s' "$candidate")"
    break
  done
  IFS="$OLD_IFS"
fi
if [ -z "$ENTRY" ] || [ ! -f "$ENTRY" ]; then
  echo "dsh: cannot find the installed harness - run install.sh first." >&2
  exit 1
fi
LOG="$HOME_DIR/kit-boot.log"

log_line() {
  mkdir -p "$(dirname "$LOG")" 2>/dev/null
  printf '%s %s\n' "$(date -Is 2>/dev/null || date)" "$*" >>"$LOG" 2>/dev/null
}

# `--restart` (and its historical spelling `--kit-restart`) is this wrapper's flag,
# not the harness's: take it out of the argument list wherever it sits and keep every
# other argument byte-for-byte. Both spellings are consumed because the refusal
# message and the procedure tell the human `dsh web --restart`; a flag the code does
# not parse is a message that teaches a command which does nothing.
RESTART=0
KEPT=""
for arg in "$@"; do
  case "$arg" in
    --kit-restart|--restart) RESTART=1 ;;
    *) KEPT="$KEPT
$arg" ;;
  esac
done
OLD_IFS=$IFS
IFS='
'
set -f
# shellcheck disable=SC2086 # deliberate: one argument per line, spaces preserved
set -- $KEPT
set +f
IFS=$OLD_IFS

# Only a boot has a profile to converge; `dsh --version` and the CLI subcommands
# must not pay for a convergence they cannot use.
SUBCOMMAND="${1:-}"
PORT=""
prev=""
for arg in "$@"; do
  case "$prev" in --port) PORT="$arg" ;; esac
  case "$arg" in --port=*) PORT="${arg#--port=}" ;; esac
  prev="$arg"
done

if [ "${DSH_KIT_BOOT:-1}" = "0" ] || [ "$SUBCOMMAND" != "web" ] || [ ! -f "$KIT/scripts/kit-update.mjs" ]; then
  # The phone needs the one-time token line the server prints at boot; write it where
# start.ps1/start.sh write it, from the launcher the human actually types.
URL_FILE="$HOME_DIR/web-url.txt"
: > "$URL_FILE"
"$NODE" "$ENTRY" "$@" 2>&1 | while IFS= read -r line; do
  printf '%s\n' "$line"
  case "$line" in
    "dsh web: "*) printf '%s' "${line#dsh web: }" > "$URL_FILE" ;;
  esac
done
code=${PIPESTATUS[0]}
exit "$code"
fi

# Every launch leaves a line before it does anything else. Refusals were logged, launches
# were not - so a launcher retrying `dsh web` in a loop left NO trace in this file while it
# burned a core, and the only evidence was a screenshot of `htop`.
log_line "launch: pid $$ args '$*' port ${PORT:-default}"

check_kit() {
  if [ -n "$PORT" ]; then set -- "$@" --port "$PORT"; fi
  "$NODE" "$KIT/scripts/kit-update.mjs" --check --json --kit "$KIT" --home "$HOME_DIR" "$@"
}

# An unavailable initial check is not evidence of drift. After an apply,
# however, we must positively verify the result before launching.
STATUS=$(
  check_kit 2>/dev/null |
  "$NODE" -e '
    let raw = ""
    process.stdin.setEncoding("utf8")
    process.stdin.on("data", (chunk) => { raw += chunk })
    process.stdin.on("end", () => {
      try {
        const report = JSON.parse(raw)
        const server = report.server ?? {}
        const pids = Array.isArray(server.pids) ? server.pids.join(",") : ""
        const pending = Array.isArray(report.plan) && report.plan.some((row) => row && row.action === "install-harness") ? "harness" : "harness-ok"
        process.stdout.write([report.drift ? "drift" : "clean", server.running ? "up" : "down", pids, server.port ?? "", pending].join("\t"))
      } catch {
        process.stdout.write("unknown\t\t\t\t")
      }
    })
  '
)
STATE=$(printf '%s' "$STATUS" | cut -f1)
SERVER=$(printf '%s' "$STATUS" | cut -f2)
PIDS=$(printf '%s' "$STATUS" | cut -f3)
SERVER_PORT=$(printf '%s' "$STATUS" | cut -f4)
HARNESS_PENDING=$(printf '%s' "$STATUS" | cut -f5)

# One apply for both paths. "full" lets kit-update install the pinned harness; "profile"
# skips it (the fast path). The harness is the one step kit-update refuses while any server
# runs, so both callers below are reached only after the port check says "down".
apply_kit() {
  HARNESS_ARG="--no-harness"
  [ "$1" = "full" ] && HARNESS_ARG=""
  if [ -n "$PORT" ]; then
    "$NODE" "$KIT/scripts/kit-update.mjs" --apply $HARNESS_ARG --no-tools --keep-model-config --kit "$KIT" --home "$HOME_DIR" --port "$PORT" >>"$LOG" 2>&1
  else
    "$NODE" "$KIT/scripts/kit-update.mjs" --apply $HARNESS_ARG --no-tools --keep-model-config --kit "$KIT" --home "$HOME_DIR" >>"$LOG" 2>&1
  fi || return 1
  # A successful installer exit alone does not mean every pending action ran.
  # Keep pipefail local: a failed check must not pass even if it printed JSON.
  (
    set -o pipefail
    check_kit $HARNESS_ARG --no-tools | "$NODE" -e '
      const report = JSON.parse(require("node:fs").readFileSync(0, "utf8"))
      if (report.ok !== true || !Array.isArray(report.plan) || report.plan.length) {
        console.error("dsh: update verification failed; expected an empty plan")
        process.exitCode = 1
      }
    '
  ) >>"$LOG" 2>&1
}

converge() {
  log_line "converge start (drift, server ${1}, harness ${HARNESS_PENDING:-unknown})"
  # THE LAUNCHER SAYS IT IS WORKING. Every line of the convergence goes to the log, so a
  # plugin install that waits on the network for minutes looked exactly like a command that
  # hung: measured 2026-12-19, over two minutes of silence on the terminal while pnpm retried.
  # One line, before the work, names the wait and where to watch it.
  echo "dsh: the kit changed, converging now - progress in $LOG" >&2
  if [ "$HARNESS_PENDING" = "harness" ]; then
    apply_kit full
  else
    apply_kit profile
  fi
  if [ $? -eq 0 ]; then
    log_line "converge ok"
    return 0
  fi
  log_line "converge FAILED"
  echo "dsh: kit convergence failed - see $LOG" >&2
  echo "dsh: refusing to boot the previous profile. Fix the kit, or run 'DSH_KIT_BOOT=0 dsh web' to boot it anyway." >&2
  exit 1
}

stop_running_server() {
  # Stop the server the check named, wait for the port to go quiet, then let the boot
  # proceed. The wait asks the same check, so nothing here guesses.
  log_line "restart requested: stopping server pids ${PIDS:-?}"
  for pid in $(printf '%s' "$PIDS" | tr ',' ' '); do
    kill -TERM "$pid" 2>/dev/null || true
  done
  tries=0
  still=up
  while [ "$tries" -lt 40 ]; do
    sleep 0.5
    tries=$((tries + 1))
    still=$(
      check_kit 2>/dev/null |
      "$NODE" -e '
        let raw = ""
        process.stdin.setEncoding("utf8")
        process.stdin.on("data", (chunk) => { raw += chunk })
        process.stdin.on("end", () => {
          try { process.stdout.write((JSON.parse(raw).server ?? {}).running ? "up" : "down") } catch { process.stdout.write("down") }
        })
      '
    )
    [ "$still" = "down" ] && break
  done
  if [ "$still" = "up" ]; then
    log_line "restart FAILED: server did not stop"
    echo "dsh: the running dsh web server did not stop after 20s - stopping it by hand is the only safe next step." >&2
    exit 1
  fi
  SERVER=down
  log_line "restart: server stopped"
}

# `--restart` asks for a restart even when the kit is already converged, so the stop
# happens before the state is judged: the boot that follows must find the port free.
if [ "$RESTART" = "1" ] && [ "$SERVER" = "up" ]; then
  stop_running_server
fi

# ONE OWNER OF THE PORT. `dsh web` starts a second server next to a live one without a word,
# and every extra server is a whole process tree with its own client connections and its own
# share of CPU - the owner then sees "several processes, one of them eating the CPU" instead
# of an interface. So a launch that finds the port already served does not start a second one.
#
# The exit code is the difference between a launcher that waits and a launcher that spins:
#   - the kit is already converged (state "clean"): the request is SATISFIED by the running
#     server, so this exits 0. Any supervisor that retries "until it works" stops here instead
#     of respawning a process per second, and the port keeps its single owner.
#   - the kit has changes (state "drift"): a human decision is needed (replace the server),
#     so it exits 1 and says so - that is a real refusal, not a satisfied request.
# This is the only place the one-owner rule is enforced: `--restart` cleared the port above,
# so both branches below see the truth of the port, not a remembered value.
if [ "$SERVER" = "up" ]; then
  if [ "$STATE" = "drift" ]; then
    log_line "refused: drift with a live server on port ${SERVER_PORT:-?} (pids ${PIDS:-?})"
    echo "dsh: a dsh web server is already running on port ${SERVER_PORT:-?} (pid ${PIDS:-?}), and the kit has changes it does not carry." >&2
    echo "dsh: booting a second server would serve the old profile twice - refusing." >&2
    echo "dsh: run 'dsh web --restart' to replace it, or 'dsh web --port <other>' to run a second instance on purpose." >&2
    exit 1
  fi
  # Already running and already converged: this launch has nothing to do. Log it once per
  # few seconds, not once per retry, so a supervisor loop cannot fill the log or the disk.
  REFUSAL_STAMP="${DSH_HOME:-$HOME_DIR}/kit-boot.last-served"
  NOW=$(date +%s)
  LAST=0
  [ -f "$REFUSAL_STAMP" ] && LAST=$(cat "$REFUSAL_STAMP" 2>/dev/null || echo 0)
  case "$LAST" in ''|*[!0-9]*) LAST=0 ;; esac
  if [ $((NOW - LAST)) -ge 5 ]; then
    printf '%s' "$NOW" >"$REFUSAL_STAMP" 2>/dev/null || true
    log_line "already running: port ${SERVER_PORT:-?} serves a dsh web (pids ${PIDS:-?}); nothing to do"
  fi
  echo "dsh: a dsh web server is already running on port ${SERVER_PORT:-?} (pid ${PIDS:-?})." >&2
  echo "dsh: nothing to do - run 'dsh web --restart' to replace it, or 'dsh web --port <other>' for a second instance on purpose." >&2
  exit 0
fi

# LAUNCH STORM GUARD. A launcher outside this script that retries `dsh web` "until it works"
# never meets the port check: each attempt dies before it can bind, so the port is free again
# when the next one asks. The machine then respawns a whole harness per second - the owner
# sees a shell at 142 % CPU and a herd of short-lived servers, and this file records nothing.
# The signature is time, not state: a second `web` launch inside STORM_WINDOW seconds, with the
# port free, means the previous one did not survive. Refuse that one instead of feeding the
# loop, and name the launcher as the thing to fix. `--restart` and an explicit `--port` stay
# outside the guard: those are deliberate one-shot requests.
STORM_WINDOW=10
STORM_STAMP="$HOME_DIR/kit-boot.last-launch"
if [ "$RESTART" != "1" ] && [ -z "$PORT" ]; then
  STORM_NOW=$(date +%s)
  STORM_LAST=0
  [ -f "$STORM_STAMP" ] && STORM_LAST=$(cat "$STORM_STAMP" 2>/dev/null || echo 0)
  case "$STORM_LAST" in ''|*[!0-9]*) STORM_LAST=0 ;; esac
  STORM_ELAPSED=$((STORM_NOW - STORM_LAST))
  if [ "$STORM_LAST" -ne 0 ] && [ "$STORM_ELAPSED" -lt "$STORM_WINDOW" ]; then
    log_line "refused: port ${SERVER_PORT:-?} is free but a launch started ${STORM_ELAPSED}s ago (storm window ${STORM_WINDOW}s)"
    echo "dsh: another 'dsh web' started ${STORM_ELAPSED}s ago and is no longer running." >&2
    echo "dsh: refusing a third start - that pattern is a launcher retrying in a loop, not a boot." >&2
    echo "dsh: stop the loop (a script or supervisor calling 'dsh web'), wait ${STORM_WINDOW}s, and run it once by hand." >&2
    exit 1
  fi
  printf '%s' "$STORM_NOW" >"$STORM_STAMP" 2>/dev/null || true
fi

case "$STATE" in
  clean)
    # Nothing to do: the machine is the kit.
    ;;
  drift)
    converge "$SERVER"
    ;;
  *)
    echo "dsh: could not read the kit state from $KIT/scripts/kit-update.mjs - booting as-is (see $LOG)" >&2
    log_line "unknown kit state; booting as-is"
    ;;
esac

# THE HARNESS PIN IS THE ONE DRIFT A BOOT CANNOT SURVIVE. A profile written for the pinned
# harness booted on the previous one loses rows in a way that looks like a broken kit, so a
# pin mismatch converges here too - before the exec, with the port free. The plan is
# kit-update's answer (the single owner of the version comparison), and it is visible only
# because the check above runs without --no-harness.
if [ "$HARNESS_PENDING" = "harness" ] && [ "$STATE" = "clean" ]; then
  log_line "harness pin pending; full convergence"
  if apply_kit full; then
    log_line "harness pin installed"
  else
    log_line "harness pin convergence FAILED"
    echo "dsh: the kit pins a harness this machine does not have, and installing it failed - see $LOG" >&2
    echo "dsh: refusing to boot the previous profile. Fix the kit, or run 'DSH_KIT_BOOT=0 dsh web' to boot it anyway." >&2
    exit 1
  fi
fi

# Repair Web assets after a same-version npm reinstall too. Never restart a server here.
if [ -f "$KIT/scripts/harness-web-ui.mjs" ]; then
  "$NODE" "$KIT/scripts/harness-web-ui.mjs" --apply --port "${PORT:-3080}" >>"$LOG" 2>&1 ||
    echo "dsh: Web UI optimization not applied; see $LOG" >&2
fi

# EGRESS HOOK: a machine can need the harness's model traffic to leave by a specific path -
# here a selective proxy whose OpenAI/ChatGPT destinations go through a VPN the rest of the
# machine does not use. The kit stays portable, so the variables live in a machine-owned file,
# and they are applied only while that proxy's port answers: a stopped proxy must not break
# every model call. The port is declared in the file as "# dsh-egress-port: <port>".
EGRESS_ENV_FILE="${DSH_EGRESS_ENV_FILE:-$HOME/.config/dsh/egress.env}"
if [ -f "$EGRESS_ENV_FILE" ]; then
  EGRESS_PORT=$(sed -n 's/^# dsh-egress-port:[[:space:]]*//p' "$EGRESS_ENV_FILE" | head -n 1)
  if [ -n "$EGRESS_PORT" ] && command -v bash >/dev/null 2>&1 && timeout 1 bash -c "exec 3<>/dev/tcp/127.0.0.1/$EGRESS_PORT" 2>/dev/null; then
    set -a
    . "$EGRESS_ENV_FILE"
    set +a
  fi
fi

# THE LAUNCH FACTS THE STATE CORE RECORDS (ARCH-DRIFT-1). The profile fingerprint is measured
# HERE, before exec, from the files this launch is about to load: an install that lands later
# changes the disk, not this process's record. kit-update owns that fingerprint so the installer
# and the launcher cannot disagree about what it covers. The same DSH_HOME the wrapper converged
# is exported, because the harness's own default home is not this file's default.
DSH_HOME="$HOME_DIR"
DSH_LAUNCH_CWD="${DSH_LAUNCH_CWD:-$PWD}"
# The state ledger belongs to the kit, not to the directory the human happened to stand in.
DSH_PROJECT_ROOT="${DSH_PROJECT_ROOT:-$KIT}"
DSH_LAUNCH_STARTED_AT="${DSH_LAUNCH_STARTED_AT:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}"
# THE SURFACE IS DECLARED HERE, NOT RE-PARSED. The harness rewrites `web` into `--profile web`
# before the profile composes, so the application's command line no longer carries it (D1).
# This block runs only on the `web` path above, so the launcher states what it started.
DSH_LAUNCH_SURFACE="${DSH_LAUNCH_SURFACE:-web}"
# The tailnet name is machine state: refresh it on every boot, not only on drift.
if [ -f "$KIT/scripts/kit-update.mjs" ]; then
  "$NODE" "$KIT/scripts/kit-update.mjs" --tailnet-row --home "$HOME_DIR" --profile web >>"$LOG" 2>&1 || true
fi
# Capture only the package this entry point will actually start.
DSH_LOADED_HARNESS_VERSION=$("$NODE" -e 'try{const p=require(require("path").resolve(require("path").dirname(process.argv[1]),"../package.json"));if(p.name==="@deepseek-ai/dsh"&&typeof p.version==="string")process.stdout.write(p.version)}catch{}' "$ENTRY" 2>/dev/null || true)
export DSH_LOADED_HARNESS_VERSION
# One measurement, two exports: the same kit-update call yields the profile fingerprint and the
# versions of the plugin rows the profile mounts. The process never asks the loader (it does not
# expose the composition at readiness); a launch outside this wrapper leaves both unset and the
# start event records null on both fields.
if [ -z "${DSH_LOADED_PROFILE_HASH:-}" ] || [ -z "${DSH_LOADED_PLUGINS:-}" ]; then
  LAUNCH_STATE=$("$NODE" "$KIT/scripts/kit-update.mjs" --profile-hash --json --home "$HOME_DIR" --profile "${DSH_PROFILE:-web}" 2>/dev/null || true)
  if [ -n "$LAUNCH_STATE" ]; then
    if [ -z "${DSH_LOADED_PROFILE_HASH:-}" ]; then
      DSH_LOADED_PROFILE_HASH=$(printf '%s' "$LAUNCH_STATE" | "$NODE" -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{try{const v=JSON.parse(s).profileHash;if(typeof v==="string"&&v!=="")process.stdout.write(v)}catch{}})')
    fi
    if [ -z "${DSH_LOADED_PLUGINS:-}" ]; then
      DSH_LOADED_PLUGINS=$(printf '%s' "$LAUNCH_STATE" | "$NODE" -e 'let s="";process.stdin.on("data",(d)=>s+=d).on("end",()=>{try{const v=JSON.parse(s).pluginVersions;if(v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).length>0)process.stdout.write(JSON.stringify(v))}catch{}})')
    fi
  fi
fi
export DSH_HOME DSH_PROJECT_ROOT DSH_LAUNCH_CWD DSH_LAUNCH_STARTED_AT DSH_LAUNCH_SURFACE
if [ -n "${DSH_LOADED_PROFILE_HASH:-}" ]; then export DSH_LOADED_PROFILE_HASH; fi
if [ -n "${DSH_LOADED_PLUGINS:-}" ]; then export DSH_LOADED_PLUGINS; fi

# SESSION VAULT BEFORE THE HARNESS OPENS THE STORE.
# A harness update or a restart stops the server, and this is the only moment the
# launcher can read the store without a writer. restore-latest puts back every log
# the live home lacks, check names anything no snapshot holds, snapshot records the
# state this boot starts from. The watcher then covers deletion while the server
# runs: on POSIX unlink succeeds against an open file, so a handle lock (the Windows
# guard) cannot stop it; the copy outside the home can.
VAULT="$HOME/.cache/dsh-kit/session-backups"
SESSION_BACKUP="$KIT/scripts/session-backup.mjs"
if [ -f "$SESSION_BACKUP" ]; then
  "$NODE" "$SESSION_BACKUP" restore-latest --home "$HOME_DIR" --backup "$VAULT" --quiet >>"$LOG" 2>&1 || true
  "$NODE" "$SESSION_BACKUP" check --home "$HOME_DIR" --backup "$VAULT" --quiet >>"$LOG" 2>&1 || true
  "$NODE" "$SESSION_BACKUP" snapshot --home "$HOME_DIR" --backup "$VAULT" --quiet >>"$LOG" 2>&1 || true
fi
SESSION_WATCH="$KIT/scripts/session-watch.mjs"
if [ -f "$SESSION_WATCH" ] && [ "${DSH_KIT_WATCH:-1}" != "0" ]; then
  ( nohup "$NODE" "$SESSION_WATCH" --home "$HOME_DIR" --backup "$VAULT" >>"$LOG" 2>&1 & ) || true
fi

# pnpm VERSION FOR THE PROFILE'S NODE_MODULES. The profile is built with the pinned
# pnpm major (install.ps1/install.sh); the machine's default pnpm may be a different
# major, and `dsh plugin ... add` runs whatever `pnpm` PATH resolves. Another major
# refuses the store (pnpm appends its own store-version segment under the store
# directory), so the pinned version is put in front of PATH for this process and its
# children only: every other project keeps its own pnpm.
PNPM_PIN='@PNPM_VERSION@'
if [ -n "$PNPM_PIN" ] && [ "$PNPM_PIN" != "@PNPM_VERSION@" ] && command -v corepack >/dev/null 2>&1; then
  PNPM_SHIM_DIR="$HOME_DIR/bin/pnpm-$PNPM_PIN"
  mkdir -p "$PNPM_SHIM_DIR"
  printf '#!/bin/sh\nexec corepack pnpm@%s "$@"\n' "$PNPM_PIN" >"$PNPM_SHIM_DIR/pnpm"
  chmod +x "$PNPM_SHIM_DIR/pnpm"
  PATH="$PNPM_SHIM_DIR:$PATH"
  export PATH
fi

exec "$NODE" "$ENTRY" "$@"
