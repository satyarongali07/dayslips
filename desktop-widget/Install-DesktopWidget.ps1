# Installs or removes the Dayslip floating desktop widget in Windows Startup (shell:startup).
param(
    [Parameter(Mandatory = $true)]
    [string]$WidgetUrl,
    [string]$AppUrl = 'http://localhost:3000/journals',
    [string]$WidgetName = 'Dayslip',
    [int]$RefreshSeconds = 60,
    [switch]$Uninstall
)

if ($WidgetUrl -notmatch '^https?://') {
    throw 'WidgetUrl must start with http:// or https://'
}

$scriptPath = Join-Path $PSScriptRoot 'DayslipWidget.ps1'
if (-not $Uninstall -and -not (Test-Path $scriptPath)) {
    throw 'Could not find DayslipWidget.ps1 next to this installer.'
}

$safeName = ($WidgetName -replace '[^a-zA-Z0-9_-]+', '-').Trim('-')
if ([string]::IsNullOrWhiteSpace($safeName)) { $safeName = 'widget' }
if ($safeName.Length -gt 32) { $safeName = $safeName.Substring(0, 32) }

$startupDir = [Environment]::GetFolderPath('Startup')
$shortcutPath = Join-Path $startupDir "Dayslip Widget - $safeName.lnk"

if ($Uninstall) {
    if (Test-Path $shortcutPath) {
        Remove-Item -Path $shortcutPath -Force
        Write-Host "Removed Dayslip startup shortcut: $shortcutPath" -ForegroundColor Yellow
    } else {
        Write-Host 'No Dayslip startup shortcut found.' -ForegroundColor Gray
    }
    exit 0
}

$psExe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($shortcutPath)
$link.TargetPath = $psExe
$link.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$scriptPath`" -WidgetUrl `"$WidgetUrl`" -AppUrl `"$AppUrl`" -WidgetName `"$WidgetName`" -RefreshSeconds $RefreshSeconds"
$link.WorkingDirectory = $PSScriptRoot
$link.WindowStyle = 7
$link.Save()

Write-Host "Installed Dayslip desktop widget shortcut to: $shortcutPath" -ForegroundColor Green
