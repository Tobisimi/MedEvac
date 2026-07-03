Add-Type -AssemblyName System.Drawing

$red = [System.Drawing.Color]::FromArgb(192, 57, 43)
$white = [System.Drawing.Color]::White
$dir = Join-Path $PSScriptRoot "..\public\icons"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

function New-MedEvacIcon {
    param(
        [int]$Size,
        [bool]$Maskable
    )

    $bitmap = New-Object System.Drawing.Bitmap $Size, $Size
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.Clear($red)

    $margin = if ($Maskable) { [int]($Size * 0.1) } else { [int]($Size * 0.2) }
    $cross = [int]($Size * 0.12)
    $center = [int]($Size / 2)
    $arm = [int]($Size * 0.35)
    $brush = New-Object System.Drawing.SolidBrush $white

    $graphics.FillRectangle($brush, $center - [int]($cross / 2), $center - $arm, $cross, $arm * 2)
    $graphics.FillRectangle($brush, $center - $arm, $center - [int]($cross / 2), $arm * 2, $cross)
    $graphics.Dispose()

    return $bitmap
}

(New-MedEvacIcon -Size 192 -Maskable $false).Save(
    (Join-Path $dir "icon-192.png"),
    [System.Drawing.Imaging.ImageFormat]::Png
)
(New-MedEvacIcon -Size 512 -Maskable $false).Save(
    (Join-Path $dir "icon-512.png"),
    [System.Drawing.Imaging.ImageFormat]::Png
)
(New-MedEvacIcon -Size 512 -Maskable $true).Save(
    (Join-Path $dir "icon-512-maskable.png"),
    [System.Drawing.Imaging.ImageFormat]::Png
)

Write-Output "Icons generated in $dir"
