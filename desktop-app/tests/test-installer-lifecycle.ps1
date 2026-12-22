# Real-process installer, safe-upgrade, graceful-shutdown IPC, and uninstall lifecycle suite (TEST A - TEST J + Edge Cases)
# Runs in isolated temp dir + DAYSLIP_DATA_DIR + DAYSLIP_INSTANCE_SUFFIX so user's real Dayslip app & data are untouched.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$setup = Join-Path $root 'releases\Dayslip-Setup-1.0.0.exe'
if (-not (Test-Path $setup)) { throw "Installer missing at $setup" }

$suffix = 'LF' + [guid]::NewGuid().ToString('N').Substring(0, 8)
$tmpDir = Join-Path $env:TEMP ("dayslip-lf-inst-$suffix")
$dataDir = Join-Path $env:TEMP ("dayslip-lf-data-$suffix")
New-Item -ItemType Directory -Force -Path $dataDir | Out-Null

$env:DAYSLIP_INSTANCE_SUFFIX = $suffix
$env:DAYSLIP_DATA_DIR = $dataDir

$regPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Dayslip_$suffix"
$exePath = Join-Path $tmpDir 'Dayslip.exe'
$uninstPath = Join-Path $tmpDir 'Uninstall-Dayslip.exe'

$passed = 0
$failed = 0
function Assert-Check($cond, $label) {
    if ($cond) {
        $script:passed++
        Write-Host "PASS: $label" -ForegroundColor Green
    } else {
        $script:failed++
        Write-Host "FAIL: $label" -ForegroundColor Red
    }
}

function Get-TestProcs {
    $all = Get-Process -Name 'Dayslip' -ErrorAction SilentlyContinue
    $hits = @()
    foreach ($p in $all) {
        try {
            if ($p.Path -and [string]::Equals([IO.Path]::GetFullPath($p.Path), [IO.Path]::GetFullPath($exePath), [StringComparison]::OrdinalIgnoreCase)) {
                $hits += $p
            }
        } catch { }
    }
    return $hits
}

function Test-FileLocked($path) {
    if (-not (Test-Path $path)) { return $false }
    try {
        $fs = [IO.File]::Open($path, [IO.FileMode]::Open, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
        $fs.Dispose()
        return $false
    } catch {
        return $true
    }
}

function Wait-AppRunning($timeoutMs = 8000) {
    $sw = [Diagnostics.Stopwatch]::StartNew()
    while ($sw.ElapsedMilliseconds -lt $timeoutMs) {
        $procs = Get-TestProcs
        if ($procs.Count -gt 0 -and (Test-FileLocked $exePath)) {
            try {
                $ev = [Threading.EventWaitHandle]::OpenExisting("Local\DayslipDesktopShutdown_$suffix")
                $ev.Dispose()
                return $procs[0]
            } catch { }
        }
        Start-Sleep -Milliseconds 150
    }
    return $null
}

try {
    # Pre-seed local-first settings & custom widget config so launched Dayslip opens floating widgets immediately
    $settingsJson = '{"minimizeToTray":true,"closeToTray":true,"startWithWindows":false,"refreshSeconds":95,"thermalInboxDir":"C:\\Temp\\DayslipTest","defaultWidgetTheme":"Sticky Mint","defaultWidgetOpacity":0.82,"notifyReminders":false,"reminderHour":20,"notifyMilestones":true,"notifyChallenges":true,"notifyDailySummary":false,"localOnlyMode":true}'
    $widgetsJson = '[{"id":"wcustom1","layout":"Medium","theme":"Sticky Sky","left":180,"top":140,"width":310,"height":370,"monitorDevice":"","opacity":0.88,"alwaysOnTop":true,"clickThrough":false,"visible":true,"showOnStartup":true,"gridId":"","selectedYear":2026,"filterMode":"All","receiptDateMode":"yesterday"}]'
    $queueJson = '[{"idempotencyKey":"q-persist-1","action":"set","gridId":"local-reading","date":"2026-12-21","legendId":"local-reading-l0","note":"Offline test note","value":25,"baseUpdatedAt":null,"force":false,"createdAt":"2026-12-21T00:00:00Z"}]'
    [IO.File]::WriteAllText((Join-Path $dataDir 'settings.json'), $settingsJson)
    [IO.File]::WriteAllText((Join-Path $dataDir 'widgets.json'), $widgetsJson)
    [IO.File]::WriteAllText((Join-Path $dataDir 'offline-queue.json'), $queueJson)

    # TEST A: Fresh install when Dayslip is not running
    $pA = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch' -Wait -PassThru
    Assert-Check ($pA.ExitCode -eq 0) "TEST A: Fresh silent install exit code 0"
    Assert-Check ((Test-Path $exePath) -and (Test-Path $uninstPath) -and (Test-Path $regPath)) "TEST A: Binaries & registry created"

    # TEST B: Launch Dayslip with widgets active; confirm running & file-locked
    $procB = Start-Process -FilePath $exePath -PassThru
    $runningB = Wait-AppRunning 6000
    Assert-Check ($null -ne $runningB) "TEST B: Dayslip.exe running & executable is locked by Windows"

    # TEST D: Run installer with /NoCloseRunning (simulates Cancel) -> existing PID unaffected
    $pD = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch', '/NoCloseRunning' -Wait -PassThru
    $stillAliveD = -not $procB.HasExited
    Assert-Check ($pD.ExitCode -eq 3 -and $stillAliveD) "TEST D: Cancel (/NoCloseRunning) exits cleanly (code 3) and leaves Dayslip PID=$($procB.Id) running"

    # TEST C: Upgrade while running -> graceful IPC shutdown, unlock, overwrite
    $pC = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch' -Wait -PassThru
    Start-Sleep -Milliseconds 300
    $oldExitedC = $procB.HasExited
    Assert-Check ($pC.ExitCode -eq 0 -and $oldExitedC) "TEST C: Close & Continue upgraded cleanly (exit 0) and gracefully exited old PID=$($procB.Id)"

    # TEST E: Launch minimized to system tray (--background), upgrade again
    $procE = Start-Process -FilePath $exePath -ArgumentList '--background' -PassThru
    $runningE = Wait-AppRunning 6000
    Assert-Check ($null -ne $runningE) "TEST E: Background tray instance started and locked Dayslip.exe"
    $pE = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch' -Wait -PassThru
    Start-Sleep -Milliseconds 300
    Assert-Check ($pE.ExitCode -eq 0 -and $procE.HasExited) "TEST E: Upgrade succeeded while Dayslip minimized to system tray"

    # TEST F: Verify custom widget positions, opacity, theme & settings survived upgrade
    $wAfter = [IO.File]::ReadAllText((Join-Path $dataDir 'widgets.json'))
    $sAfter = [IO.File]::ReadAllText((Join-Path $dataDir 'settings.json'))
    $qAfter = [IO.File]::ReadAllText((Join-Path $dataDir 'offline-queue.json'))
    Assert-Check ($wAfter.Contains('Sticky Sky') -and $wAfter.Contains('wcustom1') -and $wAfter.Contains('180')) "TEST F: Custom widget positions & theme survived upgrade"
    Assert-Check ($sAfter.Contains('95') -and $sAfter.Contains('Sticky Mint')) "TEST F: Custom settings survived upgrade"
    Assert-Check ($qAfter.Contains('q-persist-1')) "TEST F: Offline sync queue survived upgrade"

    # EDGE CASE 1: Double-launching installer -> second instance returns exit code 2
    $holdProc = Start-Process -FilePath $setup -ArgumentList '/S', '/HoldSetupTest' -PassThru
    Start-Sleep -Milliseconds 600
    $pDup = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch' -Wait -PassThru
    Assert-Check ($pDup.ExitCode -eq 2) "EDGE: Concurrent second installer rejected cleanly with exit code 2"
    $holdProc.WaitForExit(6000) | Out-Null

    # EDGE CASE 2: Dayslip launched while setup holds Local\DayslipSetupInstance -> exits immediately
    $holdProc2 = Start-Process -FilePath $setup -ArgumentList '/S', '/HoldSetupTest' -PassThru
    Start-Sleep -Milliseconds 600
    $pRace = Start-Process -FilePath $exePath -ArgumentList '--background' -PassThru
    $exitedInTime = $pRace.WaitForExit(3000)
    if (-not $exitedInTime) { try { $pRace.Kill() } catch { } }
    Assert-Check ($exitedInTime -and $pRace.ExitCode -eq 0 -and (Get-TestProcs).Count -eq 0) "EDGE: Startup Dayslip.exe exited safely during active setup"
    $holdProc2.WaitForExit(6000) | Out-Null

    # TEST G: Uninstall while Dayslip is running -> graceful shutdown + clean removal + data preserved
    $procG = Start-Process -FilePath $exePath -ArgumentList '--background' -PassThru
    $runningG = Wait-AppRunning 6000
    Assert-Check ($null -ne $runningG) "TEST G: Started Dayslip before uninstall"
    $pG = Start-Process -FilePath $uninstPath -ArgumentList '/S', '/uninstall', "/Dir=$tmpDir", '/NoShortcuts' -Wait -PassThru
    Start-Sleep -Seconds 3
    Assert-Check ($pG.ExitCode -eq 0 -and $procG.HasExited -and -not (Test-Path $regPath) -and -not (Test-Path $exePath)) "TEST G: Uninstalled cleanly while Dayslip was running"

    # TEST H: Reinstall and verify normal startup
    $pH = Start-Process -FilePath $setup -ArgumentList '/S', "/Dir=$tmpDir", '/NoShortcuts', '/NoLaunch' -Wait -PassThru
    Assert-Check ($pH.ExitCode -eq 0 -and (Test-Path $exePath)) "TEST H: Reinstalled cleanly"
    $procH = Start-Process -FilePath $exePath -ArgumentList '--background' -PassThru
    $runningH = Wait-AppRunning 6000
    Assert-Check ($null -ne $runningH) "TEST H: Reinstalled Dayslip launched & acquired Mutex cleanly"
    # Cleanly shut down H via IPC shutdown event
    $ev = [Threading.EventWaitHandle]::OpenExisting("Local\DayslipDesktopShutdown_$suffix")
    $ev.Set() | Out-Null
    $ev.Dispose()
    $exitedH = $procH.WaitForExit(6000)
    Assert-Check $exitedH "TEST H: Graceful IPC shutdown exited reinstalled instance cleanly"

    # TEST I: Verify zero orphaned Dayslip processes from test installDir
    Start-Sleep -Milliseconds 300
    $orphans = Get-TestProcs
    Assert-Check ($orphans.Count -eq 0) "TEST I: Zero orphaned test Dayslip processes remain"

    # TEST J: Verify user data survived full install/upgrade/uninstall/reinstall cycle
    Assert-Check ((Test-Path (Join-Path $dataDir 'widgets.json')) -and (Test-Path (Join-Path $dataDir 'settings.json')) -and (Test-Path (Join-Path $dataDir 'offline-queue.json')) -and (Test-Path (Join-Path $dataDir 'local-store.json'))) "TEST J: All user data files preserved"
}
finally {
    foreach ($p in (Get-TestProcs)) { try { $p.Kill() } catch { } }
    if (Test-Path $regPath) { Remove-Item $regPath -Recurse -Force -ErrorAction SilentlyContinue }
    if (Test-Path $tmpDir) { Remove-Item $tmpDir -Recurse -Force -ErrorAction SilentlyContinue }
    if (Test-Path $dataDir) { Remove-Item $dataDir -Recurse -Force -ErrorAction SilentlyContinue }
    Remove-Item Env:DAYSLIP_INSTANCE_SUFFIX -ErrorAction SilentlyContinue
    Remove-Item Env:DAYSLIP_DATA_DIR -ErrorAction SilentlyContinue
}

Write-Host "LIFECYCLE_SUMMARY: passed=$passed failed=$failed"
if ($failed -ne 0) { exit 1 }
