# start-harness-at-login.ps1 -- after a reboot, bring the phone path up without a human.
#
# Tailscale is a service: its serve configuration is restored by tailscaled, but the
# harness process is not. This script waits for the tailnet to be Running, refreshes the
# machine's name in the installed profile's connection row, and starts the wrapper hidden
# when port 3080 is free. The wrapper then snapshots/heals the store, starts the guard and
# watcher, and composes the full profile.
$ErrorActionPreference = 'Continue'
$Kit = Split-Path -Parent $PSScriptRoot
$DshHome = Join-Path $env:USERPROFILE '.dsh'
$logDir = Join-Path $Kit '.cache\guard'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'autostart.log'
function Write-Log([string]$message) { Add-Content -Path $log -Value ((Get-Date).ToString('o') + ' ' + $message) }

$tailscale = Join-Path $env:ProgramFiles 'Tailscale\tailscale.exe'
$ready = $false
for ($i = 0; $i -lt 45; $i++) {
  if (Test-Path -LiteralPath $tailscale) {
    $json = & $tailscale status --json 2>$null
    if ($LASTEXITCODE -eq 0 -and (($json | Out-String) -match '"BackendState"\s*:\s*"Running"')) { $ready = $true; break }
  }
  Start-Sleep -Seconds 2
}
Write-Log ('tailscale-ready=' + $ready)

$updater = Join-Path $Kit 'scripts\kit-update.mjs'
if (Test-Path -LiteralPath $updater) {
  & node $updater --tailnet-row --home $DshHome --profile web *>> $log
  Write-Log ('tailnet-row exit=' + $LASTEXITCODE)
}

$listening = Get-NetTCPConnection -LocalPort 3080 -State Listen -ErrorAction SilentlyContinue
if ($listening) { Write-Log 'harness: already running'; exit 0 }
$starter = Join-Path $Kit 'start.ps1'
$wrapper = Join-Path $DshHome 'bin\dsh.ps1'
if (-not (Test-Path -LiteralPath $starter) -or -not (Test-Path -LiteralPath $wrapper)) { Write-Log 'harness: start.ps1 or wrapper missing'; exit 0 }
# start.ps1 is the launcher that captures the one-time token URL into web-url.txt; the wrapper
# alone renders a page the phone cannot log in to after a restart.
$env:PATH = (Join-Path $DshHome 'bin') + ';' + $env:PATH
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $starter)
Write-Log 'harness: started through start.ps1 (token URL written when the server prints it)'
