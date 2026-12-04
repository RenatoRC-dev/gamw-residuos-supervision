# Siembra idempotente del dataset QA sintético (gamw_qa_local). Requiere QA iniciado (Flyway aplicado por el backend).
# seed.sql valida la base destino, usa identificadores deterministas y ON CONFLICT DO NOTHING: repetirlo no duplica datos.
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
Assert-ContenedorLocal
$version = Invoke-Psql 'gamw_qa_local' "SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"
if ([int]$version -lt 30) { throw "Esquema QA en V$version; se exige V30 o posterior (arranque el backend primero)." }
Invoke-PsqlArchivo 'gamw_qa_local' (Join-Path $DirQa 'seed.sql')
$py = Get-Python
& $py (Join-Path $PSScriptRoot 'preparar-rbac.py')
if ($LASTEXITCODE -ne 0) { throw 'No se pudo generar la extensión RBAC QA' }
& $py (Join-Path $PSScriptRoot 'sembrar-rbac.py')
if ($LASTEXITCODE -ne 0) { throw 'Extensión RBAC QA falló; transacción revertida' }
Write-Output 'QA sembrado (idempotente).'
