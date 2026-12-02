import { Icono } from '../../../../shared/ui/Icono';

/** Documento conceptual en la interfaz. Sin estado de selección, asignación ni llamadas API. */
export function ModeloRolesPropuesto() {
  return <details className="modelo-propuesto">
    <summary><Icono nombre="escudo" tamano={18} /><span>Modelo de roles propuesto</span><span className="chip chip-aviso">Pendiente de aprobación</span></summary>
    <div>
      <p>Propuesta no operativa · D1 / PENDING-12. Ninguna cuenta tiene un rol asignado por esta vista.</p>
      <dl className="modelo-capas">
        <div><dt>Permisos base por rol</dt><dd>Se definirían en un catálogo institucional aprobado. No existe una base de permisos por rol operativa.</dd></div>
        <div><dt>Concesiones adicionales</dt><dd>En el modelo propuesto serían autorizaciones individuales. Hoy solo existen concesiones técnicas explícitas, validadas por el servidor.</dd></div>
        <div><dt>Exclusiones por usuario</dt><dd>Propuesta pendiente, sin API ni efecto actual. Revocar una concesión no equivale a excluir un permiso heredado.</dd></div>
      </dl>
      <p className="texto-secundario">Perfiles propuestos: Administrador municipal, Autoridad municipal, Fiscalizador municipal, Supervisor de empresa y Conductor. Un actor operativo, una función laboral, una cuenta y un rol de sistema son conceptos separados.</p>
      <p className="nota">No se crean roles ni permisos automáticos. Consultar no autoriza a modificar.</p>
    </div>
  </details>;
}
