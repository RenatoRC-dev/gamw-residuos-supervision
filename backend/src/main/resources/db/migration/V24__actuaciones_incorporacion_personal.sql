-- UX-02.5 / CU-07: evidencia de altas e incorporaciones municipales; no concede permisos.
CREATE TABLE actuacion_incorporacion_personal (
 solicitud_id uuid PRIMARY KEY,
 actor_usuario_id uuid NOT NULL REFERENCES usuario(id),
 empresa_operadora_id uuid NOT NULL REFERENCES empresa_operadora(id),
 persona_natural_id uuid NOT NULL REFERENCES persona_natural(id),
 vinculo_persona_empresa_id uuid REFERENCES vinculo_persona_empresa(id),
 periodo_referencia_id uuid REFERENCES periodo_servicio(id),
 operacion text NOT NULL CHECK (operacion IN ('ALTA_IDENTIDAD','INCORPORAR')),
 huella text NOT NULL,
 motivo text NOT NULL CHECK (length(btrim(motivo)) BETWEEN 1 AND 4000),
 registrada_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX actuacion_incorporacion_persona_idx ON actuacion_incorporacion_personal(persona_natural_id,registrada_en);
CREATE FUNCTION preservar_actuacion_incorporacion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Las actuaciones de incorporación son inmutables'; END $$;
CREATE TRIGGER actuacion_incorporacion_inmutable BEFORE UPDATE OR DELETE ON actuacion_incorporacion_personal
 FOR EACH ROW EXECUTE FUNCTION preservar_actuacion_incorporacion();
