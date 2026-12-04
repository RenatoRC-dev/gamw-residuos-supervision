# Detiene web, backend (QA y DEMO) y el contenedor PostGIS locales. Conserva volúmenes y datos; no toca procesos ajenos.
#   .\scripts\Detener.ps1 [-ConservarBaseDatos]
param([switch]$ConservarBaseDatos)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
& (Join-Path $PSScriptRoot 'qa\Detener-Qa.ps1') -ConservarBaseDatos:$ConservarBaseDatos
