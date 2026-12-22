# Compiles modular Dayslip.exe, DayslipTests.exe, and standalone installer Dayslip-Setup-1.0.0.exe using built-in .NET Framework 4.x csc.exe
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $PSScriptRoot 'dist'
$srcDir = Join-Path $PSScriptRoot 'src'
$testsDir = Join-Path $PSScriptRoot 'tests'
$manifestPath = Join-Path $PSScriptRoot 'app.manifest'
$releasesDir = Join-Path $root 'releases'
$publicDownloads = Join-Path $root 'public\downloads'
New-Item -ItemType Directory -Force -Path $distDir, $releasesDir, $publicDownloads | Out-Null

$fw = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$csc = Join-Path $fw 'csc.exe'
$wpf = Join-Path $fw 'WPF'

if (-not (Test-Path $csc)) {
    throw ".NET Framework 4.x csc.exe not found at $csc"
}

Write-Host '1/5 Generating multi-size dayslip.ico...' -ForegroundColor Cyan
$icoPath = Join-Path $PSScriptRoot 'dayslip.ico'
& powershell -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'generate-icon.ps1') -OutPath $icoPath

$appRefs = @(
    "/r:$wpf\PresentationFramework.dll",
    "/r:$wpf\PresentationCore.dll",
    "/r:$wpf\WindowsBase.dll",
    "/r:$fw\System.Xaml.dll",
    "/r:$fw\System.Windows.Forms.dll",
    "/r:$fw\System.Drawing.dll",
    "/r:$fw\System.Web.Extensions.dll",
    "/r:$fw\System.Net.Http.dll",
    "/r:$fw\System.Security.dll"
)

$allSrc = Get-ChildItem -Path $srcDir -Filter '*.cs' | Sort-Object Name | ForEach-Object { $_.FullName }

Write-Host "2/5 Compiling Dayslip.exe ($($allSrc.Count) source files)..." -ForegroundColor Cyan
$exeOut = Join-Path $distDir 'Dayslip.exe'
& $csc /nologo /target:winexe /optimize+ /platform:anycpu /win32icon:$icoPath "/win32manifest:$manifestPath" "/out:$exeOut" @appRefs @allSrc
if ($LASTEXITCODE -ne 0) { throw 'Failed to compile Dayslip.exe' }

Write-Host '3/5 Compiling DayslipTests.exe...' -ForegroundColor Cyan
$testSrc = $allSrc | Where-Object { (Split-Path -Leaf $_) -ne 'Program.cs' }
$testSrc += (Join-Path $testsDir 'DayslipTests.cs')
$testOut = Join-Path $distDir 'DayslipTests.exe'
& $csc /nologo /target:exe /optimize+ /platform:anycpu "/out:$testOut" @appRefs @testSrc
if ($LASTEXITCODE -ne 0) { throw 'Failed to compile DayslipTests.exe' }

Write-Host '4/5 Compiling Dayslip-Setup-1.0.0.exe...' -ForegroundColor Cyan
$setupOut = Join-Path $releasesDir 'Dayslip-Setup-1.0.0.exe'
$setupRefs = @(
    "/r:$wpf\PresentationFramework.dll",
    "/r:$wpf\PresentationCore.dll",
    "/r:$wpf\WindowsBase.dll",
    "/r:$fw\System.Xaml.dll"
)
& $csc /nologo /target:winexe /optimize+ /platform:anycpu /win32icon:$icoPath `
    "/resource:$exeOut,Dayslip.exe" `
    "/resource:$icoPath,dayslip.ico" `
    "/out:$setupOut" @setupRefs (Join-Path $PSScriptRoot 'DayslipSetup.cs')
if ($LASTEXITCODE -ne 0) { throw 'Failed to compile Dayslip-Setup-1.0.0.exe' }

Write-Host '5/5 Copying installer to public/downloads and generating SHA256SUMS.txt...' -ForegroundColor Cyan
Copy-Item -Path $setupOut -Destination (Join-Path $publicDownloads 'Dayslip-Setup-1.0.0.exe') -Force
$hash = (Get-FileHash -Algorithm SHA256 -Path $setupOut).Hash.ToLower()
"$hash  Dayslip-Setup-1.0.0.exe" | Set-Content -Path (Join-Path $releasesDir 'SHA256SUMS.txt') -Encoding ASCII

$size = (Get-Item $setupOut).Length
$appSize = (Get-Item $exeOut).Length
Write-Host "Built Dayslip.exe: $exeOut ($appSize bytes)" -ForegroundColor Green
Write-Host "Built Installer:   $setupOut ($size bytes, sha256=$hash)" -ForegroundColor Green
