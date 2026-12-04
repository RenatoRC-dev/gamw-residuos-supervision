"""Preparación LOCAL del entorno QA sintético (nunca producción).

Genera en .local/qa (ignorado por Git): secretos aleatorios (config.json), Compose de PostGIS, rol de ejecución, variables del
backend/web (entorno.json), seed.sql determinista, accesos locales. Idempotente: reutiliza los secretos ya generados.
"""
from pathlib import Path
import subprocess, json, secrets, uuid, re, os, sys, glob

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'comun'))
from entorno import RAIZ as root, QA as qa, instancia  # noqa: E402

inst = instancia()
def uid(s): return str(uuid.uuid5(uuid.NAMESPACE_URL,'gamw-synthetic-qa-v1/'+s))
config_file=qa/'config.json'
if not config_file.exists():
    config_file.write_text(json.dumps({'db':secrets.token_hex(24),'runtime':secrets.token_hex(24),'jwt':secrets.token_hex(48),
                                       'qaClave':os.environ.get('GAMW_QA_CLAVE') or 'Qa.'+secrets.token_urlsafe(12)}))
c=json.loads(config_file.read_text())
if 'qaClave' not in c:
    # Instalación previa a la consolidación: conserva la clave con la que ya se sembraron sus cuentas (hash existente).
    c['qaClave'] = '12345678' if (qa/'password-hash.txt').exists() else 'Qa.'+secrets.token_urlsafe(12)
    config_file.write_text(json.dumps(c))
(qa/'init.sql').write_text("CREATE ROLE gamw_qa_runtime LOGIN PASSWORD '"+c['runtime']+"';\n")
(qa/'compose.yml').write_text('''name: '''+inst['proyecto']+'''
services:
  db:
    image: postgis/postgis:16-3.7
    container_name: '''+inst['contenedor']+'''
    restart: unless-stopped
    labels:
      bo.gob.warnes.gamw.environment: synthetic-qa-local
      bo.gob.warnes.gamw.baseline: 19348b7
    environment:
      POSTGRES_DB: gamw_qa_local
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: '''+c['db']+'''
    ports:
      - "127.0.0.1:'''+str(inst['puertoBd'])+''':5432"
    volumes:
      - datos:/var/lib/postgresql/data
      - ./init.sql:/docker-entrypoint-initdb.d/10-qa.sql:ro
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d gamw_qa_local"]
      interval: 5s
      timeout: 3s
      retries: 20
volumes:
  datos:
    name: '''+inst['volumen']+'''
    labels:
      bo.gob.warnes.gamw.environment: synthetic-qa-local
networks:
  default:
    name: '''+inst['red']+'''
    labels:
      bo.gob.warnes.gamw.environment: synthetic-qa-local
''')
env={'DB_URL':'jdbc:postgresql://127.0.0.1:'+str(inst['puertoBd'])+'/gamw_qa_local','DB_USERNAME':'gamw_qa_runtime','DB_PASSWORD':c['runtime'],
 'SPRING_FLYWAY_USER':'postgres','SPRING_FLYWAY_PASSWORD':c['db'],'GAMW_FLYWAY_LOCATIONS':'classpath:db/migration,classpath:db/privilegios','GAMW_ROL_EJECUCION':'gamw_qa_runtime',
 'GAMW_JWT_SECRET':c['jwt'],'SERVER_ADDRESS':'127.0.0.1','SERVER_PORT':str(inst['qaApi']),'SPRING_PROFILES_ACTIVE':'','GAMW_WEB_INTEGRACION':'true',
 'BACKEND_PROXY_TARGET':'http://127.0.0.1:'+str(inst['qaApi']),'VITE_API_BASE_URL':'/api','VITE_GAMW_DESARROLLO_LOCAL':'false',
 'VITE_MAP_STYLE_URL':'data:application/json,%7B%22version%22%3A8%2C%22sources%22%3A%7B%7D%2C%22layers%22%3A%5B%7B%22id%22%3A%22fondo%22%2C%22type%22%3A%22background%22%2C%22paint%22%3A%7B%22background-color%22%3A%22%23f3f4f6%22%7D%7D%5D%7D',
 'VITE_MAP_LONGITUDE':'-63.166','VITE_MAP_LATITUDE':'-17.51'}
(qa/'entorno.json').write_text(json.dumps(env))
(qa/'mobile-qa.json').write_text(json.dumps({'GAMW_API_URL':'http://127.0.0.1:'+str(inst['qaApi'])+'/api'}))
def hash_bcrypt(clave):
    """BCrypt coste 12 con la misma biblioteca del backend (spring-security-crypto del repositorio Maven local)."""
    repo = Path(os.environ.get('MAVEN_REPO', Path.home()/'.m2'/'repository'))
    jars = sorted(glob.glob(str(repo/'org/springframework/security/spring-security-crypto/*/*.jar')))
    if not jars: sys.exit('Falta spring-security-crypto en el repositorio Maven local: compile antes el backend (mvnw package).')
    fuente = Path(__file__).resolve().parents[1]/'demo'/'HashDemo.java'
    return subprocess.check_output(['java','--class-path',jars[-1],str(fuente),clave]).decode().strip()
hashfile=qa/'password-hash.txt'
if not hashfile.exists():
    hashfile.write_text(hash_bcrypt(c['qaClave']))
h=hashfile.read_text().strip()
sql=["\\set ON_ERROR_STOP on",'BEGIN;',"SET TIME ZONE 'America/La_Paz';", "DO $$ BEGIN IF current_database()<>'gamw_qa_local' THEN RAISE EXCEPTION 'Solo BD QA aislada'; END IF; END $$;", "SELECT pg_advisory_xact_lock(19348,7);"]
def q(v):
    if v is None:return 'NULL'
    if isinstance(v,bool):return str(v).lower()
    if isinstance(v,(int,float)):return str(v)
    return "'"+str(v).replace("'","''")+"'"
manifest=[]
def ins(table,**cols):
    vals=[v[1:] if isinstance(v,str) and v.startswith('@') else q(v) for v in cols.values()]
    sql.append('INSERT INTO '+table+' ('+','.join(cols)+') VALUES ('+','.join(vals)+') ON CONFLICT DO NOTHING;')
    manifest.append({'tabla':table, **{k:v for k,v in cols.items() if k=='id' or k.endswith('_id')}})
label='SYNTHETIC QA DATA'
created='2026-01-01T00:00:00-04:00'
identidad_creada='2025-01-01T00:00:00-04:00'
actors=['a1','a2','a3','a4','a5','a4b','a5b']
for a in actors:
    ins('persona_natural',id=uid('persona-'+a),ci='QA-'+a.upper(),nombres=label+' '+a.upper(),activo=True,creado_en=identidad_creada,actualizado_en=identidad_creada)
    ins('usuario',id=uid('usuario-'+a),persona_natural_id=uid('persona-'+a),nombre_usuario='qa_'+a,contrasena_hash=h,activo=True,creado_en=identidad_creada,actualizado_en=identidad_creada)
municipal=re.findall(r"'([A-Z_]+)'",(root/'backend/src/main/resources/db/migration/V19__remediacion_autorizacion_operativa.sql').read_text().split('ALTER TABLE concesion_periodo_operador')[0])
read=[p for p in municipal if (p.endswith('_CONSULTAR') or p.startswith('GPS_')) and p!='USUARIOS_CONSULTAR']
for a,perms in [('a1',municipal),('a2',read),('a3',read+['INSPECCION_REGISTRAR','FISCALIZACION_EMITIR','CORRECTIVA_SOLICITAR','CORRECTIVA_VERIFICAR','RECLAMO_REGISTRAR','RECLAMO_REVISAR','PUNTO_CRITICO_REGISTRAR','REFERENCIA_ESPACIAL_GESTIONAR'])]:
    for p in dict.fromkeys(perms):
        ins('concesion_permiso',id=uid(a+'-'+p),usuario_id=uid('usuario-'+a),permiso=p,alcance='MUNICIPAL_GAMW',otorgado_en=created,operador_local=label,motivo=label+' concesion tecnica aislada; NO rol institucional')
        if a=='a1' and p not in ['USUARIOS_CONSULTAR','USUARIOS_GESTIONAR','PERMISOS_ADMINISTRAR']:
            ins('facultad_delegacion',id=uid('facultad-'+p),administrador_id=uid('usuario-a1'),permiso=p,permite_historico=False,motivo=label+' facultad exclusivamente QA',operador_local=label,otorgado_en=created)
for a in ['a2','a3']:
    sql.append("UPDATE concesion_permiso SET revocado_en='2026-12-01T20:20:00-04:00',revocado_por_local='SYNTHETIC QA DATA',motivo_revocacion='SYNTHETIC QA DATA ajuste de minimo privilegio en preparacion' WHERE id="+q(uid(a+'-USUARIOS_CONSULTAR'))+' AND revocado_en IS NULL;')
    manifest.append({'tabla':'concesion_permiso','id':uid(a+'-USUARIOS_CONSULTAR'),'nota':label+' concesion revocada durante preparacion, solo si ya existia'})
for p in ['INSPECCION_REGISTRAR','CORRECTIVA_SOLICITAR','RECLAMO_REGISTRAR','RECLAMO_REVISAR']:
    ins('concesion_permiso',id=uid('historica-a3-'+p),usuario_id=uid('usuario-a3'),permiso=p,alcance='MUNICIPAL_GAMW',otorgado_en=identidad_creada,operador_local=label,motivo=label+' concesion historica simulada 2025',revocado_en='2025-12-31T23:59:59-04:00',revocado_por_local=label,motivo_revocacion=label+' fin de intervalo historico simulado')
for b in ['a','b']:
    empresa=uid('empresa-'+b);periodo=uid('periodo-'+b);ruta=uid('ruta-'+b)
    conductor='a5' if b=='a' else 'a5b';supervisor='a4' if b=='a' else 'a4b'
    ins('empresa_operadora',id=empresa,razon_social=label+' Operadora '+b.upper(),nombre_comercial=label,activo=True,creado_en=identidad_creada,actualizado_en=identidad_creada)
    ins('periodo_servicio',id=periodo,empresa_operadora_id=empresa,fecha_inicio='2026-01-01',fecha_fin='2027-12-31',activo=True,creado_en=created,actualizado_en=created)
    ins('periodo_servicio',id=uid('periodo-historico-'+b),empresa_operadora_id=empresa,fecha_inicio='2025-01-01',fecha_fin='2025-12-31',activo=False,creado_en='2025-01-01T00:00:00-04:00',actualizado_en=created)
    for a in [conductor,supervisor]:
        ins('vinculo_persona_empresa',id=uid('vinculo-'+a),persona_id=uid('persona-'+a),empresa_operadora_id=empresa,fecha_inicio='2025-01-01',activo=True,creado_en='2025-01-01T00:00:00-04:00',actualizado_en=created)
        ins('vinculo_persona_funcion',vinculo_persona_empresa_id=uid('vinculo-'+a),funcion_operativa_id='00000000-0000-4000-8000-000000000001' if a==conductor else '00000000-0000-4000-8000-000000000002')
    ins('vehiculo',id=uid('vehiculo-'+b),placa='SYNTHETIC-QA-'+b.upper(),anio=2023,capacidad_carga_kg=8000,capacidad_volumen_m3=15,activo=True,creado_en=identidad_creada,actualizado_en=identidad_creada)
    ins('vinculo_vehiculo_empresa',id=uid('vehiculo-vinculo-'+b),vehiculo_id=uid('vehiculo-'+b),empresa_operadora_id=empresa,fecha_inicio='2025-01-01',activo=True,creado_en='2025-01-01T00:00:00-04:00',actualizado_en=created)
    ins('ruta',id=ruta,codigo='SYNTHETIC-QA-'+b.upper(),nombre=label+' Ruta referencia '+b.upper(),activo=True,creado_en='2025-01-01T00:00:00-04:00',actualizado_en=created)
    offset=0 if b=='a' else .02
    geom="@ST_GeomFromText('LINESTRING("+','.join(f'{-63.170+offset+i*.001} {-17.515+i*.0005}' for i in range(10))+ ")',4326)"
    for v in [1,2]:
        ins('ruta_version',id=uid(f'version-{b}-{v}'),ruta_id=ruta,numero_version=v,geometria=geom,vigente_desde='2025-01-01T00:00:00-04:00' if v==1 else created,vigente_hasta=created if v==1 else None,motivo_cambio=label+' geometria ficticia NO ruta oficial',creado_en='2025-01-01T00:00:00-04:00' if v==1 else created)
    for tipo in ['PUNTO','GEOCERCA']:
        ref=uid('referencia-'+b+'-'+tipo)
        ins('referencia_espacial',id=ref)
        x=-63.165+offset
        forma=f'@ST_SetSRID(ST_MakePoint({x},-17.5125),4326)' if tipo=='PUNTO' else f"@ST_GeomFromText('POLYGON(({x-.002} -17.515,{x+.002} -17.515,{x+.002} -17.510,{x-.002} -17.510,{x-.002} -17.515))',4326)"
        ins('referencia_espacial_version',id=uid(ref+'version'),referencia_id=ref,numero_version=1,ruta_version_id=uid('version-'+b+'-2'),nombre=label+' '+tipo+' '+b.upper(),tipo=tipo,geometria=forma,radio_metros=60 if tipo=='PUNTO' else None,vigente_desde=created,motivo=label+' sin validacion de campo',creado_por=uid('usuario-a3'))
    for p in ['PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR','JORNADA_REPROGRAMAR','CORRECTIVA_CONSULTAR','CORRECTIVA_RESPONDER']:
        ins('concesion_periodo_operador',id=uid(supervisor+'-'+p),usuario_id=uid('usuario-'+supervisor),periodo_servicio_id=periodo,permiso=p,incluye_historico=True,otorgado_en=created,operador_local=label,motivo=label+' solo empresa y periodo '+b.upper())
    for k in ['historica','finalizada','en-curso','sin-gps','planificada','antecedente','sucesora']:
        from datetime import datetime,timedelta
        dates={'historica':'2025-11-20','finalizada':'2026-11-30','en-curso':'2026-12-01','sin-gps':'2026-11-29','planificada':'2026-12-02','antecedente':'2026-12-03','sucesora':'2026-12-04'}
        base=datetime.fromisoformat(dates[k]+'T07:00:00-04:00');j=uid('jornada-'+b+'-'+k);ass=uid('asignacion-'+b+'-'+k)
        ins('jornada',id=j,periodo_servicio_id=uid('periodo-historico-'+b) if k=='historica' else periodo,ruta_version_id=uid(f'version-{b}-'+('1' if k=='historica' else '2')),inicio_programado=base.isoformat(),fin_programado=(base+timedelta(hours=4)).isoformat(),jornada_antecedente_id=uid('jornada-'+b+'-antecedente') if k=='sucesora' else None,motivo_reprogramacion=label+' simulacion reprogramacion' if k=='sucesora' else None,vigente=k!='antecedente',creado_en=(base-timedelta(days=2)).isoformat(),actualizado_en=(base-timedelta(days=2)).isoformat())
        ins('asignacion_jornada',id=ass,jornada_id=j,vinculo_vehiculo_empresa_id=uid('vehiculo-vinculo-'+b),vinculo_persona_empresa_id=uid('vinculo-'+conductor),vigente_desde=(base-timedelta(days=1)).isoformat(),creado_en=(base-timedelta(days=1)).isoformat())
        if k not in ['historica','finalizada','en-curso']:continue
        for e,minutes in [('INICIO',0)]+([] if k=='en-curso' else [('FIN',65)]):
            ins('evento_ejecucion_jornada',id=uid(j+e),evento_cliente_id=uid(j+'cliente-'+e),jornada_id=j,asignacion_jornada_id=ass,tipo_evento=e,capturado_en=(base+timedelta(minutes=minutes)).isoformat(),recibido_en=(base+timedelta(minutes=minutes+10)).isoformat(),usuario_id=uid('usuario-'+conductor))
        for i,m in enumerate([1,2,3,4,5,6,7,8,30,31,32,33,34,35,36,50,51,52,53,54]):
            ins('posicion_gps',id=uid(j+'gps-'+str(i)),captura_id=uid(j+'captura-'+str(i)),jornada_id=j,asignacion_jornada_id=ass,usuario_id=uid('usuario-'+conductor),capturado_en=(base+timedelta(minutes=m)).isoformat(),recibido_en=(base+timedelta(minutes=max(40,m+1))).isoformat(),geometria=f'@ST_SetSRID(ST_MakePoint({-63.170+offset+min(i,9)*.001},{-17.515+min(i,9)*.0005}),4326)',precision_metros=5+(i%4)*3)
        inc=uid(j+'incidencia');insp=uid(j+'inspeccion');accion=uid(j+'accion');rec=uid(j+'reclamo')
        ins('incidencia_operativa',id=inc,solicitud_id=uid(inc+'solicitud'),huella_solicitud=label,jornada_id=j,asignacion_jornada_id=ass,usuario_id=uid('usuario-'+conductor),ocurrida_en=(base+timedelta(minutes=15)).isoformat(),registrada_en=(base+timedelta(minutes=40)).isoformat(),descripcion=label+' acceso bloqueado por obstaculo simulado',evidencia_declarada=label+' sin fotografia',lugar_descripcion=label+' punto de referencia ficticio')
        ins('inspeccion',id=insp,solicitud_id=uid(insp+'solicitud'),huella_solicitud=label,jornada_id=j,inspector_usuario_id=uid('usuario-a3'),realizada_en=(base+timedelta(minutes=45)).isoformat(),registrada_en=(base+timedelta(minutes=46)).isoformat(),lugar_descripcion=label+' sector ficticio',geometria=f'@ST_SetSRID(ST_MakePoint({-63.165+offset},-17.5125),4326)',observaciones=label+' observacion de campo simulada; sin determinacion de cumplimiento')
        ins('accion_correctiva',id=accion,solicitud_id=uid(accion+'solicitud'),huella_solicitud=label,jornada_id=j,usuario_id=uid('usuario-a3'),incidencia_id=inc,descripcion=label+' solicitar revision del acceso; sin obligacion contractual',creada_en=(base+timedelta(minutes=50)).isoformat(),antecedentes='@\'{}\'::jsonb')
        if k=='finalizada':
            ins('respuesta_correctiva',id=uid(accion+'respuesta'),accion_id=accion,usuario_id=uid('usuario-'+supervisor),comunicada_en=(base+timedelta(minutes=55)).isoformat(),registrada_en=(base+timedelta(minutes=56)).isoformat(),descripcion=label+' respuesta simulada; no verificacion municipal',evidencia_declarada=label,solicitud_id=uid(accion+'respuesta-solicitud'),huella_solicitud=label,concesion_periodo_id=uid(supervisor+'-CORRECTIVA_RESPONDER'))
        ins('reclamo_institucional',id=rec,solicitud_id=uid(rec+'solicitud'),huella_solicitud=label,canal_declarado=label+' recepcion institucional simulada',recibido_en=(base+timedelta(minutes=20)).isoformat(),descripcion=label+' reporte textual ficticio de residuos visibles',lugar_descripcion=label+' ubicacion ficticia',referencias_origen=label+' NO ciudadano real',jornada_id=j,usuario_id=uid('usuario-a3'),registrado_en=(base+timedelta(minutes=25)).isoformat())
        ins('revision_reclamo',id=uid(rec+'revision'),solicitud_id=uid(rec+'revision-solicitud'),huella_solicitud=label,reclamo_id=rec,usuario_id=uid('usuario-a3'),observaciones=label+' antecedente consultado; sin valoracion oficial',registrada_en=(base+timedelta(minutes=48)).isoformat())
sql+=['COMMIT;']
(qa/'seed.sql').write_text('\n'.join(sql),encoding='utf-8')
ids={s:uid(s) for s in ['empresa-a','empresa-b','periodo-a','periodo-b']+[f'jornada-{b}-{k}' for b in ['a','b'] for k in ['historica','finalizada','en-curso','sin-gps','planificada','antecedente','sucesora']]}
(qa/'fixtures.json').write_text(json.dumps(ids,indent=2))
(qa/'manifest-fixtures.json').write_text(json.dumps(manifest,indent=2))
(qa/'ACCESOS_QA_LOCAL.md').write_text('# SYNTHETIC QA DATA — SOLO LOCAL (no versionar)\n\nWeb: http://127.0.0.1:'+str(inst['qaWeb'])+'/acceso\nBackend: http://127.0.0.1:'+str(inst['qaApi'])+'/api/technical/health\nPostGIS: 127.0.0.1:'+str(inst['puertoBd'])+' / gamw_qa_local\n\nClave EXACTA para todas las cuentas (generada localmente): `'+c['qaClave']+'`.\n\n'+ '\n'.join('- `qa_'+a+'`: '+{'a1':'administracion municipal sintetica','a2':'autoridad: consulta municipal','a3':'inspector municipal','a4':'supervisor empresa A, periodo A','a5':'conductor empresa A; movil','a4b':'supervisor empresa B; aislamiento','a5b':'conductor empresa B; aislamiento'}[a] for a in actors)+'\n\nNo son roles institucionales aprobados. A1 tiene concesiones tecnicas sinteticas solo en esta BD. A4 incluye_historico=true solo dentro de su periodo actual; sin acceso al periodo 2025. A5 sin dashboard web.\n\nIDs estables:\n```json\n'+json.dumps(ids,indent=2)+'\n```\n',encoding='utf-8')
print('Preparacion local creada; secretos omitidos. '+str(len(sql))+' sentencias/control de seed.')
