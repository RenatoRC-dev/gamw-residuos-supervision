# Arranca el entorno DEMO LOCAL: base gamw_demo_local en el mismo contenedor PostGIS local (sin tocar gamw_qa_local),
# backend en el puerto DEMO (Flyway V1–V30 al arrancar) y web DEMO. No siembra ni inicia simulaciones (ver Sembrar-Demo.ps1
# y Simulador.ps1). Nunca detiene procesos ajenos.
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
$i = Get-Instancia
docker compose -f (Join-Path $DirQa 'compose.yml') up -d --wait
if ($LASTEXITCODE -ne 0) { throw 'No arrancó PostGIS local' }
Assert-ContenedorLocal
Set-EntornoProceso
$existe = docker exec $i.contenedor psql -X -U postgres -tAc "SELECT 1 FROM pg_database WHERE datname='gamw_demo_local'"
if (-not $existe) {
    # Única creación permitida: la base DEMO vacía. Nunca se elimina ni recrea una base existente.
    docker exec $i.contenedor psql -X -U postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE gamw_demo_local OWNER postgres"
    docker exec $i.contenedor psql -X -U postgres -d gamw_demo_local -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS postgis"
    if ($env:GAMW_ROL_EJECUCION) { docker exec $i.contenedor psql -X -U postgres -v ON_ERROR_STOP=1 -c "GRANT CONNECT ON DATABASE gamw_demo_local TO $env:GAMW_ROL_EJECUCION" }
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la base DEMO' }
}
foreach ($n in @('DB_URL', 'SPRING_DATASOURCE_URL', 'SPRING_FLYWAY_URL')) {
    $v = [Environment]::GetEnvironmentVariable($n, 'Process')
    if ($v) { [Environment]::SetEnvironmentVariable($n, ($v -replace '/gamw_qa_local', '/gamw_demo_local'), 'Process') }
}
$env:SERVER_PORT = "$($i.demoApi)"
$jar = [regex]::Escape((Get-JarBackend))
if (-not (Test-PuertoPropio $i.demoApi $jar)) { Start-Backend $i.demoApi $true (Join-Path $DirDemo 'backend-demo') }
Wait-Salud $i.demoApi
$vite = [regex]::Escape((Join-Path $Raiz 'apps\web\node_modules\vite\bin\vite.js'))
if (-not (Test-PuertoPropio $i.demoWeb $vite)) { Start-Web $i.demoWeb $i.demoApi $true (Join-Path $DirDemo 'web-demo') }
Wait-Web $i.demoWeb
Write-Output "DEMO disponible: http://127.0.0.1:$($i.demoWeb)/acceso · API http://127.0.0.1:$($i.demoApi)/api (accesos en $DirDemo\ACCESOS_DEMO.md)"
