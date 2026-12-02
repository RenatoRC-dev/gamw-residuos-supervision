-- UX-02.3: cambio de producto autorizado por PO, exclusivamente QA. Sin plantillas ni grants precargados.
CREATE TABLE rol_qa (
 id uuid PRIMARY KEY, nombre text NOT NULL CHECK(btrim(nombre)<>'' AND length(nombre)<=120),
 alcance text NOT NULL CHECK(alcance IN ('MUNICIPAL','PERIODO','ASIGNACION')),
 protegido boolean NOT NULL DEFAULT false, version_actual integer NOT NULL CHECK(version_actual>0)
);
CREATE TABLE version_rol_qa (
 rol_id uuid NOT NULL REFERENCES rol_qa(id), numero integer NOT NULL CHECK(numero>0),
 nombre text NOT NULL, permisos text[] NOT NULL, actor_id uuid NOT NULL REFERENCES usuario(id),
 motivo text NOT NULL CHECK(btrim(motivo)<>''), registrada_en timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(rol_id,numero)
);
ALTER TABLE rol_qa ADD CONSTRAINT rol_qa_version_fk FOREIGN KEY(id,version_actual)
 REFERENCES version_rol_qa(rol_id,numero) DEFERRABLE INITIALLY DEFERRED;
CREATE TABLE asignacion_rol_qa (
 id uuid PRIMARY KEY, usuario_id uuid NOT NULL REFERENCES usuario(id), rol_id uuid NOT NULL REFERENCES rol_qa(id),
 periodo_id uuid REFERENCES periodo_servicio(id), incluye_historico boolean NOT NULL DEFAULT false,
 otorgado_en timestamptz NOT NULL DEFAULT clock_timestamp(), actor_id uuid NOT NULL REFERENCES usuario(id),
 motivo text NOT NULL CHECK(btrim(motivo)<>''), revocado_en timestamptz,
 CHECK(periodo_id IS NOT NULL OR NOT incluye_historico), CHECK(revocado_en IS NULL OR revocado_en>=otorgado_en)
);
CREATE UNIQUE INDEX asignacion_rol_qa_activa ON asignacion_rol_qa(usuario_id,rol_id,coalesce(periodo_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE revocado_en IS NULL;
CREATE TABLE exclusion_permiso_qa (
 id uuid PRIMARY KEY, usuario_id uuid NOT NULL REFERENCES usuario(id), permiso text NOT NULL,
 periodo_id uuid REFERENCES periodo_servicio(id), actor_id uuid NOT NULL REFERENCES usuario(id),
 motivo text NOT NULL CHECK(btrim(motivo)<>''), otorgado_en timestamptz NOT NULL DEFAULT clock_timestamp(), revocado_en timestamptz,
 CHECK(revocado_en IS NULL OR revocado_en>=otorgado_en)
);
CREATE UNIQUE INDEX exclusion_permiso_qa_activa ON exclusion_permiso_qa(usuario_id,permiso,coalesce(periodo_id,'00000000-0000-0000-0000-000000000000'::uuid)) WHERE revocado_en IS NULL;
-- Soportes reales para conservar las FK existentes de actuaciones empresariales. Nunca se convierten en grants explícitos.
CREATE TABLE soporte_rol_qa (
 concesion_id uuid PRIMARY KEY, por_periodo boolean NOT NULL,
 municipal_id uuid REFERENCES concesion_permiso(id), periodo_id uuid REFERENCES concesion_periodo_operador(id),
 CHECK((NOT por_periodo AND municipal_id=concesion_id AND municipal_id IS NOT NULL AND periodo_id IS NULL)
 OR (por_periodo AND periodo_id=concesion_id AND periodo_id IS NOT NULL AND municipal_id IS NULL))
);
CREATE TABLE revision_acceso_qa (usuario_id uuid PRIMARY KEY REFERENCES usuario(id), revision bigint NOT NULL DEFAULT 0);
CREATE TABLE operacion_rbac_qa (
 solicitud_id uuid PRIMARY KEY, actor_id uuid NOT NULL REFERENCES usuario(id), huella text NOT NULL,
 tipo text NOT NULL, motivo text NOT NULL CHECK(btrim(motivo)<>''), detalle jsonb NOT NULL,
 respuesta jsonb NOT NULL, registrada_en timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TRIGGER version_rol_qa_inmutable BEFORE UPDATE OR DELETE ON version_rol_qa FOR EACH ROW EXECUTE FUNCTION proteger_antecedente_fiscal();
CREATE TRIGGER soporte_rol_qa_inmutable BEFORE UPDATE OR DELETE ON soporte_rol_qa FOR EACH ROW EXECUTE FUNCTION proteger_antecedente_fiscal();
CREATE TRIGGER operacion_rbac_qa_inmutable BEFORE UPDATE OR DELETE ON operacion_rbac_qa FOR EACH ROW EXECUTE FUNCTION proteger_antecedente_fiscal();
CREATE FUNCTION proteger_retiro_rbac_qa() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
 IF TG_OP='DELETE' OR OLD.revocado_en IS NOT NULL OR NEW.revocado_en IS NULL
 OR (to_jsonb(NEW)-'revocado_en') IS DISTINCT FROM (to_jsonb(OLD)-'revocado_en') THEN
 RAISE EXCEPTION 'Solo se permite el primer retiro; se conserva la historia QA' USING ERRCODE='23514'; END IF; RETURN NEW; END $$;
CREATE TRIGGER asignacion_rol_qa_historia BEFORE UPDATE OR DELETE ON asignacion_rol_qa FOR EACH ROW EXECUTE FUNCTION proteger_retiro_rbac_qa();
CREATE TRIGGER exclusion_permiso_qa_historia BEFORE UPDATE OR DELETE ON exclusion_permiso_qa FOR EACH ROW EXECUTE FUNCTION proteger_retiro_rbac_qa();
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['rol_qa','version_rol_qa','asignacion_rol_qa','exclusion_permiso_qa','soporte_rol_qa','revision_acceso_qa','operacion_rbac_qa'] LOOP
 EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON %I FOR EACH STATEMENT EXECUTE FUNCTION proteger_vaciado_evidencia()',t||'_sin_vaciado',t);
 END LOOP; END $$;
CREATE FUNCTION rbac_qa_activo() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT coalesce(current_setting('gamw.rbac_qa',true),'off')='on' AND current_database() IN ('gamw_qa_local','gamw_v8_clean')
$$;
CREATE VIEW base_rol_permiso_qa AS
 SELECT a.id AS asignacion_id,a.usuario_id,a.rol_id,a.periodo_id,a.incluye_historico,a.otorgado_en,p.permiso
 FROM asignacion_rol_qa a JOIN rol_qa r ON r.id=a.rol_id
 JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual CROSS JOIN LATERAL unnest(v.permisos) p(permiso)
 WHERE a.revocado_en IS NULL;
CREATE FUNCTION concesion_efectiva_qa(cid uuid,uid uuid,p text,periodo uuid) RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT CASE WHEN NOT rbac_qa_activo() THEN NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=cid)
 ELSE NOT EXISTS(SELECT 1 FROM exclusion_permiso_qa e WHERE e.usuario_id=uid AND e.permiso=p AND e.periodo_id IS NOT DISTINCT FROM periodo AND e.revocado_en IS NULL)
 AND (NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=cid) OR EXISTS(
 SELECT 1 FROM base_rol_permiso_qa b WHERE b.usuario_id=uid AND b.permiso=p AND b.periodo_id IS NOT DISTINCT FROM periodo)) END
$$;
CREATE VIEW concesion_municipal_efectiva AS SELECT c.* FROM concesion_permiso c
 WHERE concesion_efectiva_qa(c.id,c.usuario_id,c.permiso,NULL);
CREATE VIEW concesion_periodo_efectiva AS SELECT c.id,c.usuario_id,c.periodo_servicio_id,c.permiso,
 (c.incluye_historico AND NOT EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=c.id)) OR (rbac_qa_activo() AND EXISTS(
 SELECT 1 FROM base_rol_permiso_qa b WHERE b.usuario_id=c.usuario_id AND b.periodo_id=c.periodo_servicio_id AND b.permiso=c.permiso AND b.incluye_historico)) AS incluye_historico,
 CASE WHEN rbac_qa_activo() AND EXISTS(SELECT 1 FROM soporte_rol_qa s WHERE s.concesion_id=c.id)
 THEN greatest(c.otorgado_en,(SELECT min(b.otorgado_en) FROM base_rol_permiso_qa b WHERE b.usuario_id=c.usuario_id AND b.periodo_id=c.periodo_servicio_id AND b.permiso=c.permiso))
 ELSE c.otorgado_en END AS otorgado_en,c.operador_local,c.motivo,c.revocado_en,c.revocado_por_local,c.motivo_revocacion
 FROM concesion_periodo_operador c WHERE concesion_efectiva_qa(c.id,c.usuario_id,c.permiso,c.periodo_servicio_id);
