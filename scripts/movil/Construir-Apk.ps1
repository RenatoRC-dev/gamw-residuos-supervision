# Compila el APK Android de depuración desde el código fuente (no se versionan APK).
#   .\scripts\movil\Construir-Apk.ps1 [-ApiUrl http://127.0.0.1:18080/api] [-TeselasUrl https://tile.openstreetmap.org/{z}/{x}/{y}.png]
# Por defecto apunta al backend QA local por USB con «adb reverse tcp:18080 tcp:18080». Para red local use la IP del equipo
# (solo desarrollo, HTTP). Producción exige HTTPS y una URL institucional que no forma parte de este repositorio.
param([string]$ApiUrl, [string]$TeselasUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', [switch]$Analizar)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
if (-not $ApiUrl) { $puerto = try { (Get-Instancia).qaApi } catch { 18080 }; $ApiUrl = "http://127.0.0.1:$puerto/api" }
$flutter = if ($env:FLUTTER_HOME) { Join-Path $env:FLUTTER_HOME 'bin\flutter.bat' } else { 'flutter' }
Push-Location (Join-Path $Raiz 'apps\mobile')
try {
    & $flutter --version
    & $flutter pub get; if ($LASTEXITCODE -ne 0) { throw 'flutter pub get falló' }
    if ($Analizar) { & $flutter analyze; if ($LASTEXITCODE -ne 0) { throw 'flutter analyze con hallazgos' }; & $flutter test; if ($LASTEXITCODE -ne 0) { throw 'flutter test falló' } }
    & $flutter build apk --debug "--dart-define=GAMW_API_URL=$ApiUrl" "--dart-define=GAMW_MAP_TILES_URL=$TeselasUrl"
    if ($LASTEXITCODE -ne 0) { throw 'flutter build apk falló' }
    Write-Output "APK: $(Join-Path (Get-Location) 'build\app\outputs\flutter-apk\app-debug.apk') (API $ApiUrl)"
} finally { Pop-Location }
