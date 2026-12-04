# Comprobación de salud de solo lectura: contenedor PostGIS, versión Flyway, backend y web de QA y DEMO.
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\comun\Entorno.ps1"
$i = Get-Instancia
$estado = docker inspect -f '{{.State.Health.Status}}' $i.contenedor 2>$null
Write-Output ("PostGIS {0} (127.0.0.1:{1}): {2}" -f $i.contenedor, $i.puertoBd, $(if ($estado) { $estado } else { 'no existe' }))
foreach ($e in @(@{n = 'QA'; bd = 'gamw_qa_local'; api = $i.qaApi; web = $i.qaWeb }, @{n = 'DEMO'; bd = 'gamw_demo_local'; api = $i.demoApi; web = $i.demoWeb })) {
    $version = if ($estado -eq 'healthy') { docker exec $i.contenedor psql -X -U postgres -d $e.bd -tAc "SELECT max(version::int) FROM flyway_schema_history WHERE success" 2>$null } else { $null }
    try { $salud = (Invoke-RestMethod "http://127.0.0.1:$($e.api)/api/technical/health" -TimeoutSec 3).status } catch { $salud = 'sin respuesta' }
    try { $web = (Invoke-WebRequest "http://127.0.0.1:$($e.web)/acceso" -UseBasicParsing -TimeoutSec 3).StatusCode } catch { $web = 'sin respuesta' }
    Write-Output ("{0}: BD {1} Flyway V{2} · API :{3} {4} · web :{5} {6}" -f $e.n, $e.bd, $(if ($version) { $version.Trim() } else { '-' }), $e.api, $salud, $e.web, $web)
}
exit 0  # informe de solo lectura: un entorno detenido o no configurado no es un fallo
