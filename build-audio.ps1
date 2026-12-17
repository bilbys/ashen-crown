# Embeds assets/sfx/* and assets/music/* (.wav/.ogg/.mp3) as base64 data URIs for src/systems/audio.js.
# Called by build.ps1 with -Root; outputs one JS statement: RR.AUDIO = { 'sfx/swing': 'data:audio/wav;base64,...', ... };
param([string]$Root = $PSScriptRoot)
$mime = @{ '.wav' = 'audio/wav'; '.ogg' = 'audio/ogg'; '.mp3' = 'audio/mpeg' }
$entries = @()
foreach ($dir in 'sfx', 'music') {
  $path = Join-Path $Root "assets\$dir"
  if (-not (Test-Path $path)) { continue }
  Get-ChildItem $path -File | Where-Object { $mime.ContainsKey($_.Extension.ToLower()) } | Sort-Object Name | ForEach-Object {
    $key = "$dir/" + [IO.Path]::GetFileNameWithoutExtension($_.Name).ToLower()
    $b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($_.FullName))
    $entries += "  `"$key`": `"data:$($mime[$_.Extension.ToLower()]);base64,$b64`""
  }
}
if ($entries.Count) { Write-Host "Audio: $($entries.Count) file(s) embedded" }
"RR.AUDIO = {`n" + ($entries -join ",`n") + "`n};"
