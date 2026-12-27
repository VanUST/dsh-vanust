# dsh wrapper (installed by dsh-kit): check the machine against the kit before the
# harness boots, so a plain 'dsh web' is also the moment the machine catches up.
# Windows counterpart of the $DSH_HOME/bin/dsh wrapper install.sh writes.
#
# WHY THIS EXISTS
#   The harness composes a profile once, at boot. A kit change (a repacked plugin, a
#   new profile row, a fix) therefore needs an install/restart pair. On Linux the
#   wrapper in $DSH_HOME/bin is that pair; without this file Windows had no wrapper at
#   all, so convergence happened exactly when a server was most likely running.
#
# WHAT IT DOES (only for the 'web' subcommand)
#   1. asks kit-update --check (read-only) what is pending - harness and external tools
#      are left out, so a launch stays fast and offline,
#   2. no server running:
#        pending changes -> applies automatically, verifies, then boots;
#        no changes      -> boots.
#   3. a server already answers on the requested port:
#        no changes      -> prints that it is already running and exits 0;
#        pending changes -> explains that a restart ends its sessions, asks once,
#                           stops that server, applies, then boots the new version.
#
# SAFETY
#   - Never edits the profile under a live server: it stops the server first, and it
#     refuses outright when this process is itself a descendant of a dsh web server
#     (an agent running 'dsh web' must not kill the session that hosts it).
#   - DSH_KIT_BOOT=0 skips the convergence entirely.
#   - DSH_KIT_DIR overrides the kit location (baked in below at install time).
#   - Output goes to <DSH_HOME>\kit-boot.log; a failed update does not boot a
#     half-applied profile - it reports and exits 1.
#   - No -NoOpen here: the wrapper is a launcher, so 'dsh web' keeps its own default.
$ErrorActionPreference = 'Stop'

$Kit = if ($env:DSH_KIT_DIR) { $env:DSH_KIT_DIR } else { '@KIT_DIR@' }
# ONE HOME: $env:DSH_HOME as the explicit override, otherwise ~/.dsh; the legacy ~/.npm/dsh
# is an alias only when ~/.dsh has no profiles directory and the legacy home does (so an
# installed machine keeps booting). A missing home is recreated at the chosen path, never
# silently replaced by an unrelated directory.
$dshHome = if ($env:DSH_HOME) {
  $env:DSH_HOME
} else {
  $canonical = Join-Path $env:USERPROFILE '.dsh'
  $legacy = Join-Path $env:USERPROFILE '.npm\dsh'
  if (-not (Test-Path (Join-Path $canonical 'profiles')) -and (Test-Path (Join-Path $legacy 'profiles'))) { $legacy } else { $canonical }
}
if ($dshHome.TrimEnd('\') -eq $env:USERPROFILE.TrimEnd('\')) {
  [Console]::Error.WriteLine("dsh: DSH_HOME is the user profile ($dshHome); set it to the harness home, e.g. $env:USERPROFILE\.dsh")
  exit 1
}
$port = if ($env:PORT) { [string]$env:PORT } else { '3080' }
for ($i = 0; $i -lt $args.Count - 1; $i++) {
  if ($args[$i] -eq '--port') { $port = [string]$args[$i + 1] }
}
$log = Join-Path $dshHome 'kit-boot.log'
New-Item -ItemType Directory -Force -Path $dshHome | Out-Null
$vault = Join-Path (Join-Path $Kit '.cache') 'session-backups'

# DELETION GUARD FIRST: start it before the update step can touch anything, so the session
# logs and the snapshots are already un-deletable while the launcher converges the kit.
$guard = Join-Path (Join-Path $Kit 'scripts') 'session-guard.ps1'
if ((Test-Path $guard) -and $env:DSH_KIT_GUARD -ne '0') {
  $running = Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*session-guard.ps1*' -and $_.CommandLine -like ('*' + $dshHome + '*') }
  if (-not $running) {
    try {
      $guardHome = '"' + $dshHome + '"'
      $guardVault = '"' + $vault + '"'
      Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $guard, '-DshHome', $guardHome, '-Vault', $guardVault) | Out-Null
      Add-Content -Path $log -Value 'session-guard: started'
    } catch {
      Add-Content -Path $log -Value ('session-guard: failed: ' + $_.Exception.Message)
    }
  }
}
$update = Join-Path $Kit 'scripts\kit-update.mjs'
$isWeb = ($args.Count -gt 0 -and [string]$args[0] -eq 'web')

# Resolve the installed harness WITHOUT calling the npm shim 'dsh': this file shadows
# it, and calling it would recurse. The shim sits at <prefix>\dsh.cmd, so its directory
# is npm's global bin directory; the JavaScript entry point is the same one kit-update
# spawns, which keeps the launch free of .cmd quoting and of PATH ambiguity.
$npmPrefix = $null
$dshShim = Get-Command 'dsh.cmd' -All -CommandType Application -ErrorAction SilentlyContinue |
  Where-Object { (Split-Path -Parent $_.Source) -ne $PSScriptRoot } |
  Select-Object -First 1
if ($dshShim) {
  $npmPrefix = Split-Path -Parent $dshShim.Source
} elseif ($env:NPM_PREFIX) {
  $npmPrefix = $env:NPM_PREFIX
} else {
  $configured = (& npm config get prefix 2>$null | Out-String).Trim()
  if ($configured) { $npmPrefix = $configured }
}
$entry = if ($npmPrefix) { Join-Path $npmPrefix 'node_modules\@deepseek-ai\dsh\lib\bin.js' } else { '' }
if (-not $entry -or -not (Test-Path $entry)) {
  [Console]::Error.WriteLine("dsh: cannot find the installed harness under '$npmPrefix' - run install.ps1 first")
  exit 1
}

function Test-PortOpen([string]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $task = $client.ConnectAsync('127.0.0.1', [int]$Port)
    if (-not $task.Wait(500)) { return $false }
    return $client.Connected
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

function Get-DshServerProcesses([string]$Port) {
  Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
      if (-not $_.CommandLine) { return $false }
      if ($_.CommandLine -notmatch '(?i)dsh[\\/]lib[\\/]bin\.js') { return $false }
      if ($_.CommandLine -notmatch '(?i)(^|\s)web(\s|$)') { return $false }
      $m = [regex]::Match($_.CommandLine, '(?i)--port[ =](\d+)')
      $procPort = if ($m.Success) { $m.Groups[1].Value } else { '3080' }
      return ($procPort -eq $Port)
    }
}

# True when this wrapper was started from inside a dsh web server (an agent shell).
# Stopping the server then kills the caller, so the wrapper refuses instead.
function Test-UnderDshServer {
  $current = $PID
  for ($depth = 0; $depth -lt 12; $depth++) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$current" -ErrorAction SilentlyContinue
    if (-not $proc) { return $false }
    if ($proc.ProcessId -ne $PID -and $proc.CommandLine -and $proc.CommandLine -match '(?i)dsh[\\/]lib[\\/]bin\.js' -and $proc.CommandLine -match '(?i)(^|\s)web(\s|$)') {
      return $true
    }
    $parent = [int]$proc.ParentProcessId
    if ($parent -le 0 -or $parent -eq $current) { return $false }
    $current = $parent
  }
  return $false
}

function Stop-DshServer([string]$Port) {
  $procs = @(Get-DshServerProcesses $Port)
  if ($procs.Count -eq 0) { return $false }
  foreach ($proc in $procs) {
    & taskkill.exe /PID $proc.ProcessId /T /F 2>$null | Out-Null
  }
  for ($i = 0; $i -lt 30; $i++) {
    if (-not (Test-PortOpen $Port)) { return $true }
    Start-Sleep -Seconds 1
  }
  return (-not (Test-PortOpen $Port))
}

function Invoke-KitApply {
  $applyArgs = @($update, '--apply', '--no-harness', '--no-tools', '--keep-model-config', '--port', $port, '--kit', $Kit, '--home', $dshHome)
  # Windows PowerShell 5.1 turns a native program's stderr into a terminating error under
  # ErrorActionPreference=Stop even when it is redirected. The updater logs to stderr by
  # design, so relax the preference around the call and read its exit code instead.
  $previous = $ErrorActionPreference
  $applyCode = 1
  try {
    $ErrorActionPreference = 'Continue'
    & node @applyArgs *>> $log
    $applyCode = $LASTEXITCODE
  } catch {
    $applyCode = 1
  } finally {
    $ErrorActionPreference = $previous
  }
  if ($applyCode -ne 0) { return $false }
  $verifyFile = Join-Path ([IO.Path]::GetTempPath()) ("dsh-kit-verify-" + $PID + ".json")
  try {
    $checkArgs = @($update, '--check', '--json', '--no-harness', '--no-tools', '--port', $port, '--kit', $Kit, '--home', $dshHome)
    $ErrorActionPreference = 'Continue'
    & node @checkArgs 1>$verifyFile 2>>$log
    $verifyCode = $LASTEXITCODE
    $ErrorActionPreference = $previous
    if ($verifyCode -ne 0 -or -not (Test-Path $verifyFile)) { return $false }
    $v = Get-Content $verifyFile -Raw | ConvertFrom-Json
    return ($v.ok -eq $true -and $v.plan -is [array] -and $v.plan.Count -eq 0)
  } catch {
    return $false
  } finally {
    $ErrorActionPreference = $previous
    Remove-Item $verifyFile -Force -ErrorAction SilentlyContinue
  }
}


# The harness version the kit installers pin, or $null when the installer is absent.
function Get-KitHarnessPin {
  $installer = Join-Path $Kit 'install.ps1'
  if (-not (Test-Path $installer)) { return $null }
  try {
    $match = [regex]::Match((Get-Content $installer -Raw), '(?m)^\s*\$DSH_VERSION\s*=\s*''([^'']+)''')
    if ($match.Success) { return $match.Groups[1].Value }
  } catch { }
  return $null
}

# The harness package version the wrapper is about to boot.
function Get-InstalledHarnessVersion {
  $manifest = Join-Path $npmPrefix 'node_modules\@deepseek-ai\dsh\package.json'
  try { return (Get-Content $manifest -Raw | ConvertFrom-Json).version } catch { return $null }
}

# Align the installed harness with the kit pin before booting.
#
# The normal boot path skips the harness on purpose (fast, offline). This is the one
# check that is too important to skip: a profile written for 0.2.2 booted on 0.2.1
# loses plugins in a way that looks like a broken kit. A mismatch runs the full
# convergence, which installs the pin and records it; a failure warns and boots what
# is installed.
function Sync-HarnessPin {
  $pin = Get-KitHarnessPin
  if ($pin -eq $null -or $pin -eq '') { return }
  $installed = Get-InstalledHarnessVersion
  if ($installed -eq $pin) { return }
  Write-Host "dsh: harness $installed does not match the kit pin $pin; installing the pin"
  $applyArgs = @($update, '--apply', '--no-tools', '--keep-model-config', '--port', $port, '--kit', $Kit, '--home', $dshHome)
  $previous = $ErrorActionPreference
  $code = 1
  try {
    $ErrorActionPreference = 'Continue'
    & node @applyArgs *>> $log
    $code = $LASTEXITCODE
  } catch {
    $code = 1
  } finally {
    $ErrorActionPreference = $previous
  }
  $after = Get-InstalledHarnessVersion
  if ($after -eq $pin) {
    Write-Host "dsh: harness updated to $pin"
  } elseif ($code -ne 0) {
    Write-Host "dsh: harness pin install failed; booting $after (see $log)"
  } else {
    Write-Host "dsh: harness is still $after (kit pin $pin); booting the installed version"
  }
}

# Start the local Hindsight daemon when it is installed but not listening.
#
# serverMode daemon means the plugin only talks to a daemon that is already up; it
# does not start one (measured on hindsight-coding-agents 0.8.3). The Run key covers
# a logon, but a daemon that died, or a launch before the logon script ran, leaves
# every hindsight_* tool refused. Starting it from the same command that launches the
# harness makes "dsh web" the single entry point. It is detached through WMI so a
# later server kill cannot take the daemon with it, and a start already in progress
# (daemon-start.js) is left alone.
function Start-HindsightDaemon {
  $launcher = Join-Path $env:USERPROFILE '.hindsight\start-coding-agent.ps1'
  if (-not (Test-Path $launcher)) { return }
  $apiPort = 18888
  $configPath = Join-Path $env:USERPROFILE '.hindsight\coding-agent.json'
  if (Test-Path $configPath) {
    try {
      $configured = (Get-Content $configPath -Raw | ConvertFrom-Json).apiPort
      if ($configured) { $apiPort = [int]$configured }
    } catch { }
  }
  if (Test-PortOpen $apiPort) { return }
  $supervisor = Join-Path $Kit 'scriptshindsight-supervisor.ps1'
  $runner = if (Test-Path $supervisor) { $supervisor } else { $launcher }
  $starting = Get-CimInstance Win32_Process -Filter "Name='powershell.exe' OR Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -match '(?i)hindsight-supervisor\.ps1|daemon-start\.js' }
  if ($starting) { return }
  try {
    $line = 'cmd.exe /d /s /c "set DSH_HOME=' + $dshHome + '&& set HINDSIGHT_API_PORT=' + $apiPort + '&& powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File ' + $runner + '"'
    Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $line } | Out-Null
    if ($runner -eq $supervisor) {
      Write-Host "dsh: starting the local Hindsight supervisor on $apiPort"
    } else {
      Write-Host "dsh: starting the local Hindsight daemon on $apiPort"
    }
  } catch {
    Write-Host "dsh: Hindsight daemon did not start - $($_.Exception.Message)"
  }
}

if ($isWeb) { Start-HindsightDaemon }

if ($isWeb -and $env:DSH_KIT_BOOT -ne '0' -and (Test-Path $update)) {
  $reportFile = Join-Path ([IO.Path]::GetTempPath()) ("dsh-kit-wrapper-" + $PID + ".json")
  $report = $null
  $checkError = $null
  $previous = $ErrorActionPreference
  try {
    # Capture stdout through a file: the updater logs to stderr by design, so merging
    # the streams would corrupt the single JSON object parsed here. Windows PowerShell
    # 5.1 also turns native stderr into a terminating error under Stop even when it is
    # redirected, so relax the preference around the call.
    $checkArgs = @($update, '--check', '--json', '--no-harness', '--no-tools', '--port', $port, '--kit', $Kit, '--home', $dshHome)
    $ErrorActionPreference = 'Continue'
    & node @checkArgs 1>$reportFile 2>>$log
    $checkCode = $LASTEXITCODE
    $ErrorActionPreference = $previous
    if ($checkCode -ne 0) { throw "kit check exited $checkCode" }
    $candidate = Get-Content $reportFile -Raw | ConvertFrom-Json
    if ($candidate.ok -ne $true -or $candidate.plan -isnot [array]) { throw 'invalid kit check report' }
    $report = $candidate
  } catch {
    $checkError = $_.Exception.Message
  } finally {
    $ErrorActionPreference = $previous
    Remove-Item $reportFile -Force -ErrorAction SilentlyContinue
  }
  if (-not $report) {
    Write-Host "dsh: kit check failed - $checkError (see $log)"
  }

  $actions = if ($report) { @($report.plan | ForEach-Object { $_.action }) } else { @() }
  $serverRunning = (Test-PortOpen $port) -or [bool]($report -and $report.server -and $report.server.running)

  if ($report -and $actions.Count -eq 0) {
    if ($serverRunning) {
      $pin = Get-KitHarnessPin
      $installed = Get-InstalledHarnessVersion
      if ($pin -and $pin -ne '' -and $installed -ne $pin) {
        Write-Host "dsh: harness $installed does not match the kit pin $pin; stop the server and rerun dsh web to align it"
      }
      Write-Host "dsh: already running on http://127.0.0.1:$port/ - nothing to update"
      exit 0
    }
  } elseif ($report) {
    Write-Host "dsh-kit has pending changes: $($actions -join ', ')"
    if ($serverRunning) {
      if (Test-UnderDshServer) {
        Write-Host 'dsh: refusing to stop the server that hosts this process; run dsh web from an external terminal'
        exit 1
      }
      $answer = ''
      if ([Environment]::UserInteractive) {
        $answer = Read-Host "A dsh web server is running on port $port. Stop it, apply the update and start the new version? This ends its sessions. [y/N]"
      } else {
        Write-Host 'not an interactive shell: a server is running, so nothing was stopped or applied'
        exit 0
      }
      if ($answer -notmatch '^(y|yes)$') {
        Write-Host 'dsh: left the running server untouched'
        exit 0
      }
      if (-not (Stop-DshServer $port)) {
        Write-Host "dsh: could not stop the server on port $port; stop it manually and rerun"
        exit 1
      }
      Write-Host 'dsh: server stopped; applying the kit update'
      if (-not (Invoke-KitApply)) {
        Write-Host "dsh: kit update failed; see $log. The server is stopped and was NOT restarted."
        exit 1
      }
      Write-Host 'dsh: kit updated; starting the new version'
    } else {
      # Cold launch only. A live server still requires explicit restart consent above.
      Write-Host "dsh: applying the kit update before startup; progress in $log"
      if (-not (Invoke-KitApply)) {
        Write-Host "dsh: kit update or verification failed; not starting the server. See $log"
        exit 1
      }
      Write-Host 'dsh: kit updated; the new profile is composed by this launch'
    }
  }

  if (-not $report -and $serverRunning) {
    Write-Host "dsh: a server is already running on port $port and the kit state could not be read; not starting a second one"
    exit 1
  }
}

if ($isWeb -and $env:DSH_KIT_BOOT -ne '0') {
  Sync-HarnessPin
  $webUi = Join-Path $Kit 'scripts\harness-web-ui.mjs'
  if (Test-Path $webUi) {
    try {
      & node $webUi --apply --port $port *>> $log
      if ($LASTEXITCODE -ne 0) { Write-Warning "Web UI optimization not applied; see $log" }
    } catch { Write-Warning "Web UI optimization not applied; see $log" }
  }
}

# Session-store safety net and deletion guard, before the harness opens anything.
#
# WHY: on 2026-12-06 19:19:58 the home C:\Users\1\.dsh was recreated under the running
# server; the chats and the snapshot folder died with it. Nothing in the harness deletes a
# log, so the removal came from outside. Two independent controls now stand in front of it:
#   - session-guard.ps1 holds a read handle on every log and snapshot WITHOUT delete
#     sharing: the harness can still append, while DeleteFile and rename fail with a
#     sharing violation for any process;
#   - snapshots are written outside the profile, under the kit (.cache\session-backups),
#     and check names every chat the live store lacks before the server starts.
# Neither step may cost the launch: a failure is a line in the log, never an exit.
if ($isWeb) {
  # The tailnet name is machine state: refresh it on every boot, not only when the kit drifts.
  # A reboot, a node rename or a Tailscale reinstall must not leave trustedHosts naming the old host.
  $tailnetRow = Join-Path (Join-Path $Kit 'scripts') 'kit-update.mjs'
  if (Test-Path $tailnetRow) {
    try { & node $tailnetRow --tailnet-row --home $dshHome --profile web *>> $log } catch { Add-Content -Path $log -Value ('tailnet-row: skipped: ' + $_.Exception.Message) }
    # Fingerprint this launch, not whatever a later install leaves on disk.
    $env:DSH_LOADED_HARNESS_VERSION = Get-InstalledHarnessVersion
    $env:DSH_LOADED_PROFILE_HASH = $null
    $env:DSH_LOADED_PLUGINS = $null
    try {
      $loaded = & node $tailnetRow --profile-hash --json --home $dshHome --profile web 2>> $log | ConvertFrom-Json
      if ($LASTEXITCODE -eq 0 -and $loaded.ok -eq $true) {
        if ($loaded.profileHash -match '^[0-9a-f]{64}$') { $env:DSH_LOADED_PROFILE_HASH = $loaded.profileHash }
        if ($loaded.pluginVersions) { $env:DSH_LOADED_PLUGINS = ConvertTo-Json -InputObject $loaded.pluginVersions -Compress }
      }
    } catch { Add-Content -Path $log -Value 'Launch fingerprint unavailable.' }
  }
  New-Item -ItemType Directory -Force -Path $dshHome | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $Kit '.cache') | Out-Null
  $vault = Join-Path (Join-Path $Kit '.cache') 'session-backups'
  $sessionBackup = Join-Path (Join-Path $Kit 'scripts') 'session-backup.mjs'
  if (Test-Path $sessionBackup) {
    $sessionPreference = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      & node $sessionBackup restore-latest --home $dshHome --backup $vault --quiet *>> $log
      & node $sessionBackup check --home $dshHome --backup $vault --quiet *>> $log
      & node $sessionBackup snapshot --home $dshHome --backup $vault --quiet *>> $log
    } catch {
      Add-Content -Path $log -Value ("session-backup: skipped: " + $_.Exception.Message)
    } finally {
      $ErrorActionPreference = $sessionPreference
    }
  }
  $watcher = Join-Path (Join-Path $Kit 'scripts') 'session-watch.mjs'
  if ((Test-Path $watcher) -and $env:DSH_KIT_WATCH -ne '0') {
    $watchRunning = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -like '*session-watch.mjs*' }
    if (-not $watchRunning) {
      try {
        $nodeExe = (Get-Command node -ErrorAction Stop).Source
        Start-Process $nodeExe -WindowStyle Hidden -ArgumentList @($watcher, '--home', ('"' + $dshHome + '"'), '--backup', ('"' + $vault + '"')) | Out-Null
        Add-Content -Path $log -Value 'session-watch: started'
      } catch {
        Add-Content -Path $log -Value ('session-watch: failed: ' + $_.Exception.Message)
      }
    }
  }
}

# pnpm VERSION FOR THE PROFILE'S NODE_MODULES. The profile is built with the pinned
# pnpm major (install.ps1); the machine's default pnpm may be a different major, and
# `dsh plugin ... add` runs whatever `pnpm` PATH resolves. Another major refuses the
# store (pnpm appends its own store-version segment under the store directory), so the
# pinned version is put in front of PATH for this process and its children only: every
# other project keeps its own pnpm.
$pnpmPin = '@PNPM_VERSION@'
if ($pnpmPin -match '^\d+\.\d+\.\d+$') {
  $shimDir = Join-Path (Join-Path $dshHome 'bin') ('pnpm-' + $pnpmPin)
  $shimFile = Join-Path $shimDir 'pnpm.cmd'
  $shimBody = '@echo off' + "`r`n" + 'corepack pnpm@' + $pnpmPin + ' %*' + "`r`n"
  $shimCurrent = if (Test-Path $shimFile) { [IO.File]::ReadAllText($shimFile) } else { '' }
  if ($shimCurrent -ne $shimBody) {
    New-Item -ItemType Directory -Force -Path $shimDir | Out-Null
    [IO.File]::WriteAllText($shimFile, $shimBody)
  }
  $env:PATH = $shimDir + ';' + $env:PATH
}

# The URL file is the running server's output, and the server's stderr log is held open by
# that server: both belong to the 'web' launch. A command such as 'dsh plugin ... add' must
# not clear the token file, and must not fail because PowerShell cannot open the log a live
# server already holds (measured 2026-12-11 20:52) - its own stderr goes to the terminal.
$previousAction = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
if ($isWeb) {
$urlFile = Join-Path $dshHome 'web-url.txt'
Set-Content -LiteralPath $urlFile -Value '' -Encoding ascii
# stderr from the server and its MCP children is data, not a terminating error: with
# ErrorActionPreference=Stop and 2>&1 the first log line aborted the wrapper and killed the
# harness (measured 2026-12-06 20:49). Keep the error action permissive and read stdout only.
& node $entry @args 2>> (Join-Path $dshHome 'server-stderr.log') | ForEach-Object {
  $line = [string]$_
  Write-Host $line
  if ($line -match '^dsh web: (http\S+)') { Set-Content -LiteralPath $urlFile -Value $matches[1] -NoNewline -Encoding ascii }
}
} else {
  # A command, not the server: its output belongs to the terminal that asked for it.
  & node $entry @args
}
$code = $LASTEXITCODE
$ErrorActionPreference = $previousAction
exit $code
