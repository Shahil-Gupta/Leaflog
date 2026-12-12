param(
  [string]$VersionName,
  [int]$VersionCode = 0,
  [string]$Notes = "",
  [switch]$SkipBuild,
  [string]$ReleaseRepo = "Shahil-Gupta/leaflog-release-apk"
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$GradleFile = Join-Path $RootDir "android\app\build.gradle"
$AppJsonFile = Join-Path $RootDir "app.json"
$PkgJsonFile = Join-Path $RootDir "package.json"

$gradleContent = Get-Content -Raw -Path $GradleFile

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

if ($VersionName) {
  $VersionName = $VersionName.Trim().TrimStart('v', 'V')
  $gradleContent = [regex]::Replace($gradleContent, 'versionName\s+"[^"]+"', "versionName `"$VersionName`"")
  [System.IO.File]::WriteAllText($GradleFile, $gradleContent, $utf8NoBom)

  if (Test-Path $AppJsonFile) {
    $appJson = Get-Content -Raw -Path $AppJsonFile
    $appJson = [regex]::Replace($appJson, '"version"\s*:\s*"[^"]+"', "`"version`": `"$VersionName`"")
    [System.IO.File]::WriteAllText($AppJsonFile, $appJson, $utf8NoBom)
  }
  if (Test-Path $PkgJsonFile) {
    $pkgJson = Get-Content -Raw -Path $PkgJsonFile
    $pkgJson = [regex]::Replace($pkgJson, '"version"\s*:\s*"[^"]+"', "`"version`": `"$VersionName`"")
    [System.IO.File]::WriteAllText($PkgJsonFile, $pkgJson, $utf8NoBom)
  }
}

if ($VersionCode -gt 0) {
  $gradleContent = Get-Content -Raw -Path $GradleFile
  $gradleContent = [regex]::Replace($gradleContent, 'versionCode\s+\d+', "versionCode $VersionCode")
  [System.IO.File]::WriteAllText($GradleFile, $gradleContent, $utf8NoBom)
}

$gradleContent = Get-Content -Raw -Path $GradleFile
$verMatch = [regex]::Match($gradleContent, 'versionName\s+"([^"]+)"')
$codeMatch = [regex]::Match($gradleContent, 'versionCode\s+(\d+)')
if (-not $verMatch.Success -or -not $codeMatch.Success) {
  throw "Could not read versionName / versionCode from $GradleFile"
}

$ResolvedVersionName = $verMatch.Groups[1].Value
$ResolvedVersionCode = [int]$codeMatch.Groups[1].Value
$TagName = "v$ResolvedVersionName"
$ApkName = "LeafLog-v$ResolvedVersionName-arm64-v8a-release.apk"
$ApkPath = Join-Path $RootDir "android\app\build\outputs\apk\release\$ApkName"

Write-Host "Publishing LeafLog $TagName (versionCode $ResolvedVersionCode) to $ReleaseRepo..."

if (-not $SkipBuild) {
  Push-Location $RootDir
  try {
    npm run typecheck
    if ($LASTEXITCODE -ne 0) { throw "TypeScript typecheck failed." }
  } finally {
    Pop-Location
  }

  Push-Location (Join-Path $RootDir "android")
  try {
    & .\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
    if ($LASTEXITCODE -ne 0) { throw "Gradle assembleRelease failed." }
  } finally {
    Pop-Location
  }
}

if (-not (Test-Path $ApkPath)) {
  throw "APK not found at $ApkPath"
}

$ApkHash = (Get-FileHash -Path $ApkPath -Algorithm SHA256).Hash.ToLower()
$ApkSize = (Get-Item $ApkPath).Length
if ([string]::IsNullOrWhiteSpace($Notes)) {
  $Notes = "LeafLog v$ResolvedVersionName (Build $ResolvedVersionCode)`n`n- arm64-v8a signed release APK`n- SHA-256: $ApkHash"
}

$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("leaflog-release-" + [System.Guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $TempDir | Out-Null

try {
  $VersionJsonPath = Join-Path $TempDir "version.json"
  $VersionPayload = [ordered]@{
    versionName = $ResolvedVersionName
    versionCode = $ResolvedVersionCode
    apkName = $ApkName
    sizeBytes = $ApkSize
    sha256 = $ApkHash
    releaseNotes = $Notes
    publishedAt = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
  } | ConvertTo-Json -Depth 4
  [System.IO.File]::WriteAllText($VersionJsonPath, $VersionPayload, [System.Text.UTF8Encoding]::new($false))

  $releaseExists = $false
  $prevErrPref = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  & gh release view $TagName --repo $ReleaseRepo 2>$null | Out-Null
  if ($LASTEXITCODE -eq 0) {
    $releaseExists = $true
  }
  $ErrorActionPreference = $prevErrPref

  if ($releaseExists) {
    Write-Host "Updating existing release $TagName on $ReleaseRepo..."
    & gh release edit $TagName --repo $ReleaseRepo --title "LeafLog v$ResolvedVersionName (Build $ResolvedVersionCode)" --notes $Notes
    if ($LASTEXITCODE -ne 0) { throw "Failed to update GitHub release metadata." }
    & gh release upload $TagName $ApkPath $VersionJsonPath --repo $ReleaseRepo --clobber
    if ($LASTEXITCODE -ne 0) { throw "Failed to upload release assets." }
  } else {
    Write-Host "Creating GitHub release $TagName on $ReleaseRepo..."
    & gh release create $TagName $ApkPath $VersionJsonPath --repo $ReleaseRepo --title "LeafLog v$ResolvedVersionName (Build $ResolvedVersionCode)" --notes $Notes --latest
    if ($LASTEXITCODE -ne 0) { throw "Failed to create GitHub release." }
  }

  Write-Host "Release $TagName published successfully!"
  & gh release view $TagName --repo $ReleaseRepo --json url,tagName,assets --jq '{url, tagName, assets: [.assets[] | {name, size}]}'
} finally {
  Remove-Item -Path $TempDir -Recurse -Force -ErrorAction SilentlyContinue
}
