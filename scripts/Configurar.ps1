# Instalación LOCAL reproducible de CiviTraza (Windows + PowerShell 5.1/7). Nunca configura producción.
#   .\scripts\Configurar.ps1 -Entorno QA                       QA sintético (qa_a1…qa_a5, qa_a4b, qa_a5b)
#   .\scripts\Configurar.ps1 -Entorno DEMO [-FechaReferencia 2026-12-04]   DEMO territorial municipal
# Pasos: prerrequisitos → dependencias web (npm ci) → compilación backend (Maven Wrapper) → secretos y configuración locales
# (.local, ignorado por Git) → PostGIS en Docker → Flyway V1–V30 al arrancar el backend → siembra idempotente → verificación.
# Para una segunda instalación en la misma máquina, defina antes GAMW_LOCAL_DIR, GAMW_DB_CONTENEDOR, GAMW_DB_PUERTO,
# GAMW_COMPOSE_PROYECTO, GAMW_DB_VOLUMEN, GAMW_DB_RED y los puertos GAMW_*_PUERTO (ver docs/instalacion/INSTALACION.md).
param([Parameter(Mandatory)][ValidateSet('QA', 'DEMO')][string]$Entorno, [string]$FechaReferencia, [switch]$OmitirCompilacion)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\comun\Entorno.ps1"

# 1) Prerrequisitos (versiones documentadas en docs/instalacion/INSTALACION.md).
$java = Get-Java
# java -version escribe en stderr: se lee mediante cmd para no convertirlo en error de PowerShell 5.1.
$versionJava = (cmd /c "`"$java`" -version 2>&1" | Select-Object -First 1) -as [string]
if ($versionJava -notmatch '"21') { throw "Se requiere Java 21; encontrado: $versionJava" }
foreach ($c in @('node', 'npm', 'docker', 'git')) { if (-not (Get-Command $c -ErrorAction SilentlyContinue)) { throw "Falta '$c' en el PATH." } }
$py = Get-Python
$nodeMayor = [int]((node --version).TrimStart('v').Split('.')[0])
if ($nodeMayor -lt 22) { throw "Se requiere Node.js 22 o posterior; encontrado $(node --version)" }
docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker no responde: inicie Docker Desktop.' }

# 2) Dependencias web (lockfile versionado).
$web = Join-Path $Raiz 'apps\web'
if (-not (Test-Path -LiteralPath (Join-Path $web 'node_modules\vite\bin\vite.js'))) {
    Push-Location $web; try { npm ci; if ($LASTEXITCODE -ne 0) { throw 'npm ci falló' } } finally { Pop-Location }
}

# 3) Backend (JAR ejecutable con las migraciones V1–V30 incluidas).
if (-not $OmitirCompilacion) {
    Push-Location (Join-Path $Raiz 'backend')
    try { & .\mvnw.cmd -q -DskipTests package; if ($LASTEXITCODE -ne 0) { throw 'Compilación del backend falló' } } finally { Pop-Location }
    $compilado = Get-ChildItem (Join-Path $Raiz 'backend\target') -Filter 'residuos-*.jar' | Where-Object { $_.Name -notmatch 'plain' } | Select-Object -First 1
    $destino = Join-Path $DirQa 'residuos-qa.jar'
    $enUso = $false
    if (Test-Path -LiteralPath $destino) { try { [IO.File]::Open($destino, 'Open', 'ReadWrite', 'None').Close() } catch { $enUso = $true } }
    if ($enUso) { Write-Warning 'El backend local está en ejecución: se conserva el JAR actual (detenga los servicios para actualizarlo).' }
    else { Copy-Item -LiteralPath $compilado.FullName -Destination $destino -Force -ErrorAction Stop }
}

# 4) Secretos, Compose, variables y seed QA generados en .local (idempotente; reutiliza secretos existentes).
& $py (Join-Path $PSScriptRoot 'qa\preparar.py')
if ($LASTEXITCODE -ne 0) { throw 'Preparación local falló' }

# 5) Arranque y siembra.
if ($Entorno -eq 'QA') {
    & (Join-Path $PSScriptRoot 'qa\Iniciar-Qa.ps1')
    & (Join-Path $PSScriptRoot 'qa\Sembrar-Qa.ps1')
} else {
    & (Join-Path $PSScriptRoot 'demo\Iniciar-Demo.ps1')
    if ($FechaReferencia) { & (Join-Path $PSScriptRoot 'demo\Sembrar-Demo.ps1') -FechaReferencia $FechaReferencia }
    else { & (Join-Path $PSScriptRoot 'demo\Sembrar-Demo.ps1') }
}
& (Join-Path $PSScriptRoot 'Estado.ps1')
Write-Output "Entorno $Entorno configurado. Accesos locales en $DirLocal (no versionados)."
exit 0  # el informe de estado puede consultar un entorno aún no configurado; no es un fallo de la instalación
