# Captures fresh screenshots of the live site into assets/screens (headless Chrome, 2x/3x scale).
# Usage: powershell -ExecutionPolicy Bypass -File presentation/capture.ps1 [-Site https://eco-guard.up.railway.app]
param([string]$Site = "https://eco-guard.up.railway.app")

$ErrorActionPreference = "Stop"
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$out = Join-Path $PSScriptRoot "assets\screens"
$profileDir = Join-Path $env:TEMP "eco-guard-slides-chrome"
New-Item -ItemType Directory -Force $out | Out-Null

# name, path, width, height, scale, theme (1 = light, 0 = dark)
# Mobile shots use 500 px: headless Chrome does not shrink the viewport below that.
$shots = @(
    @("home-hero",    "/",           1440,  900, 2, 1),
    @("home-full",    "/",           1440, 4400, 2, 1),
    @("home-dark",    "/",           1440,  900, 2, 0),
    @("map",          "/map",        1440,  900, 2, 1),
    @("point",        "/points/5",   1440, 1100, 2, 1),
    @("mobile-home",  "/",            500, 1040, 3, 1),
    @("mobile-point", "/points/23",   500, 1040, 3, 0)
)

foreach ($s in $shots) {
    $file = Join-Path $out "$($s[0]).png"
    $chromeArgs = @(
        "--headless=new", "--disable-gpu", "--hide-scrollbars",
        "--user-data-dir=$profileDir",
        "--blink-settings=preferredColorScheme=$($s[5])",
        "--force-device-scale-factor=$($s[4])",
        "--window-size=$($s[2]),$($s[3])",
        "--virtual-time-budget=20000",
        "--screenshot=$file",
        "$Site$($s[1])"
    )
    Start-Process -FilePath $chrome -ArgumentList $chromeArgs -Wait -NoNewWindow -RedirectStandardError (Join-Path $env:TEMP "eco-guard-chrome.log")
    Write-Host "captured $($s[0])"
}

# "Що можна здати" section cut out of the full home page (2x pixels)
Add-Type -AssemblyName System.Drawing
$full = [System.Drawing.Bitmap]::FromFile((Join-Path $out "home-full.png"))
$rect = New-Object System.Drawing.Rectangle 0, 2980, 2880, 2280
$crop = $full.Clone($rect, $full.PixelFormat)
$crop.Save((Join-Path $out "waste.png"), [System.Drawing.Imaging.ImageFormat]::Png)
$crop.Dispose(); $full.Dispose()
Write-Host "cropped waste"
