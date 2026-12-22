# Dayslip Native Windows 11 Floating Desktop Widget
# Pure PowerShell + .NET WPF + System Tray (zero Rust, Electron, or Python required).
# Usage:
#   powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File .\DayslipWidget.ps1 -WidgetUrl "http://localhost:3000/w/<token>.png"
param(
    [Parameter(Mandatory = $true)]
    [string]$WidgetUrl,
    [string]$AppUrl = 'http://localhost:3000/journals',
    [string]$WidgetName = 'Dayslip',
    [int]$RefreshSeconds = 60
)

$ErrorActionPreference = 'Stop'

# Enforce TLS 1.2+ for HTTPS production deployments (Vercel, custom domains)
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13
} catch {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}

$safeName = ($WidgetName -replace '[^a-zA-Z0-9_-]+', '-').Trim('-')
if ([string]::IsNullOrWhiteSpace($safeName)) { $safeName = 'widget' }
if ($safeName.Length -gt 32) { $safeName = $safeName.Substring(0, 32) }

# Single-instance guard per widget name
$createdNew = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\DayslipWidget-$safeName", [ref]$createdNew)
if (-not $createdNew) {
    $mutex.Dispose()
    exit 0
}

Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase, System.Windows.Forms, System.Drawing

$appDataDir = Join-Path $env:LOCALAPPDATA 'Dayslip'
$posFile = Join-Path $appDataDir "widget-pos-$safeName.json"
$cacheFile = Join-Path $appDataDir "cache-$safeName.png"
$startupDir = [Environment]::GetFolderPath('Startup')
$startupShortcut = Join-Path $startupDir "Dayslip Widget - $safeName.lnk"
New-Item -ItemType Directory -Force -Path $appDataDir | Out-Null

function Get-DefaultPosition {
    $wa = [System.Windows.SystemParameters]::WorkArea
    return @{
        Left = [Math]::Max($wa.Left + 20, $wa.Right - 410)
        Top = $wa.Top + 28
    }
}

function Clamp-ToVirtualScreen([double]$left, [double]$top) {
    $vLeft = [System.Windows.SystemParameters]::VirtualScreenLeft
    $vTop = [System.Windows.SystemParameters]::VirtualScreenTop
    $vRight = $vLeft + [System.Windows.SystemParameters]::VirtualScreenWidth
    $vBottom = $vTop + [System.Windows.SystemParameters]::VirtualScreenHeight
    $clampedLeft = [Math]::Min([Math]::Max($left, $vLeft - 40), $vRight - 120)
    $clampedTop = [Math]::Min([Math]::Max($top, $vTop), $vBottom - 100)
    return @{ Left = $clampedLeft; Top = $clampedTop }
}

function Save-Position([double]$left, [double]$top) {
    try {
        @{ Left = $left; Top = $top } | ConvertTo-Json | Set-Content -Path $posFile -Encoding UTF8
    } catch {}
}

$window = New-Object System.Windows.Window
$window.Title = "Dayslip - $WidgetName"
$window.WindowStyle = 'None'
$window.AllowsTransparency = $true
$window.Background = [System.Windows.Media.Brushes]::Transparent
$window.ResizeMode = 'NoResize'
$window.SizeToContent = 'WidthAndHeight'
$window.Topmost = $false
$window.ShowInTaskbar = $false

$initPos = Get-DefaultPosition
if (Test-Path $posFile) {
    try {
        $saved = Get-Content -Path $posFile -Raw | ConvertFrom-Json
        $initPos = Clamp-ToVirtualScreen ([double]$saved.Left) ([double]$saved.Top)
    } catch {}
}
$window.Left = $initPos.Left
$window.Top = $initPos.Top

$border = New-Object System.Windows.Controls.Border
$border.CornerRadius = [System.Windows.CornerRadius]::new(4, 4, 18, 4)
$border.BorderBrush = [System.Windows.Media.SolidColorBrush]([System.Windows.Media.ColorConverter]::ConvertFromString('#33231F20'))
$border.BorderThickness = [System.Windows.Thickness]::new(1)
$border.Background = [System.Windows.Media.SolidColorBrush]([System.Windows.Media.ColorConverter]::ConvertFromString('#FFFDF8'))
$border.MaxWidth = 380

$shadow = New-Object System.Windows.Media.Effects.DropShadowEffect
$shadow.BlurRadius = 22
$shadow.ShadowDepth = 6
$shadow.Opacity = 0.22
$border.Effect = $shadow

$stack = New-Object System.Windows.Controls.StackPanel

$img = New-Object System.Windows.Controls.Image
$img.Stretch = 'Uniform'
$img.MaxWidth = 376

$statusBanner = New-Object System.Windows.Controls.Border
$statusBanner.Background = [System.Windows.Media.SolidColorBrush]([System.Windows.Media.ColorConverter]::ConvertFromString('#FFF3B0'))
$statusBanner.BorderBrush = [System.Windows.Media.SolidColorBrush]([System.Windows.Media.ColorConverter]::ConvertFromString('#F6E284'))
$statusBanner.BorderThickness = [System.Windows.Thickness]::new(0, 1, 0, 0)
$statusBanner.Padding = [System.Windows.Thickness]::new(10, 6, 10, 6)

$status = New-Object System.Windows.Controls.TextBlock
$status.Text = 'Loading Dayslip widget...'
$status.FontFamily = New-Object System.Windows.Media.FontFamily('Segoe UI')
$status.FontSize = 11
$status.TextWrapping = 'Wrap'
$status.HorizontalAlignment = 'Center'
$status.Foreground = [System.Windows.Media.SolidColorBrush]([System.Windows.Media.ColorConverter]::ConvertFromString('#231F20'))
$statusBanner.Child = $status

[void]$stack.Children.Add($img)
[void]$stack.Children.Add($statusBanner)
$border.Child = $stack
$window.Content = $border

function Set-ImageFromBytes([byte[]]$bytes) {
    $ms = New-Object System.IO.MemoryStream(,$bytes)
    try {
        $bmp = New-Object System.Windows.Media.Imaging.BitmapImage
        $bmp.BeginInit()
        $bmp.CacheOption = 'OnLoad'
        $bmp.StreamSource = $ms
        $bmp.EndInit()
        $bmp.Freeze()
        $img.Source = $bmp
        $img.Visibility = 'Visible'
    } finally {
        $ms.Dispose()
    }
}

# Load offline cached receipt immediately if present
if (Test-Path $cacheFile) {
    try {
        $cachedBytes = [System.IO.File]::ReadAllBytes($cacheFile)
        if ($cachedBytes.Length -gt 8) {
            Set-ImageFromBytes $cachedBytes
            $status.Text = 'Syncing...'
        }
    } catch {}
}

function Invoke-FetchBytes([string]$uri, [int]$timeoutMs = 5000) {
    $req = [System.Net.HttpWebRequest]::Create($uri)
    $req.Method = 'GET'
    $req.Timeout = $timeoutMs
    $req.ReadWriteTimeout = $timeoutMs
    $req.KeepAlive = $false
    $req.UserAgent = 'DayslipDesktopWidget/1.1'
    $resp = $req.GetResponse()
    try {
        $stream = $resp.GetResponseStream()
        $ms = New-Object System.IO.MemoryStream
        try {
            $stream.CopyTo($ms)
            return $ms.ToArray()
        } finally {
            $ms.Dispose()
            $stream.Dispose()
        }
    } finally {
        $resp.Dispose()
    }
}

function Update-WidgetImage {
    try {
        $sep = if ($WidgetUrl -match '\?') { '&' } else { '?' }
        $uri = "$WidgetUrl$($sep)t=$([DateTimeOffset]::UtcNow.ToUnixTimeSeconds())"
        $bytes = Invoke-FetchBytes $uri 5000
        if ($null -eq $bytes -or $bytes.Length -lt 8) {
            throw 'Empty image response'
        }
        Set-ImageFromBytes $bytes
        try { [System.IO.File]::WriteAllBytes($cacheFile, $bytes) } catch {}
        $statusBanner.Visibility = 'Collapsed'
    } catch [System.Net.WebException] {
        $httpCode = 0
        if ($_.Exception.Response -is [System.Net.HttpWebResponse]) {
            $httpCode = [int]$_.Exception.Response.StatusCode
        }
        if ($httpCode -eq 404 -or $httpCode -eq 401) {
            $status.Text = 'Widget token expired or deleted. Re-download from Dayslip.'
        } elseif ($null -ne $img.Source) {
            $status.Text = "Offline · cached slip ($(Get-Date -Format 'HH:mm'))"
        } else {
            $status.Text = "Waiting for Dayslip server ($WidgetUrl)..."
        }
        $statusBanner.Visibility = 'Visible'
    } catch {
        if ($null -ne $img.Source) {
            $status.Text = "Offline · cached slip ($(Get-Date -Format 'HH:mm'))"
        } else {
            $status.Text = 'Could not load widget. Right-click -> Refresh Now.'
        }
        $statusBanner.Visibility = 'Visible'
    }
}

function Invoke-ThermalExport {
    try {
        $inbox = Join-Path $env:USERPROFILE 'MorningSlips\inbox'
        New-Item -ItemType Directory -Force -Path $inbox | Out-Null
        $out = Join-Path $inbox ((Get-Date -Format 'yyyy-MM-dd') + '.png')
        $sep = if ($WidgetUrl -match '\?') { '&' } else { '?' }
        $bytes = Invoke-FetchBytes "$WidgetUrl$($sep)thermal=1" 8000
        [System.IO.File]::WriteAllBytes($out, $bytes)
        $status.Text = "Saved thermal slip to MorningSlips\inbox"
        $statusBanner.Visibility = 'Visible'
    } catch {
        [System.Windows.MessageBox]::Show("Could not export thermal slip. Check that Dayslip is running.`n`n$($_.Exception.Message)", 'Dayslip') | Out-Null
    }
}

function Set-StartupEnabled([bool]$enable) {
    if ($enable) {
        $scriptTarget = $PSCommandPath
        if ([string]::IsNullOrWhiteSpace($scriptTarget)) { return }
        $psExe = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
        $shell = New-Object -ComObject WScript.Shell
        $link = $shell.CreateShortcut($startupShortcut)
        $link.TargetPath = $psExe
        $link.Arguments = "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"$scriptTarget`" -WidgetUrl `"$WidgetUrl`" -AppUrl `"$AppUrl`" -WidgetName `"$WidgetName`" -RefreshSeconds $RefreshSeconds"
        $link.WorkingDirectory = Split-Path -Parent $scriptTarget
        $link.WindowStyle = 7
        $link.Save()
    } else {
        if (Test-Path $startupShortcut) {
            Remove-Item -Path $startupShortcut -Force -ErrorAction SilentlyContinue
        }
    }
}

function Toggle-Visibility {
    if ($window.Visibility -eq 'Visible') {
        $window.Hide()
    } else {
        $window.Show()
        $window.Activate() | Out-Null
    }
}

# WPF Context Menu
$menu = New-Object System.Windows.Controls.ContextMenu

$mHide = New-Object System.Windows.Controls.MenuItem; $mHide.Header = 'Hide to Tray'
$mHide.Add_Click({ $window.Hide() })

$mRefresh = New-Object System.Windows.Controls.MenuItem; $mRefresh.Header = 'Refresh Now'
$mRefresh.Add_Click({ Update-WidgetImage })

$mPin = New-Object System.Windows.Controls.MenuItem; $mPin.Header = 'Pin on Top'; $mPin.IsCheckable = $true
$mPin.Add_Click({ $window.Topmost = $mPin.IsChecked })

$mResetPos = New-Object System.Windows.Controls.MenuItem; $mResetPos.Header = 'Reset Position'
$mResetPos.Add_Click({
    $d = Get-DefaultPosition
    $window.Left = $d.Left
    $window.Top = $d.Top
    Save-Position $d.Left $d.Top
})

$mPrint = New-Object System.Windows.Controls.MenuItem; $mPrint.Header = 'Print to Thermal Inbox'
$mPrint.Add_Click({ Invoke-ThermalExport })

$mStartup = New-Object System.Windows.Controls.MenuItem
$mStartup.Header = 'Run at Windows Startup'
$mStartup.IsCheckable = $true
$mStartup.IsChecked = (Test-Path $startupShortcut)
$mStartup.Add_Click({ Set-StartupEnabled ([bool]$mStartup.IsChecked) })

$mOpen = New-Object System.Windows.Controls.MenuItem; $mOpen.Header = 'Open Dayslip Web App'
$mOpen.Add_Click({ Start-Process $AppUrl })

$mClose = New-Object System.Windows.Controls.MenuItem; $mClose.Header = 'Close Widget'
$mClose.Add_Click({ $window.Close() })

[void]$menu.Items.Add($mHide)
[void]$menu.Items.Add($mRefresh)
[void]$menu.Items.Add($mPin)
[void]$menu.Items.Add($mResetPos)
[void]$menu.Items.Add($mPrint)
[void]$menu.Items.Add($mStartup)
[void]$menu.Items.Add($mOpen)
[void]$menu.Items.Add((New-Object System.Windows.Controls.Separator))
[void]$menu.Items.Add($mClose)
$window.ContextMenu = $menu

# System Tray Icon (4-square risograph icon)
$trayBmp = New-Object System.Drawing.Bitmap(16, 16)
$g = [System.Drawing.Graphics]::FromImage($trayBmp)
$g.Clear([System.Drawing.Color]::FromArgb(255, 255, 253, 248))
$g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 90, 71))), 2, 2, 5, 5)
$g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 46, 158, 107))), 9, 2, 5, 5)
$g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 242, 184, 48))), 2, 9, 5, 5)
$g.FillRectangle((New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 58, 110, 165))), 9, 9, 5, 5)
$g.Dispose()
$trayIconHandle = $trayBmp.GetHicon()
$trayIconObj = [System.Drawing.Icon]::FromHandle($trayIconHandle)

$tray = New-Object System.Windows.Forms.NotifyIcon
$tray.Icon = $trayIconObj
$tray.Text = "Dayslip · $WidgetName"
$tray.Visible = $true

$trayMenu = New-Object System.Windows.Forms.ContextMenuStrip
$tmShow = $trayMenu.Items.Add('Show / Hide Widget')
$tmShow.Add_Click({ Toggle-Visibility })
$tmRefresh = $trayMenu.Items.Add('Refresh Now')
$tmRefresh.Add_Click({ Update-WidgetImage })
$tmOpen = $trayMenu.Items.Add('Open Dayslip Web App')
$tmOpen.Add_Click({ Start-Process $AppUrl })
$trayMenu.Items.Add('-') | Out-Null
$tmExit = $trayMenu.Items.Add('Exit')
$tmExit.Add_Click({ $window.Close() })

$tray.ContextMenuStrip = $trayMenu
$tray.Add_MouseClick({
    if ($_.Button -eq [System.Windows.Forms.MouseButtons]::Left) {
        Toggle-Visibility
    }
})

$window.Add_MouseLeftButtonDown({
    if ($_.ClickCount -eq 2) {
        Start-Process $AppUrl
    } else {
        $window.DragMove()
        Save-Position $window.Left $window.Top
    }
})

$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds([Math]::Max(15, $RefreshSeconds))
$timer.Add_Tick({ Update-WidgetImage })

$window.Add_Loaded({
    Update-WidgetImage
    $timer.Start()
})

$window.Add_Closed({
    $timer.Stop()
    $tray.Visible = $false
    $tray.Dispose()
    $trayIconObj.Dispose()
    $trayBmp.Dispose()
    try { $mutex.ReleaseMutex() } catch {}
    $mutex.Dispose()
})

[void]$window.ShowDialog()
