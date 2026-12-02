-- UX-02.3: un permiso retirado y reintroducido inicia otro intervalo; los permisos sin cambio conservan su inicio.
-- No altera concesiones, asignaciones ni versiones anteriores. V22 permanece intacta.
CREATE OR REPLACE VIEW base_rol_permiso_qa AS
 SELECT a.id AS asignacion_id,a.usuario_id,a.rol_id,a.periodo_id,a.incluye_historico,
 greatest(a.otorgado_en,(
   SELECT min(vigente.registrada_en) FROM version_rol_qa vigente
   WHERE vigente.rol_id=r.id AND vigente.numero<=r.version_actual AND p.permiso=ANY(vigente.permisos)
    AND vigente.numero>coalesce((
      SELECT max(anterior.numero) FROM version_rol_qa anterior
      WHERE anterior.rol_id=r.id AND anterior.numero<r.version_actual AND NOT(p.permiso=ANY(anterior.permisos))
    ),0)
 )) AS otorgado_en,p.permiso
 FROM asignacion_rol_qa a JOIN rol_qa r ON r.id=a.rol_id
 JOIN version_rol_qa v ON v.rol_id=r.id AND v.numero=r.version_actual
 CROSS JOIN LATERAL unnest(v.permisos) p(permiso)
 WHERE a.revocado_en IS NULL;
