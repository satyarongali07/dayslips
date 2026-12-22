# Morning note: Windows printer setup.
# NOT YET TESTED ON A WINDOWS COMPUTER. If you try it, please tell the maker how it went.
#
# Run once from PowerShell (paste the whole line, then press Enter):
#   powershell -ExecutionPolicy Bypass -File "$HOME\Downloads\morning-note\morning-note\windows\install.ps1"
#
# It installs the free catprinter tool, makes a MorningSlips folder in your user folder,
# starts the slip printer and adds it to Startup so it starts by itself when you sign in.

$Kit  = $PSScriptRoot
$Root = Join-Path $env:USERPROFILE 'MorningSlips'
$Tool = Join-Path $Root 'catprinter'

function Say($text) {
    Write-Host ''
    Write-Host $text -ForegroundColor Cyan
}

function Fail($text) {
    Write-Host ''
    Write-Host $text -ForegroundColor Red
    Write-Host 'Copy everything in this window and paste it to Claude for help.'
    exit 1
}

# The printer tool's Bluetooth part only has ready-made files for Python 3.9, 3.10 and 3.11.
function Find-Python {
    if (Get-Command py -ErrorAction SilentlyContinue) {
        foreach ($v in '3.11', '3.10', '3.9') {
            $exe = & py "-$v" -c "import sys; print(sys.executable)" 2>$null
            if ($LASTEXITCODE -eq 0 -and $exe) {
                $exe = "$exe".Trim()
                if (Test-Path $exe) { return $exe }
            }
        }
    }
    foreach ($n in '311', '310', '39') {
        foreach ($base in (Join-Path $env:LOCALAPPDATA 'Programs\Python'), $env:ProgramFiles) {
            if ($base) {
                $exe = Join-Path $base ("Python$n\python.exe")
                if (Test-Path $exe) { return $exe }
            }
        }
    }
    return $null
}

Say '1/6  Checking your computer'
if ($env:OS -ne 'Windows_NT') { Fail 'This setup is for a Windows computer.' }
$Py = Find-Python
if (-not $Py) {
    Write-Host 'This needs Python 3.11 (newer versions of Python do not work with the printer tool yet).'
    if (Get-Command winget -ErrorAction SilentlyContinue) {
        $answer = Read-Host 'Install Python 3.11 now? It is free and comes from python.org. Type Y and press Enter'
        if ($answer -match '^[Yy]') {
            & winget install -e --id Python.Python.3.11 --accept-package-agreements --accept-source-agreements
            $Py = Find-Python
            if (-not $Py) {
                Fail 'Python was installed but this window cannot see it yet. Close PowerShell, open it again and paste the same line.'
            }
        } else {
            Fail 'Install Python 3.11 from python.org/downloads, then paste the same line again.'
        }
    } else {
        Fail 'Install Python 3.11 from python.org/downloads, then paste the same line again.'
    }
}
Write-Host "Using Python at $Py"

Say '2/6  Making your MorningSlips folder'
try {
    New-Item -ItemType Directory -Force -Path (Join-Path $Root 'inbox') -ErrorAction Stop | Out-Null
    New-Item -ItemType Directory -Force -Path (Join-Path $Root 'printed') -ErrorAction Stop | Out-Null
    Copy-Item -Path (Join-Path $Kit 'watch.py') -Destination (Join-Path $Root 'watch.py') -Force -ErrorAction Stop
    if (-not (Test-Path (Join-Path $Root 'settings.txt'))) {
        Copy-Item -Path (Join-Path $Kit 'settings.txt') -Destination (Join-Path $Root 'settings.txt') -ErrorAction Stop
    }
    $startLines = @(
        '@echo off',
        'rem Starts the morning note slip printer. Leave this window open (minimise it).',
        'title Morning note slip printer',
        'cd /d "%USERPROFILE%\MorningSlips" || (echo MorningSlips folder not found. Run install.ps1 again. & pause & exit /b 1)',
        'if not exist "catprinter\venv\Scripts\python.exe" (echo catprinter is not installed. Run install.ps1 again. & pause & exit /b 1)',
        '"catprinter\venv\Scripts\python.exe" watch.py',
        'pause'
    )
    Set-Content -Path (Join-Path $Root 'start.bat') -Value $startLines -Encoding ASCII -ErrorAction Stop
} catch {
    Fail "Could not set up the MorningSlips folder: $($_.Exception.Message)"
}
Write-Host "Made $Root"

Say '3/6  Downloading the free catprinter tool'
if (-not (Test-Path (Join-Path $Tool 'print.py'))) {
    $zip = Join-Path $Root 'catprinter.zip'
    foreach ($old in $Tool, (Join-Path $Root 'catprinter-main'), $zip) {
        if (Test-Path $old) { Remove-Item -Path $old -Recurse -Force -ErrorAction SilentlyContinue }
    }
    try {
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -Uri 'https://github.com/rbaron/catprinter/archive/refs/heads/main.zip' -OutFile $zip -UseBasicParsing -ErrorAction Stop
    } catch {
        Fail 'Download failed. Check your internet connection and paste the same line again.'
    }
    try {
        Expand-Archive -Path $zip -DestinationPath $Root -Force -ErrorAction Stop
        Rename-Item -Path (Join-Path $Root 'catprinter-main') -NewName 'catprinter' -ErrorAction Stop
        Remove-Item -Path $zip -Force -ErrorAction SilentlyContinue
    } catch {
        Fail "Could not unpack the catprinter tool: $($_.Exception.Message)"
    }
}
Write-Host "catprinter is in $Tool"

Say '4/6  Installing what it needs (a few minutes the first time)'
$VenvPy = Join-Path $Tool 'venv\Scripts\python.exe'
if (-not (Test-Path $VenvPy)) {
    & $Py -m venv (Join-Path $Tool 'venv')
    if (-not (Test-Path $VenvPy)) { Fail 'Could not create the Python environment.' }
}
& $VenvPy -m pip install -q --upgrade pip
& $VenvPy -m pip install -q -r (Join-Path $Tool 'requirements.txt')
if ($LASTEXITCODE -ne 0) { Fail 'Could not install what catprinter needs.' }
& $VenvPy -m pip install -q pillow
if ($LASTEXITCODE -ne 0) { Fail 'Could not install Pillow.' }
Write-Host 'Installed.'

Say '5/6  Test print'
Write-Host 'Switch the printer on, close its phone app, and keep it near the computer.'
Write-Host 'Check that Bluetooth is switched on in Windows Settings.'
[void](Read-Host 'Press Enter when the printer is on')
& $VenvPy (Join-Path $Root 'watch.py') --test
if ($LASTEXITCODE -ne 0) {
    Write-Host 'The test print did not go through. You can finish setup and try again later by double-clicking start.bat in your MorningSlips folder.'
}

Say '6/6  Starting the slip printer every time you sign in'
try {
    $startup = [Environment]::GetFolderPath('Startup')
    $shell = New-Object -ComObject WScript.Shell
    $link = $shell.CreateShortcut((Join-Path $startup 'Morning note slip printer.lnk'))
    $link.TargetPath = (Join-Path $Root 'start.bat')
    $link.WorkingDirectory = $Root
    $link.WindowStyle = 7
    $link.Save()
    Write-Host 'Added to Startup.'
} catch {
    Write-Host 'Could not add it automatically. Press the Windows key and R, type shell:startup, press Enter, and put a shortcut to start.bat (from your MorningSlips folder) in the folder that opens.'
}
Start-Process -FilePath (Join-Path $Root 'start.bat') -WorkingDirectory $Root

Say 'Done.'
Write-Host 'Slips saved into your MorningSlips\inbox folder with a date in the name (2026-12-15.png) print on that morning, at the time set in settings.txt.'
Write-Host 'Any other PNG you drop in the inbox prints straight away.'
Write-Host 'Keep the small window that just opened running. You can minimise it.'
