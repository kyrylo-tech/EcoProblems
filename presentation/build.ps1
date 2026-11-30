# Renders slides.html into Eco-Guard.pdf with headless Chrome (1920x1080 pages).
# Usage: powershell -ExecutionPolicy Bypass -File presentation/build.ps1
$ErrorActionPreference = "Stop"
$chrome = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$html = Join-Path $PSScriptRoot "slides.html"
$pdf = Join-Path $PSScriptRoot "Eco-Guard.pdf"
$profileDir = Join-Path $env:TEMP "eco-guard-slides-chrome"

$chromeArgs = @(
    "--headless=new", "--disable-gpu",
    "--user-data-dir=$profileDir",
    "--no-pdf-header-footer",
    "--run-all-compositor-stages-before-draw",
    "--virtual-time-budget=15000",
    "--print-to-pdf=$pdf",
    ([System.Uri]$html).AbsoluteUri
)
Start-Process -FilePath $chrome -ArgumentList $chromeArgs -Wait -NoNewWindow -RedirectStandardError (Join-Path $env:TEMP "eco-guard-chrome.log")
Write-Host "PDF: $pdf"
