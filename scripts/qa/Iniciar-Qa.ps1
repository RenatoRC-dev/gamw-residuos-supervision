# Arranca el entorno QA LOCAL: PostGIS (Docker), backend (Flyway V1–V30 al arrancar) y web. No siembra ni borra datos.
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
$i = Get-Instancia
docker compose -f (Join-Path $DirQa 'compose.yml') up -d --wait
if ($LASTEXITCODE -ne 0) { throw 'No arrancó PostGIS QA' }
Assert-ContenedorLocal
Set-EntornoProceso
$env:SERVER_PORT = "$($i.qaApi)"
$jar = [regex]::Escape((Get-JarBackend))
if (-not (Test-PuertoPropio $i.qaApi $jar)) { Start-Backend $i.qaApi $false (Join-Path $DirQa 'backend') }
Wait-Salud $i.qaApi
$vite = [regex]::Escape((Join-Path $Raiz 'apps\web\node_modules\vite\bin\vite.js'))
if (-not (Test-PuertoPropio $i.qaWeb $vite)) { Start-Web $i.qaWeb $i.qaApi $false (Join-Path $DirQa 'web') }
Wait-Web $i.qaWeb
Write-Output "QA disponible: http://127.0.0.1:$($i.qaWeb)/acceso · API http://127.0.0.1:$($i.qaApi)/api (accesos en $DirQa\ACCESOS_QA_LOCAL.md)"
