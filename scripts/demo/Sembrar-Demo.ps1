# Siembra idempotente del DEMO LOCAL (gamw_demo_local): base heredada de demostración + escenario territorial municipal
# (siete circuitos, colectivas históricas/actual/futuras, GPS sintético corregido). Requiere DEMO iniciado (Iniciar-Demo.ps1).
#   -FechaReferencia 2026-12-04  reproduce el dataset de referencia (fecha base fija, America/La_Paz).
#   sin parámetro                genera un dataset relativo a la fecha actual (solo en la primera siembra).
# Repetir la siembra no duplica ni cambia datos. Nunca borra ni recrea la base.
param([string]$FechaReferencia)
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
. "$PSScriptRoot\..\comun\Entorno.ps1"
$i = Get-Instancia
Assert-ContenedorLocal
if ($FechaReferencia -and $FechaReferencia -notmatch '^\d{4}-\d{2}-\d{2}$') { throw 'FechaReferencia debe tener el formato AAAA-MM-DD' }
$version = Invoke-Psql 'gamw_demo_local' "SELECT version FROM flyway_schema_history WHERE success ORDER BY installed_rank DESC LIMIT 1"
if ([int]$version -lt 30) { throw "Esquema DEMO en V$version; se exige V30 (inicie DEMO primero)." }
Wait-Salud $i.demoApi 10

# Clave DEMO local: se conserva la existente; si no hay, se genera una aleatoria (nunca versionada).
$accesos = Join-Path $DirDemo 'ACCESOS_DEMO.md'
if (Test-Path -LiteralPath $accesos) {
    $env:DEMO_CLAVE = (Select-String -LiteralPath $accesos -Pattern 'demostraci.n: (\S+)').Matches[0].Groups[1].Value
} elseif (-not $env:DEMO_CLAVE) {
    $bytes = New-Object byte[] 12; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $env:DEMO_CLAVE = 'Demo.' + ([Convert]::ToBase64String($bytes) -replace '[+/=]', 'x')
}
$hash = Join-Path $DirDemo 'hash-demo.txt'
if (-not (Test-Path -LiteralPath $hash)) {
    $repo = if ($env:MAVEN_REPO) { $env:MAVEN_REPO } else { Join-Path $HOME '.m2\repository' }
    $crypto = Get-ChildItem -Path (Join-Path $repo 'org\springframework\security\spring-security-crypto') -Recurse -Filter '*.jar' -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
    if (-not $crypto) { throw 'Falta spring-security-crypto en el repositorio Maven local: ejecute scripts\Configurar.ps1.' }
    $valor = & (Get-Java) --class-path $crypto.FullName (Join-Path $PSScriptRoot 'HashDemo.java') $env:DEMO_CLAVE
    if ($LASTEXITCODE -ne 0 -or -not $valor) { throw 'No se pudo calcular el hash BCrypt de la clave DEMO' }
    [IO.File]::WriteAllText($hash, $valor.Trim())
}
# Cronología del conjunto de referencia: la base heredada se sembró el 2026-12-02 (America/La_Paz) y el escenario territorial
# usa la fecha base 2026-12-04. Se conserva ese desfase de dos días en ambos modos; de lo contrario las jornadas heredadas se
# solapan con las colectivas de los mismos vehículos y el generador territorial rechaza el lote (correctamente).
# La siembra heredada se fija a las 23:00, después del último turno heredado (14:30–18:30): ningún servicio heredado queda con
# INICIO sin FIN. En la máquina original, los dos servicios en curso de 12-02 14:30 se cerraron después por operaciones locales
# posteriores, no reproducibles desde el seed; este instante reproduce ese estado final sin depender de ellas.
$fechaBase = if ($FechaReferencia) { $FechaReferencia } else { [DateTime]::UtcNow.AddHours(-4).ToString('yyyy-MM-dd') }
$env:DEMO_FECHA_BASE = $fechaBase
$env:DEMO_FECHA_REFERENCIA = ([DateTime]::ParseExact($fechaBase, 'yyyy-MM-dd', $null).AddDays(-2).ToString('yyyy-MM-dd')) + 'T23:00:00-04:00'

# 1) Base heredada de demostración (personas, cuentas, empresas, flota, rutas, historia previa) + reconciliación RBAC.
$base = Invoke-Psql 'gamw_demo_local' "SELECT EXISTS(SELECT 1 FROM empresa_operadora WHERE nit='4021558016')"
node (Join-Path $PSScriptRoot 'generar-demo.mjs') | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Generador DEMO falló' }
if ($base -ne 't') { Invoke-PsqlArchivo 'gamw_demo_local' (Join-Path $DirDemo 'demo-seed.sql') }
else { Write-Output 'Base DEMO existente: no se regeneran datos ni fechas.' }
Invoke-PsqlArchivo 'gamw_demo_local' (Join-Path $DirDemo 'demo-rbac.sql')

# 2) Escenario territorial (idempotente: si el manifiesto ya registra el escenario completo, solo verifica).
node (Join-Path $PSScriptRoot 'generar-demo.mjs') --territorial --aplicar
if ($LASTEXITCODE -ne 0) { throw 'Escenario territorial no aplicado; transacción revertida' }
Write-Output "DEMO sembrado. Accesos: $accesos"
