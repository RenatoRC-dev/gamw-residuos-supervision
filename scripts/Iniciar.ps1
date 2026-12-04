# Arranca un entorno LOCAL ya configurado (no siembra, no borra, no inicia simulaciones).
#   .\scripts\Iniciar.ps1 -Entorno QA | DEMO
param([Parameter(Mandatory)][ValidateSet('QA', 'DEMO')][string]$Entorno)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
if ($Entorno -eq 'QA') { & (Join-Path $PSScriptRoot 'qa\Iniciar-Qa.ps1') } else { & (Join-Path $PSScriptRoot 'demo\Iniciar-Demo.ps1') }
