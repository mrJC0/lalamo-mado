#!/usr/bin/env pwsh
# Vendors highlight.js (plan 26), the second highlighter, into client/vendor/: its prebuilt ES module with the common languages,
# PowerShell, which that set leaves out, and its Visual Studio pair of themes. Runs at dev time only, when the version changes; it alone needs npm.
param(
    [string]$Version = '11.12.0'
)
$ErrorActionPreference = 'Stop'
$vendor = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..' 'src' 'LalamoMado' 'client' 'vendor'))
$copies = [ordered]@{
    'es/highlight.min.js' = "highlight-$Version.min.js"
    'es/languages/powershell.min.js' = "highlight-$Version-powershell.min.js"
    'styles/vs.min.css' = "highlight-$Version-vs.min.css"
    'styles/vs2015.min.css' = "highlight-$Version-vs2015.min.css"
    'LICENSE' = "highlight-$Version.LICENSE"
}
$work = Join-Path ([IO.Path]::GetTempPath()) "edit-md-highlightjs-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $work | Out-Null
Push-Location $work
try {
    '{ "private": true }' | Set-Content package.json
    & npm install --no-audit --no-fund --save-exact "@highlightjs/cdn-assets@$Version"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
    $assets = Join-Path 'node_modules' '@highlightjs' 'cdn-assets'
    foreach ($from in $copies.Keys) { Copy-Item (Join-Path $assets $from) (Join-Path $vendor $copies[$from]) }
}
finally {
    Pop-Location
    Remove-Item -Recurse -Force $work
}
$copies.Values | ForEach-Object { [pscustomobject]@{ file = $_; kilobytes = [math]::Round((Get-Item (Join-Path $vendor $_)).Length / 1KB, 1) } } | ConvertTo-Json
