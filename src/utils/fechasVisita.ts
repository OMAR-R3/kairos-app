const formatoMexico = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Mexico_City",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function fechaMexico(instante = new Date()): string {
  const partes = formatoMexico.formatToParts(instante);
  const valor = (tipo: string) => partes.find(({ type }) => type === tipo)?.value;
  return `${valor("year")}-${valor("month")}-${valor("day")}`;
}

// UTC se usa para aritmética del calendario civil, sin convertir a la zona del dispositivo.
export function fechaCivil(fecha: string): Date {
  return new Date(`${fecha}T00:00:00Z`);
}

export function claveFecha(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

export function sumarDias(fecha: string, dias: number): string {
  const civil = fechaCivil(fecha);
  civil.setUTCDate(civil.getUTCDate() + dias);
  return claveFecha(civil);
}

export function esFechaCivil(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const civil = fechaCivil(fecha);
  return Number.isFinite(civil.getTime()) && claveFecha(civil) === fecha;
}

export function esFinDeSemana(fecha: string): boolean {
  const dia = fechaCivil(fecha).getUTCDay();
  return dia === 0 || dia === 6;
}
