-- Paridad funcional QA/DEMO: el RBAC configurable (UX-02.3+) también rige en la BD DEMO local aislada.
-- Aditiva: solo amplía la lista de bases aisladas reconocidas; sigue exigiendo la bandera de sesión gamw.rbac_qa='on'
-- (perfil qa-rbac-local + loopback, ActivacionRbacQa). Producción no cumple ninguna de esas condiciones.
CREATE OR REPLACE FUNCTION rbac_qa_activo() RETURNS boolean LANGUAGE sql STABLE AS $$
 SELECT coalesce(current_setting('gamw.rbac_qa',true),'off')='on' AND current_database() IN ('gamw_qa_local','gamw_v8_clean','gamw_demo_local')
$$;
