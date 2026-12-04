-- CR-JOR-01: jornada colectiva = planificación coordinada de varios servicios individuales (filas existentes de «jornada»).
-- Aditiva: no altera ni reinterpreta registros previos. Las jornadas históricas quedan con jornada_colectiva_id NULL
-- («servicio individual heredado»): no se infiere pertenencia por compartir fecha, empresa o ruta.
CREATE TABLE jornada_colectiva (
    id uuid CONSTRAINT jornada_colectiva_pk PRIMARY KEY,
    codigo text NOT NULL CONSTRAINT jornada_colectiva_codigo_unico UNIQUE,
    nombre text NOT NULL,
    fecha_operativa date NOT NULL,
    inicio_general timestamptz NOT NULL,
    fin_general timestamptz NOT NULL,
    observaciones text,
    creado_por uuid CONSTRAINT jornada_colectiva_creador_fk REFERENCES usuario(id),
    creado_en timestamptz NOT NULL,
    CONSTRAINT jornada_colectiva_codigo_valido CHECK (length(btrim(codigo)) BETWEEN 1 AND 64),
    CONSTRAINT jornada_colectiva_nombre_valido CHECK (length(btrim(nombre)) BETWEEN 1 AND 200),
    CONSTRAINT jornada_colectiva_horario_valido CHECK (fin_general > inicio_general)
);
CREATE INDEX jornada_colectiva_fecha_idx ON jornada_colectiva(fecha_operativa);

ALTER TABLE jornada ADD COLUMN jornada_colectiva_id uuid CONSTRAINT jornada_colectiva_fk REFERENCES jornada_colectiva(id);
CREATE INDEX jornada_colectiva_miembro_idx ON jornada(jornada_colectiva_id) WHERE jornada_colectiva_id IS NOT NULL;

-- Una reprogramación conserva la pertenencia de su antecedente (municipal o empresarial), sin copiar recursos ni evidencia.
CREATE FUNCTION jornada_hereda_colectiva() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.jornada_antecedente_id IS NOT NULL AND NEW.jornada_colectiva_id IS NULL THEN
        SELECT j.jornada_colectiva_id INTO NEW.jornada_colectiva_id FROM jornada j WHERE j.id = NEW.jornada_antecedente_id;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER jornada_hereda_colectiva_trg BEFORE INSERT ON jornada FOR EACH ROW EXECUTE FUNCTION jornada_hereda_colectiva();

-- La pertenencia se fija al crear el servicio dentro de la jornada colectiva; no se reasigna después.
CREATE FUNCTION jornada_colectiva_inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.jornada_colectiva_id IS NOT NULL AND NEW.jornada_colectiva_id IS DISTINCT FROM OLD.jornada_colectiva_id THEN
        RAISE EXCEPTION 'La pertenencia a una jornada colectiva es histórica y no se modifica.';
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER jornada_colectiva_inmutable_trg BEFORE UPDATE OF jornada_colectiva_id ON jornada FOR EACH ROW EXECUTE FUNCTION jornada_colectiva_inmutable();
