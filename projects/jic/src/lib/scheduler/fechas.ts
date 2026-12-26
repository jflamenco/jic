/** Fechas del planificador: rangos de cada vista, navegación y el reparto en columnas de las citas que se cruzan. */

export type TipoDeVista = 'day' | 'week' | 'workWeek' | 'month' | 'agenda';

const DIA = 86_400_000;

export function inicioDelDia(f: Date): Date {
  return new Date(f.getFullYear(), f.getMonth(), f.getDate());
}

export function sumarDias(f: Date, n: number): Date {
  return new Date(f.getFullYear(), f.getMonth(), f.getDate() + n, f.getHours(), f.getMinutes(), f.getSeconds(), f.getMilliseconds());
}

export function mismoDia(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function inicioDeSemana(f: Date, primerDia: number): Date {
  const d = inicioDelDia(f);
  return sumarDias(d, -((d.getDay() - primerDia + 7) % 7));
}

/** Los días que pinta la vista: `[desde, hasta)`. El mes llena semanas completas, como DevExtreme. */
export function rangoDeVista(tipo: TipoDeVista, fecha: Date, primerDia: number, diasDeAgenda: number): { desde: Date; hasta: Date } {
  const d = inicioDelDia(fecha);
  switch (tipo) {
    case 'day':
      return { desde: d, hasta: sumarDias(d, 1) };
    case 'agenda':
      return { desde: d, hasta: sumarDias(d, diasDeAgenda) };
    case 'week':
      return { desde: inicioDeSemana(d, primerDia), hasta: sumarDias(inicioDeSemana(d, primerDia), 7) };
    case 'workWeek': {
      // De lunes a viernes de la semana de la fecha, empiece la semana el día que empiece.
      const lunes = inicioDeSemana(d, 1);
      return { desde: lunes, hasta: sumarDias(lunes, 5) };
    }
    case 'month': {
      const desde = inicioDeSemana(new Date(d.getFullYear(), d.getMonth(), 1), primerDia);
      const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      return { desde, hasta: sumarDias(inicioDeSemana(ultimo, primerDia), 7) };
    }
  }
}

/** La fecha de la vista anterior (`-1`) o la siguiente (`1`). */
export function navegar(tipo: TipoDeVista, fecha: Date, sentido: -1 | 1, diasDeAgenda: number): Date {
  if (tipo === 'month') return new Date(fecha.getFullYear(), fecha.getMonth() + sentido, 1);
  return sumarDias(fecha, sentido * (tipo === 'day' ? 1 : tipo === 'agenda' ? diasDeAgenda : 7));
}

export function diasEntre(desde: Date, hasta: Date): Date[] {
  const n = Math.round((inicioDelDia(hasta).getTime() - inicioDelDia(desde).getTime()) / DIA);
  return Array.from({ length: n }, (_, i) => sumarDias(desde, i));
}

/**
 * Reparte las citas de un día en columnas: las que se cruzan van lado a lado, cada grupo de cruces con su propio
 * número de columnas. Devuelve la columna de cada cita y cuántas hay en su grupo, en el orden de entrada.
 */
export function repartirEnColumnas(citas: readonly { inicio: number; fin: number }[]): { columna: number; columnas: number }[] {
  const orden = citas.map((c, i) => ({ ...c, i })).sort((a, b) => a.inicio - b.inicio || b.fin - a.fin);
  const salida: { columna: number; columnas: number }[] = new Array(citas.length);
  let grupo: number[] = [];
  let finDelGrupo = -Infinity;
  let finesDeColumna: number[] = [];
  const cerrar = () => grupo.forEach((i) => (salida[i].columnas = finesDeColumna.length));
  for (const c of orden) {
    if (c.inicio >= finDelGrupo) {
      cerrar();
      grupo = [];
      finesDeColumna = [];
    }
    let columna = finesDeColumna.findIndex((fin) => fin <= c.inicio);
    if (columna < 0) columna = finesDeColumna.push(0) - 1;
    finesDeColumna[columna] = c.fin;
    salida[c.i] = { columna, columnas: 0 };
    grupo.push(c.i);
    finDelGrupo = Math.max(finDelGrupo, c.fin);
  }
  cerrar();
  return salida;
}
