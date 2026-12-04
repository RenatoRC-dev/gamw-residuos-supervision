"""Extensión idempotente de fixtures existentes. Nunca reescribe contraseñas, grants ni evidencia."""
from pathlib import Path
import uuid,re,json,sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'comun'))
from entorno import RAIZ as root, QA as qa  # noqa: E402
def uid(s):return str(uuid.uuid5(uuid.NAMESPACE_URL,'gamw-synthetic-qa-v1/'+s))
def q(s):return "'"+str(s).replace("'","''")+"'"
municipal=list(dict.fromkeys(re.findall(r"'([A-Z_]+)'",(root/'backend/src/main/resources/db/migration/V19__remediacion_autorizacion_operativa.sql').read_text().split('ALTER TABLE concesion_periodo_operador')[0])))
lecturas=[p for p in municipal if (p.endswith('_CONSULTAR') or p.startswith('GPS_')) and p!='USUARIOS_CONSULTAR']
operador=['PLANIFICACION_CONSULTAR','JORNADA_PROGRAMAR','JORNADA_ASIGNAR','JORNADA_REPROGRAMAR','CORRECTIVA_CONSULTAR','CORRECTIVA_RESPONDER']
templates={
'a1':('A1 · Administrador municipal · QA','MUNICIPAL',[p for p in municipal if p.startswith(('USUARIOS_','EMPRESAS_','PERIODOS_','PERSONAS_','VEHICULOS_','RUTAS_','REFERENCIA_ESPACIAL_','JORNADAS_')) or p=='PERMISOS_ADMINISTRAR']),
'a2':('A2 · Autoridad municipal · QA','MUNICIPAL',lecturas),
'a3':('A3 · Inspector municipal · QA','MUNICIPAL',list(dict.fromkeys(lecturas+['INSPECCION_REGISTRAR','FISCALIZACION_EMITIR','CORRECTIVA_SOLICITAR','CORRECTIVA_VERIFICAR','RECLAMO_REGISTRAR','RECLAMO_REVISAR','PUNTO_CRITICO_REGISTRAR','REFERENCIA_ESPACIAL_GESTIONAR']))),
'a4':('A4 · Supervisor de empresa · QA','PERIODO',operador),
'a5':('A5 · Conductor · QA','ASIGNACION',[])}
sql=["\\set ON_ERROR_STOP on","BEGIN;","SET LOCAL gamw.rbac_qa='on';","DO $$ BEGIN IF current_database()<>'gamw_qa_local' THEN RAISE EXCEPTION 'Solo QA aislado'; END IF; END $$;","SELECT pg_advisory_xact_lock(220023,1);"]
actor=uid('usuario-a1');label='SYNTHETIC QA DATA · UX-02.3 · no política institucional'
for t,(nombre,alcance,ps) in templates.items():
 r=uid('rol-qa-'+t)
 sql += [f"INSERT INTO rol_qa VALUES ({q(r)},{q(nombre)},{q(alcance)},{str(t=='a1').lower()},1) ON CONFLICT DO NOTHING;",
 f"INSERT INTO version_rol_qa(rol_id,numero,nombre,permisos,actor_id,motivo) VALUES ({q(r)},1,{q(nombre)},ARRAY[{','.join(map(q,ps))}]::text[],{q(actor)},{q(label)}) ON CONFLICT DO NOTHING;"]
for cuenta,t,b in [('a1','a1',None),('a2','a2',None),('a3','a3',None),('a4','a4','a'),('a5','a5','a'),('a4b','a4','b'),('a5b','a5','b')]:
 sql += [f"INSERT INTO asignacion_rol_qa(id,usuario_id,rol_id,periodo_id,incluye_historico,actor_id,motivo) VALUES ({q(uid('asignacion-rol-qa-'+cuenta))},{q(uid('usuario-'+cuenta))},{q(uid('rol-qa-'+t))},{q(uid('periodo-'+b)) if b else 'NULL'},{str(t=='a4').lower()},{q(actor)},{q(label)}) ON CONFLICT DO NOTHING;"]
for b in ['a','b']:
 for p in operador:
  sql += [f"INSERT INTO facultad_delegacion(id,administrador_id,permiso,periodo_servicio_id,permite_historico,motivo,operador_local) VALUES ({q(uid('facultad-rbac-'+b+'-'+p))},{q(actor)},{q(p)},{q(uid('periodo-'+b))},true,{q(label)},{q(label)}) ON CONFLICT DO NOTHING;"]
# Las plantillas iniciales son subconjuntos de los grants originales; no se duplican ni convierten.
sql+=['COMMIT;']
(qa/'seed-rbac.sql').write_text('\n'.join(sql)+'\n',encoding='utf-8')
(qa/'roles-rbac.json').write_text(json.dumps({t:{'id':uid('rol-qa-'+t),'nombre':n,'alcance':a,'permisos':ps} for t,(n,a,ps) in templates.items()},ensure_ascii=False,indent=2),encoding='utf-8')
access=qa/'ACCESOS_QA_LOCAL.md';s=access.read_text(encoding='utf-8').split('\n## UX-02.3')[0]
access.write_text(s+'\n## UX-02.3 — roles QA explícitos\n\n'+ '\n'.join(f'- {t}: `{uid("rol-qa-"+t)}` · {n} · {len(ps)} permisos base.' for t,(n,a,ps) in templates.items())+'\n\nAsignaciones: qa_a1→A1, qa_a2→A2, qa_a3→A3, qa_a4→A4/período A, qa_a4b→A4/período B, qa_a5→A5/período A, qa_a5b→A5/período B. A5 no agrega permisos técnicos ni dashboard web. Se preservan los grants anteriores como adicionales.\n',encoding='utf-8')
