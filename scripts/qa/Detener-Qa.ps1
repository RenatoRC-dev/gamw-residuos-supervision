# Detiene QA y DEMO locales (web, backend y contenedor PostGIS). Conserva volumen y datos. Nunca detiene procesos ajenos.
param([switch]$ConservarBaseDatos)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
$i = Get-Instancia
$jar = [regex]::Escape((Join-Path $DirQa 'residuos-qa.jar'))
$vite = [regex]::Escape((Join-Path $Raiz 'apps\web\node_modules\vite\bin\vite.js'))
foreach ($s in @(@{puerto = $i.qaWeb; patron = $vite }, @{puerto = $i.demoWeb; patron = $vite }, @{puerto = $i.qaApi; patron = $jar }, @{puerto = $i.demoApi; patron = $jar })) {
    if (Test-PuertoPropio $s.puerto $s.patron) {
        Stop-Process -Id (Get-NetTCPConnection -State Listen -LocalPort $s.puerto)[0].OwningProcess
        Write-Output "Detenido el servicio del puerto $($s.puerto)."
    }
}
if (-not $ConservarBaseDatos) {
    Assert-ContenedorLocal
    docker compose -f (Join-Path $DirQa 'compose.yml') stop
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener PostGIS local' }
}
Write-Output 'Servicios locales detenidos. Volumen y datos conservados.'
