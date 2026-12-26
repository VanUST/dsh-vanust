# session-guard.ps1 -- keeps the session store undeletable while the harness runs.
#
# WHY: on 2026-12-06 19:19:58 the home C:\Users\1\.dsh was recreated under the running
# server. The session logs and the snapshot folder were gone, so every continued chat
# failed with ENOENT and no copy existed. Nothing in the harness deletes them (the
# persistence seam has no deletion API), so an outside process removed them.
#
# HOW: a handle opened with FileShare.ReadWrite (NO Delete) lets the harness append to a
# log but makes DeleteFile and rename fail with a sharing violation. The guard never
# writes, deletes or renames anything; it only holds handles. Measured: node append still
# works, Remove-Item -Recurse and fs.rmSync both fail while the handle is held.
#
# SCOPE: every session.v*.jsonl* under <Home>\sessions (shared read/write) and the files
# of the NEWEST snapshot under <Vault> (shared read only: snapshots are immutable). Older
# snapshots are released, so session-backup.mjs can rotate them out; holding all of them
# made every prune fail and the vault grew without bound. The home directory itself is
# not locked, so the harness can create projects and sessions.
#
# USAGE: powershell -NoProfile -ExecutionPolicy Bypass -File scripts/session-guard.ps1
#        [-DshHome <path>] [-Vault <path>] [-IntervalSeconds 2]

param(
  [string]$DshHome = (Join-Path $env:USERPROFILE '.dsh'),
  [string]$Vault = (Join-Path (Split-Path -Parent $PSScriptRoot) '.cache\session-backups'),
  [int]$IntervalSeconds = 2
)

$ErrorActionPreference = 'Continue'
$kit = Split-Path -Parent $PSScriptRoot
$logDir = Join-Path $kit '.cache\guard'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'session-guard.log'

# One guard per home: a Startup entry and every launcher must not stack handles.
$homeTag = ($DshHome -replace '[^A-Za-z0-9]+', '-').Trim('-')
$guardLock = Join-Path $logDir ('session-guard-' + $homeTag + '.lock')
if (Test-Path -LiteralPath $guardLock) {
  $otherPid = 0
  try { $otherPid = [int](Get-Content -LiteralPath $guardLock -ErrorAction Stop | Select-Object -First 1) } catch {}
  if ($otherPid -gt 0) {
    $alive = Get-Process -Id $otherPid -ErrorAction SilentlyContinue
    if ($alive) { exit 0 }
  }
  Remove-Item -LiteralPath $guardLock -Force -ErrorAction SilentlyContinue
}
Set-Content -LiteralPath $guardLock -Value $PID

function Write-Log([string]$message) {
  $line = '{0:o} {1}' -f (Get-Date), $message
  Add-Content -Path $log -Value $line
}

$handles = @{}
$sizes = @{}
$homeCreated = if (Test-Path -LiteralPath $DshHome) { (Get-Item -LiteralPath $DshHome -Force).CreationTime } else { $null }

function Protect-File([string]$path, $share) {
  if ($handles.ContainsKey($path)) { return }
  try {
    $stream = [System.IO.File]::Open($path, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, $share)
    $handles[$path] = $stream
    $sizes[$path] = (Get-Item -LiteralPath $path -Force).Length
    Write-Log ('protected ' + $path)
  } catch {
    Write-Log ('lock-failed ' + $path + ': ' + $_.Exception.Message)
  }
}

# A vanished path means the handle is stale; close it so a restored file can be locked.
function Drop-Missing {
  foreach ($path in @($handles.Keys)) {
    if (-not (Test-Path -LiteralPath $path)) {
      try { $handles[$path].Dispose() } catch {}
      $handles.Remove($path)
      $sizes.Remove($path)
      Write-Log ('released-missing ' + $path)
    }
  }
}

Write-Log ('start pid=' + $PID + ' home=' + $DshHome + ' vault=' + $Vault + ' interval=' + $IntervalSeconds)
while ($true) {
  $shareRW = [System.IO.FileShare]::ReadWrite
  $shareRead = [System.IO.FileShare]::Read

  $sessionRoot = Join-Path $DshHome 'sessions'
  if (Test-Path -LiteralPath $sessionRoot) {
    Get-ChildItem -LiteralPath $sessionRoot -Recurse -File -Force -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match '^session\.v\d+\.jsonl(\.zstd)?$' } |
      ForEach-Object { Protect-File $_.FullName $shareRW }
  }

  # Protect only the newest snapshot. Older snapshots must stay deletable so
  # session-backup.mjs can rotate the vault; holding them made every prune fail.
  $newestSnapshot = $null
  if (Test-Path -LiteralPath $Vault) {
    $newestSnapshot = Get-ChildItem -LiteralPath $Vault -Directory -Force -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match '^\d{8}-\d{6}(?:-\d+)?$' -and (Test-Path -LiteralPath (Join-Path $_.FullName 'files.json')) } |
      Sort-Object Name |
      Select-Object -Last 1
  }
  $vaultRoot = $Vault.TrimEnd('\') + '\'
  $newestPrefix = if ($null -ne $newestSnapshot) { $newestSnapshot.FullName.TrimEnd('\') + '\' } else { $null }
  foreach ($path in @($handles.Keys)) {
    if (-not $path.StartsWith($vaultRoot, [StringComparison]::OrdinalIgnoreCase)) { continue }
    if ($null -ne $newestPrefix -and $path.StartsWith($newestPrefix, [StringComparison]::OrdinalIgnoreCase)) { continue }
    try { $handles[$path].Dispose() } catch {}
    $handles.Remove($path)
    $sizes.Remove($path)
    Write-Log ('released-old-snapshot ' + $path)
  }
  if ($null -ne $newestSnapshot) {
    Get-ChildItem -LiteralPath $newestSnapshot.FullName -Recurse -File -Force -ErrorAction SilentlyContinue |
      ForEach-Object { Protect-File $_.FullName $shareRead }
  }

  # An overwrite that truncates a log is destructive too; report it with both sizes.
  foreach ($path in @($handles.Keys)) {
    if (-not (Test-Path -LiteralPath $path)) { continue }
    $length = (Get-Item -LiteralPath $path -Force).Length
    if ($sizes.ContainsKey($path) -and $length -lt $sizes[$path]) {
      Write-Log ('SHRUNK ' + $path + ' ' + $sizes[$path] + ' -> ' + $length)
    }
    $sizes[$path] = $length
  }

  # A recreated home is the signature of the 2026-12-06 loss: record the process table
  # at that moment, so the next attempt names its author instead of only its effect.
  if (Test-Path -LiteralPath $DshHome) {
    $now = (Get-Item -LiteralPath $DshHome -Force).CreationTime
    if ($null -eq $homeCreated) { $homeCreated = $now }
    elseif ($now -ne $homeCreated) {
      Write-Log ('HOME-REPLACED old=' + $homeCreated.ToString('o') + ' new=' + $now.ToString('o'))
      $dump = Join-Path $logDir ('home-replaced-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.txt')
      try { Get-CimInstance Win32_Process | Select-Object ProcessId, CreationDate, CommandLine | Format-List | Out-File -FilePath $dump -Encoding utf8 } catch {}
      $homeCreated = $now
    }
  } else {
    Write-Log 'HOME-MISSING'
  }

  Drop-Missing
  Start-Sleep -Seconds $IntervalSeconds
}
