# Generates a multi-resolution Windows .ico file (16, 32, 48, 256) matching Dayslip's 4-square risograph logo.
param(
    [string]$OutPath = (Join-Path $PSScriptRoot 'dayslip.ico')
)

Add-Type -AssemblyName System.Drawing

function New-IconPng([int]$size) {
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $pad = [Math]::Max(1, [int]($size * 0.06))
    $box = $size - ($pad * 2)
    $penW = [Math]::Max(1, [float]($size * 0.06))

    $paperBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 253, 248))
    $inkPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 35, 31, 32), $penW)

    $g.FillRectangle($paperBrush, $pad, $pad, $box, $box)
    $g.DrawRectangle($inkPen, $pad, $pad, $box, $box)

    $gap = [Math]::Max(1, [int]($size * 0.08))
    $sq = [Math]::Max(2, [int](($box - ($gap * 3)) / 2))
    $x1 = $pad + $gap
    $x2 = $x1 + $sq + $gap
    $y1 = $pad + $gap
    $y2 = $y1 + $sq + $gap

    $b1 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 224, 90, 71))   # Terracotta
    $b2 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 46, 158, 107))  # Matcha
    $b3 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 242, 184, 48))  # Marigold
    $b4 = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 58, 110, 165))  # Cerulean

    $g.FillRectangle($b1, $x1, $y1, $sq, $sq)
    $g.FillRectangle($b2, $x2, $y1, $sq, $sq)
    $g.FillRectangle($b3, $x1, $y2, $sq, $sq)
    $g.FillEllipse($b4, $x2, $y2, $sq, $sq)

    $ms = New-Object System.IO.MemoryStream
    $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)

    $b1.Dispose(); $b2.Dispose(); $b3.Dispose(); $b4.Dispose()
    $paperBrush.Dispose(); $inkPen.Dispose()
    $g.Dispose(); $bmp.Dispose()
    $bytes = $ms.ToArray()
    $ms.Dispose()
    return ,$bytes
}

$sizes = @(16, 32, 48, 256)
$pngs = @()
foreach ($s in $sizes) {
    $pngs += ,(New-IconPng $s)
}

$fs = [System.IO.File]::Create($OutPath)
$bw = New-Object System.IO.BinaryWriter($fs)
# ICONDIR header
$bw.Write([uint16]0)
$bw.Write([uint16]1)
$bw.Write([uint16]$sizes.Count)

$offset = 6 + (16 * $sizes.Count)
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $s = $sizes[$i]
    $data = $pngs[$i]
    $dim = if ($s -ge 256) { [byte]0 } else { [byte]$s }
    $bw.Write($dim)
    $bw.Write($dim)
    $bw.Write([byte]0)
    $bw.Write([byte]0)
    $bw.Write([uint16]1)
    $bw.Write([uint16]32)
    $bw.Write([uint32]$data.Length)
    $bw.Write([uint32]$offset)
    $offset += $data.Length
}
for ($i = 0; $i -lt $sizes.Count; $i++) {
    $bw.Write($pngs[$i])
}
$bw.Flush(); $bw.Close(); $fs.Close()
Write-Host "Generated icon: $OutPath ($((Get-Item $OutPath).Length) bytes)"
