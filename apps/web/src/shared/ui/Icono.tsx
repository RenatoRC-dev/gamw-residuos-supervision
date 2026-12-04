import {
  House, Users, Building2, Route, MapPin, Map, Radio, CalendarDays, Radar,
  Waypoints, SearchCheck, ClipboardCheck, TriangleAlert, Truck, Reply, MessageSquare,
  History, ChartNoAxesColumn, BookOpen, LockKeyhole, Menu, X, ChevronsLeft,
  ChevronsRight, ChevronDown, ArrowLeft, ArrowRight, LogOut, User, Eye, EyeOff,
  ShieldCheck, Info, CircleCheck, CircleX, Server, UserPlus, Link2, KeyRound, IdCard,
  Plus, Layers, Crosshair, RefreshCw, Search,
} from 'lucide-react';

// Lucide empaquetado localmente. Iconos decorativos; el control conserva su nombre accesible.
const iconos = {
  inicio: House, usuarios: Users, edificio: Building2, ruta: Route, referencia: MapPin,
  mapa: Map, senal: Radio, calendario: CalendarDays, monitoreo: Radar, trayectoria: Waypoints,
  revision: SearchCheck, fiscalizacion: ClipboardCheck, alerta: TriangleAlert, camion: Truck,
  respuesta: Reply, reclamos: MessageSquare, historial: History, reportes: ChartNoAxesColumn,
  bitacora: BookOpen, candado: LockKeyhole, menu: Menu, cerrar: X, contraer: ChevronsLeft,
  expandir: ChevronsRight, abajo: ChevronDown, izquierda: ArrowLeft, derecha: ArrowRight,
  salir: LogOut, usuario: User, ojo: Eye, ojoCerrado: EyeOff, escudo: ShieldCheck,
  info: Info, correcto: CircleCheck, error: CircleX, servidor: Server,
  agregarPersona: UserPlus, vincular: Link2, llave: KeyRound, ficha: IdCard,
  agregar: Plus, capas: Layers, encuadrar: Crosshair, actualizar: RefreshCw, buscar: Search,
};
export type NombreIcono = keyof typeof iconos;
export function Icono({ nombre, tamano = 20, className }: { nombre: NombreIcono; tamano?: number; className?: string }) {
  const Figura = iconos[nombre];
  return <Figura className={className ? `icono ${className}` : 'icono'} size={tamano} strokeWidth={1.75} aria-hidden="true" focusable="false" />;
}
