#!/usr/bin/env pwsh
# Vendors Shiki (plan 26) as one ES module the page imports on demand: client/vendor/shiki-<version>.min.js and its .LICENSE.
# The page has no build step, so this runs at dev time only, when Shiki or the languages change; it alone needs npm.
param(
    [string]$Version = '4.6.1',
    [string]$EsbuildVersion = '0.28.2'
)
$ErrorActionPreference = 'Stop'
$vendor = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..' 'src' 'LalamoMado' 'client' 'vendor'))
$languages = 'csharp', 'css', 'diff', 'html', 'javascript', 'json', 'markdown', 'powershell', 'python', 'shellscript', 'sql', 'typescript', 'xml', 'yaml'
$bundle = Join-Path $vendor "shiki-$Version.min.js"
$work = Join-Path ([IO.Path]::GetTempPath()) "edit-md-shiki-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $work | Out-Null
Push-Location $work
try {
    '{ "private": true, "type": "module" }' | Set-Content package.json
    & npm install --no-audit --no-fund --save-exact "shiki@$Version" "esbuild@$EsbuildVersion"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }

    @(
        $languages | ForEach-Object { "import $_ from '@shikijs/langs/$_';" }
        "import light from '@shikijs/themes/light-plus';"
        "import dark from '@shikijs/themes/dark-plus';"
        "export { createHighlighterCore } from 'shiki/core';"
        "export { createJavaScriptRegexEngine } from 'shiki/engine/javascript';"
        "export const languages = [$($languages -join ', ')].flat();"
        'export const themes = { light, dark };'
    ) | Set-Content entry.js
    & node node_modules/esbuild/bin/esbuild entry.js --bundle --format=esm --minify --target=es2022 --legal-comments=none --metafile=meta.json "--outfile=$bundle"
    if ($LASTEXITCODE) { exit $LASTEXITCODE }

    # One licence file for the bundle: every package esbuild took code from, identical licence texts listed once.
    $inputs = ((Get-Content meta.json -Raw | ConvertFrom-Json -AsHashtable).outputs.Values | Select-Object -First 1).inputs.Keys
    $packages = $inputs | ForEach-Object { if ($_ -match 'node_modules/((?:@[^/]+/)?[^/]+)/') { $Matches[1] } } | Sort-Object -Unique
    $packagesByLicence = [ordered]@{}
    foreach ($package in $packages) {
        $folder = Join-Path 'node_modules' $package
        $manifest = Get-Content (Join-Path $folder 'package.json') -Raw | ConvertFrom-Json
        $file = Get-ChildItem $folder -File | Where-Object Name -match '^licen[cs]e' | Select-Object -First 1
        if (-not $file) { throw "$package $($manifest.version) has no licence file" }
        $licence = (Get-Content $file.FullName -Raw).Trim()
        $packagesByLicence[$licence] = @($packagesByLicence[$licence]) + "$package $($manifest.version) ($($manifest.license))" | Where-Object { $_ }
    }
    @(
        "Shiki $Version, bundled for edit-md by scripts/vendor-shiki.ps1: shiki/core, the JavaScript regex engine,"
        "the grammars $($languages -join ', ') (and those they embed), and the themes Light+ and Dark+."
        'The grammars and themes come from VS Code and other projects through the tm-grammars and tm-themes collections, which record each one''s source and licence.'
        'Every package the bundle holds code from follows, with its licence.'
        foreach ($licence in $packagesByLicence.Keys) { ''; '=' * 80; $packagesByLicence[$licence] -join "`n"; '=' * 80; $licence }
    ) | Set-Content (Join-Path $vendor "shiki-$Version.LICENSE")
}
finally {
    Pop-Location
    Remove-Item -Recurse -Force $work
}
[pscustomobject]@{ bundle = $bundle; kilobytes = [math]::Round((Get-Item $bundle).Length / 1KB) } | ConvertTo-Json
