# Export a task to standard output. Does not install, register, or start anything.
# Run it under the same (non-administrator) account as DSH, with the default home.
$ErrorActionPreference = 'Stop'
$node = (Get-Command node.exe -CommandType Application).Source
$script = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot 'pc.mjs')).Path
$owner = [Security.Principal.WindowsIdentity]::GetCurrent().Name
$action = New-ScheduledTaskAction -Execute $node -Argument ('"' + $script + '" serve') -WorkingDirectory $PSScriptRoot
$trigger = New-ScheduledTaskTrigger -AtStartup
$principal = New-ScheduledTaskPrincipal -UserId $owner -LogonType Password -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
$task = New-ScheduledTask -Action $action -Trigger $trigger -Settings $settings -Principal $principal
Export-ScheduledTask -InputObject $task
