# Builds dist/AshenCrown.html: Phaser + every PNG in assets/ (as base64) + src/ code, all in one file.
# Usage: double-click build.bat, or:  powershell -ExecutionPolicy Bypass -File build.ps1 [-Out dist\other.html]
param([string]$Out = 'dist\AshenCrown.html')
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$out  = if ([IO.Path]::IsPathRooted($Out)) { $Out } else { Join-Path $root $Out }

function Get-SafeScript([string]$code, [string]$name) {
  # A literal "</script" inside inline JS would end the <script> tag early.
  # sourceURL makes errors in DevTools point at src/<file> instead of the big HTML.
  # Game code only: drop whole-line '// ...' comments (about 5% of the file). The empty line stays, so line numbers still match src/.
  if ($name) { $code = [regex]::Replace($code, '(?m)^[ \t]*// [^\r\n]*', '') }
  $tail = if ($name) { "`n//# sourceURL=$name" } else { '' }
  return '<script>' + ($code -replace '</script', '<\/script') + "$tail</script>`n"
}

# 1. Images: assets/tiles/grass.png -> key "tiles/grass"
$assetsDir = Join-Path $root 'assets'
$entries = @()
Get-ChildItem $assetsDir -Recurse -Filter *.png | Sort-Object FullName | ForEach-Object {
  $rel = $_.FullName.Substring($assetsDir.Length + 1) -replace '\\', '/'
  $key = $rel -replace '\.png$', ''
  $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName))
  $entries += "  `"$key`": `"data:image/png;base64,$b64`""
}
$assetsJs = "window.RR = window.RR || {};`nRR.ASSETS = {`n" + ($entries -join ",`n") + "`n};"

# 1b. Optional extra asset steps (e.g. audio) live in build-*.ps1 files next to this one.
#     Each must output a JS string (or nothing). Example: build-audio.ps1
$extraJs = ''
Get-ChildItem $root -Filter 'build-*.ps1' | Sort-Object Name | ForEach-Object {
  $r = & $_.FullName -Root $root
  if ($r) { $extraJs += ($r -join "`n") + "`n" }
}

# 2. Game code, in the order given by src/files.txt (supports folder patterns like systems/*.js).
#    Every file is its own <script>, so an error in one file does not stop the others from loading.
$srcDir = Join-Path $root 'src'
$seen = New-Object 'System.Collections.Generic.HashSet[string]'
$codeScripts = New-Object System.Text.StringBuilder
$count = 0
Get-Content (Join-Path $srcDir 'files.txt') | Where-Object { $_.Trim() -and -not $_.Trim().StartsWith('#') } | ForEach-Object {
  $pattern = $_.Trim()
  if ($pattern.Contains('*')) {
    $dir = Join-Path $srcDir (Split-Path $pattern)
    if (-not (Test-Path $dir)) { return }
    $files = [string[]](Get-ChildItem $dir -Filter (Split-Path $pattern -Leaf) -File | ForEach-Object { $_.FullName })
    if (-not $files) { return }
    [Array]::Sort($files, [StringComparer]::Ordinal)
  } else {
    $files = @(Join-Path $srcDir $pattern)
    if (-not (Test-Path $files[0])) { throw "src/files.txt lists missing file: $pattern" }
  }
  foreach ($f in $files) {
    $full = [IO.Path]::GetFullPath($f)
    if (-not $seen.Add($full)) { continue }
    $rel = 'src/' + ($full.Substring($srcDir.Length + 1) -replace '\\', '/')
    [void]$codeScripts.Append((Get-SafeScript ([IO.File]::ReadAllText($full)) $rel))
    $count++
  }
}

# 3. Stitch into the template
$phaser = [IO.File]::ReadAllText((Join-Path $root 'vendor\phaser.min.js'))
$scripts = (Get-SafeScript $phaser) + (Get-SafeScript ($assetsJs + "`n" + $extraJs) 'assets.js') + $codeScripts.ToString()
$html = [IO.File]::ReadAllText((Join-Path $srcDir 'template.html')).Replace('<!--SCRIPTS-->', $scripts)

New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
[IO.File]::WriteAllText($out, $html, (New-Object System.Text.UTF8Encoding $false))
$kb = [Math]::Round((Get-Item $out).Length / 1KB)
Write-Host "Built $out ($kb KB, $($entries.Count) images, $count source files)"
