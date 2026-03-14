Param(
  [string]$PosPort = "3210",
  [string]$EnvFile = ""
)

$ErrorActionPreference = "Stop"

$RepoRoot = (Resolve-Path "$PSScriptRoot/../../..").Path
$NextDir = (Resolve-Path "$RepoRoot/nextjs_pos").Path
$DesktopDir = (Resolve-Path "$RepoRoot/nextjs_pos/desktop-tauri").Path
$SrcTauriDir = (Resolve-Path "$DesktopDir/src-tauri").Path
$ResourcesDir = Join-Path $SrcTauriDir "resources"
$NextResourcesDir = Join-Path $ResourcesDir "nextapp"
$NodeResourcesDir = Join-Path $ResourcesDir "node"
$PkgNodeDir = Join-Path $DesktopDir "package/win/node"
$DistDir = Join-Path $DesktopDir "dist"

Write-Host "RepoRoot: $RepoRoot"
Write-Host "NextDir:  $NextDir"
Write-Host "ResourcesDir: $ResourcesDir"
Write-Host "DistDir:      $DistDir"

New-Item -ItemType Directory -Force $ResourcesDir | Out-Null
New-Item -ItemType Directory -Force $DistDir | Out-Null

# IMPORTANT: Clean previously bundled resources BEFORE building Next.js.
# Otherwise Turbopack may scan `src-tauri/resources/nextapp` (which can contain
# a prior standalone build + node_modules) and hit out-of-root / recursive path issues.
if (Test-Path $NextResourcesDir) { Remove-Item -Recurse -Force $NextResourcesDir }
if (Test-Path $NodeResourcesDir) { Remove-Item -Recurse -Force $NodeResourcesDir }

Write-Host "Building Next.js (standalone)…"
Push-Location $NextDir
try {
  if (!(Test-Path "node_modules")) {
    npm install
  }
  npm run build

  if (!(Test-Path ".next/standalone")) {
    throw "Expected .next/standalone. Ensure next.config.ts has output: 'standalone'."
  }

  if (Test-Path $NextResourcesDir) { Remove-Item -Recurse -Force $NextResourcesDir }
  New-Item -ItemType Directory -Force $NextResourcesDir | Out-Null

  # Copy standalone server runtime
  Copy-Item -Recurse -Force ".next/standalone/*" $NextResourcesDir

  # Copy static assets expected by standalone server
  New-Item -ItemType Directory -Force (Join-Path $NextResourcesDir ".next/static") | Out-Null
  Copy-Item -Recurse -Force ".next/static/*" (Join-Path $NextResourcesDir ".next/static")

  if (Test-Path "public") {
    Copy-Item -Recurse -Force "public" $NextResourcesDir
  }

  # Include runtime env (optional). We copy to nextapp/.env and the Rust launcher
  # will load it before starting the server.
  $resolvedEnv = $null
  if ($EnvFile -and $EnvFile.Trim().Length -gt 0) {
    $candidate = Resolve-Path $EnvFile -ErrorAction SilentlyContinue
    if ($candidate) { $resolvedEnv = $candidate.Path }
  }
  if (-not $resolvedEnv) {
    foreach ($name in @('.env.desktop', '.env.production', '.env')) {
      $p = Join-Path $NextDir $name
      if (Test-Path $p) { $resolvedEnv = $p; break }
    }
  }
  if ($resolvedEnv) {
    Write-Host "Including env file: $resolvedEnv"
    Copy-Item -Force $resolvedEnv (Join-Path $NextResourcesDir ".env")
  } else {
    Write-Host "No env file included (set -EnvFile <path> or create .env.desktop)"
  }
}
finally {
  Pop-Location
}

# Optional: bundle a portable Node runtime (so the installed app does not depend on system Node).
if (Test-Path $PkgNodeDir) {
  $nodeExe = Join-Path $PkgNodeDir "node.exe"
  if (Test-Path $nodeExe) {
    Write-Host "Including portable Node runtime from: $PkgNodeDir"
    if (Test-Path $NodeResourcesDir) { Remove-Item -Recurse -Force $NodeResourcesDir }
    Copy-Item -Recurse -Force $PkgNodeDir $NodeResourcesDir
  } else {
    Write-Host "Node folder exists but node.exe not found at: $nodeExe (skipping)"
  }
} else {
  Write-Host "No portable Node runtime found at $PkgNodeDir (will rely on system Node if needed)"
}

Write-Host "Building desktop NSIS installer via Tauri (release)…"
Push-Location $SrcTauriDir
try {
  cargo tauri build
}
finally {
  Pop-Location
}

$bundleNsisDir = Join-Path $SrcTauriDir "target/release/bundle/nsis"
if (!(Test-Path $bundleNsisDir)) {
  throw "Expected Tauri bundle output folder at: $bundleNsisDir"
}

$setup = Get-ChildItem -Path $bundleNsisDir -Filter "*-setup.exe" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $setup) {
  throw "NSIS setup exe not found in: $bundleNsisDir"
}

Copy-Item -Force $setup.FullName (Join-Path $DistDir $setup.Name)
Write-Host "Done. Setup exe: $(Join-Path $DistDir $setup.Name)"
