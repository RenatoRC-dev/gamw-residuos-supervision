# Funciones comunes de los entornos LOCALES QA/DEMO (se cargan con: . "$PSScriptRoot\..\comun\Entorno.ps1").
# Nunca apuntan a producción. No detienen procesos ajenos: un puerto ocupado por otro programa se informa y se aborta.
$ErrorActionPreference = 'Continue'  # PS 5.1: el stderr de programas externos (avisos de npm/docker/Maven) no es un error;
                                     # cada llamada externa se valida por $LASTEXITCODE y los fallos lanzan throw.
$script:Raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$script:DirLocal = if ($env:GAMW_LOCAL_DIR) { [IO.Path]::GetFullPath($env:GAMW_LOCAL_DIR) } else { Join-Path $script:Raiz '.local' }
$script:DirQa = Join-Path $script:DirLocal 'qa'
$script:DirDemo = Join-Path $script:DirLocal 'demo'
foreach ($d in @($script:DirQa, $script:DirDemo)) { New-Item -ItemType Directory -Force -Path $d -ErrorAction Stop | Out-Null }

function Get-Instancia {
    $archivo = Join-Path $script:DirQa 'instancia.json'
    if (-not (Test-Path -LiteralPath $archivo)) { throw "Falta $archivo. Ejecute primero scripts\Configurar.ps1 -Entorno QA" }
    Get-Content -LiteralPath $archivo -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
}

function Get-Python {
    foreach ($c in @('python', 'py', 'python3')) { if (Get-Command $c -ErrorAction SilentlyContinue) { return $c } }
    throw 'Python 3 no encontrado en PATH.'
}

function Get-Java {
    if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) { return (Join-Path $env:JAVA_HOME 'bin\java.exe') }
    $java = Get-Command java -ErrorAction SilentlyContinue
    if ($java) { return $java.Source }
    throw 'Java 21 no encontrado (defina JAVA_HOME o agregue java al PATH).'
}

function Get-JarBackend {
    $jar = Join-Path $script:DirQa 'residuos-qa.jar'
    if (-not (Test-Path -LiteralPath $jar)) { throw "Falta $jar. Ejecute scripts\Configurar.ps1 (compila el backend)." }
    $jar
}

function Set-EntornoProceso {
    $entorno = Get-Content -LiteralPath (Join-Path $script:DirQa 'entorno.json') -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json
    foreach ($p in $entorno.PSObject.Properties) { [Environment]::SetEnvironmentVariable($p.Name, [string]$p.Value, 'Process') }
}

function Assert-ContenedorLocal {
    $i = Get-Instancia
    $contenedor = (docker inspect $i.contenedor | ConvertFrom-Json)[0]
    if ($contenedor.Config.Labels.'bo.gob.warnes.gamw.environment' -ne 'synthetic-qa-local') { throw "El contenedor $($i.contenedor) no tiene la etiqueta de entorno local sintético; no se toca." }
}

# Devuelve $true si el puerto ya lo ocupa un proceso propio (patrón esperado), $false si está libre; aborta si es ajeno.
function Test-PuertoPropio([int]$Puerto, [string]$Patron) {
    $escucha = Get-NetTCPConnection -State Listen -LocalPort $Puerto -ErrorAction SilentlyContinue
    if (-not $escucha) { return $false }
    $proceso = Get-CimInstance Win32_Process -Filter "ProcessId=$($escucha[0].OwningProcess)"
    if ($proceso.CommandLine -notmatch $Patron) { throw "Puerto $Puerto ocupado por otro programa (PID $($escucha[0].OwningProcess)); no se detiene. Cambie el puerto en .local\qa\instancia.json." }
    return $true
}

function Wait-Salud([int]$Puerto, [int]$Segundos = 90) {
    $limite = (Get-Date).AddSeconds($Segundos)
    do {
        try { $salud = Invoke-RestMethod "http://127.0.0.1:$Puerto/api/technical/health" -TimeoutSec 2 } catch { $salud = $null }
        if ($salud.status -eq 'UP') { return }
        Start-Sleep -Milliseconds 700
    } while ((Get-Date) -lt $limite)
    throw "Backend en el puerto $Puerto sin health UP; revise los logs en $script:DirLocal."
}

function Invoke-Psql([string]$BaseDatos, [string]$Sql) {
    $i = Get-Instancia
    docker exec $i.contenedor psql -X -U postgres -d $BaseDatos -v ON_ERROR_STOP=1 -tAc $Sql
    if ($LASTEXITCODE -ne 0) { throw "Consulta fallida en $BaseDatos" }
}

function Invoke-PsqlArchivo([string]$BaseDatos, [string]$Archivo) {
    $i = Get-Instancia
    # Se copia el archivo (UTF-8 intacto): canalizarlo por PowerShell 5.1 degradaría los acentos.
    docker cp $Archivo "$($i.contenedor):/tmp/civitraza-siembra.sql"
    docker exec $i.contenedor psql -X -q -U postgres -d $BaseDatos -v ON_ERROR_STOP=1 -f /tmp/civitraza-siembra.sql
    if ($LASTEXITCODE -ne 0) { throw "Siembra fallida en $BaseDatos ($Archivo); la transacción se revirtió." }
}

$script:ArgumentosBackend = @('--debug=false', '--logging.level.root=INFO', '--spring.config.import=optional:file:qa-no-env.properties', '--spring.profiles.active=qa-rbac-local', '--gamw.rbac.qa-habilitado=true',
    '--gamw.administracion.provision-manual-habilitada=false', '--gamw.puntos-criticos.validacion-habilitada=false',
    '--gamw.evidencias.fotografias-habilitadas=false', '--gamw.reclamos.anexos-habilitados=false')

function Start-Backend([int]$Puerto, [bool]$Demo, [string]$Registro) {
    $jar = Get-JarBackend
    $argumentos = @('-jar', ('"' + $jar + '"'), "--server.port=$Puerto", "--gamw.reportes.entorno-demo=$($Demo.ToString().ToLower())") + $script:ArgumentosBackend
    $p = Start-Process -FilePath (Get-Java) -ArgumentList $argumentos -WorkingDirectory $script:DirQa -WindowStyle Hidden -RedirectStandardOutput "$Registro.log" -RedirectStandardError "$Registro-error.log" -PassThru -ErrorAction Stop
    $p.Id | Set-Content -LiteralPath "$Registro.pid"
}

function Start-Web([int]$Puerto, [int]$PuertoApi, [bool]$Demo, [string]$Registro) {
    $vite = Join-Path $script:Raiz 'apps\web\node_modules\vite\bin\vite.js'
    if (-not (Test-Path -LiteralPath $vite)) { throw 'Dependencias web ausentes: ejecute scripts\Configurar.ps1.' }
    $env:BACKEND_PROXY_TARGET = "http://127.0.0.1:$PuertoApi"
    $env:VITE_GAMW_ENTORNO_DEMO = $Demo.ToString().ToLower()
    # Mapa base (bajo volumen, atribución visible, política de uso de OSMF) y trazado por calles con el servidor público de
    # demostración OSRM: uso puntual de desarrollo, NO infraestructura de producción. Ambos pueden sustituirse por variables.
    if (-not $env:VITE_MAP_TILES_URL) { $env:VITE_MAP_TILES_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' }
    if (-not $env:VITE_MAP_TILES_MAXZOOM) { $env:VITE_MAP_TILES_MAXZOOM = '19' }
    if (-not $env:VITE_ROUTING_URL) { $env:VITE_ROUTING_URL = 'https://router.project-osrm.org' }
    $p = Start-Process -FilePath 'node' -ArgumentList @(('"' + $vite + '"'), '--host', '127.0.0.1', '--port', "$Puerto", '--strictPort') -WorkingDirectory (Join-Path $script:Raiz 'apps\web') -WindowStyle Hidden -RedirectStandardOutput "$Registro.log" -RedirectStandardError "$Registro-error.log" -PassThru -ErrorAction Stop
    $p.Id | Set-Content -LiteralPath "$Registro.pid"
}

function Wait-Web([int]$Puerto, [int]$Segundos = 60) {
    $limite = (Get-Date).AddSeconds($Segundos)
    do {
        try { if ((Invoke-WebRequest "http://127.0.0.1:$Puerto/acceso" -UseBasicParsing -TimeoutSec 3).StatusCode -eq 200) { return } } catch { }
        Start-Sleep -Milliseconds 700
    } while ((Get-Date) -lt $limite)
    throw "Web en el puerto $Puerto no disponible."
}
