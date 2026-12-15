param(
  [string]$VersionName,
  [int]$VersionCode = 0,
  [string]$Architectures = "armeabi-v7a,arm64-v8a",
  [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $PSScriptRoot
$GradleFile = Join-Path $RootDir "android\app\build.gradle"
$AppJsonFile = Join-Path $RootDir "app.json"
$PkgJsonFile = Join-Path $RootDir "package.json"
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

if ($VersionName) {
  $VersionName = $VersionName.Trim().TrimStart('v', 'V')
  $gradleContent = Get-Content -Raw -Path $GradleFile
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

$BundleDir = Join-Path $RootDir "android\app\build\outputs\bundle\playRelease"
$RawAabPath = Join-Path $BundleDir "app-playRelease.aab"
$NamedAabPath = Join-Path $BundleDir "LeafLog-v$ResolvedVersionName-play-release.aab"

Write-Host "Building Play Store AAB for LeafLog v$ResolvedVersionName (versionCode $ResolvedVersionCode, ABIs: $Architectures)..."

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
    & .\gradlew.bat bundlePlayRelease "-PreactNativeArchitectures=$Architectures"
    if ($LASTEXITCODE -ne 0) { throw "Gradle bundlePlayRelease failed." }
  } finally {
    Pop-Location
  }
}

if (-not (Test-Path $RawAabPath)) {
  throw "AAB not found at $RawAabPath"
}

Copy-Item -Path $RawAabPath -Destination $NamedAabPath -Force

$MergedManifest = Join-Path $RootDir "android\app\build\intermediates\merged_manifest\playRelease\processPlayReleaseMainManifest\AndroidManifest.xml"
if (Test-Path $MergedManifest) {
  $manifestText = Get-Content -Raw -Path $MergedManifest
  if ($manifestText -match "REQUEST_INSTALL_PACKAGES") {
    throw "Merged Play manifest still contains REQUEST_INSTALL_PACKAGES!"
  }
  if ($manifestText -match "SCHEDULE_EXACT_ALARM") {
    throw "Merged Play manifest still contains SCHEDULE_EXACT_ALARM!"
  }
  Write-Host "Verified merged playRelease manifest: REQUEST_INSTALL_PACKAGES and SCHEDULE_EXACT_ALARM removed."
}

$SizeMB = [math]::Round(((Get-Item $NamedAabPath).Length / 1MB), 2)
Write-Host "Play Store AAB ready: $NamedAabPath ($SizeMB MB)"
