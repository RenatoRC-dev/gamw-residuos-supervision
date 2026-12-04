# Simulador GPS DEMO controlado: una colectiva territorial existente, siete vehículos/cuentas, reloj real y final finito.
# GPS SIMULADO: no es evidencia de dispositivo físico ni determina cumplimiento. Nunca arranca solo al reiniciar el backend.
#   Preparar  : selecciona la colectiva de la fecha actual (o -Fecha AAAA-MM-DD) del escenario territorial.
#   Iniciar   : lanza una única instancia en segundo plano (bloqueo por PID en .local/demo/simulador.lock).
#   Estado | Pausar | Reanudar | Detener
param([Parameter(Mandatory)][ValidateSet('Preparar', 'Iniciar', 'Estado', 'Pausar', 'Reanudar', 'Detener')][string]$Accion, [string]$Fecha)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
$script = Join-Path $PSScriptRoot 'simular-colectiva.mjs'
switch ($Accion) {
    'Preparar' { if ($Fecha) { $env:DEMO_FECHA = $Fecha }; node (Join-Path $PSScriptRoot 'preparar-colectiva.mjs'); if ($LASTEXITCODE -ne 0) { throw 'No se pudo preparar la colectiva DEMO' } }
    'Iniciar' {
        Start-Process -FilePath 'node' -ArgumentList @(('"' + $script + '"')) -WorkingDirectory $DirDemo -WindowStyle Hidden -RedirectStandardOutput (Join-Path $DirDemo 'simulador.log') -RedirectStandardError (Join-Path $DirDemo 'simulador-error.log') | Out-Null
        Start-Sleep -Seconds 3
        node $script --estado
    }
    'Estado' { node $script --estado }
    'Pausar' { node $script --pausar }
    'Reanudar' { node $script --reanudar }
    'Detener' { node $script --detener }
}
