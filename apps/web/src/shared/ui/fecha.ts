// Presentación de instantes en la zona horaria de negocio de GAMW.
const formatoBolivia = new Intl.DateTimeFormat('es-BO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/La_Paz' });
export function fechaHoraBolivia(instante: string) { return formatoBolivia.format(new Date(instante)); }
