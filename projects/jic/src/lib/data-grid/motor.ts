import { cumple, leerCampo } from '../datos/consulta';
import { Columna, formatear, textoDe, valorDe, valorDeOrden } from './columna';
import { Total } from './opciones';

/* eslint-disable @typescript-eslint/no-explicit-any -- las filas de la grilla no tienen tipo. */

/**
 * Lo que la grilla hace con los datos, sin Angular: filtrar, buscar, ordenar, agrupar, aplanar y totalizar. Así se prueba solo y la
 * exportación usa exactamente lo mismo que se ve.
 */

export interface Grupo {
  nivel: number;
  /** Camino único: los valores de los grupos de arriba y el suyo. */
  clave: string;
  columna: Columna;
  valor: any;
  texto: string;
  filas: any[];
  hijos: Grupo[];
}

export type Renglon = { tipo: 'dato'; dato: any; clave: any; indice: number } | { tipo: 'grupo'; grupo: Grupo; expandido: boolean };

export type TextoLookup = (c: Columna, v: any) => string | undefined;

const sinAcentos = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();

export interface Criterios {
  filtro?: unknown;
  busqueda?: string;
  /** Por columna (clave), los textos elegidos en su filtro de encabezado. */
  filtrosDeEncabezado?: ReadonlyMap<string, ReadonlySet<string>>;
}

export function filtrar(datos: readonly any[], columnas: readonly Columna[], c: Criterios, lookup?: TextoLookup): any[] {
  const busqueda = sinAcentos(c.busqueda?.trim() ?? '');
  const buscables = columnas.filter((col) => col.visible && col.allowSearch && !col.type);
  const encabezados = [...(c.filtrosDeEncabezado ?? new Map())].filter(([, s]) => s.size);
  return datos.filter((fila) => {
    if (c.filtro && !cumple(fila, c.filtro)) return false;
    for (const [clave, elegidos] of encabezados) {
      const col = columnas.find((x) => x.clave === clave);
      if (col && !elegidos.has(textoDe(col, fila, lookup))) return false;
    }
    return !busqueda || buscables.some((col) => sinAcentos(textoDe(col, fila, lookup)).includes(busqueda));
  });
}

/** Columnas de agrupado (por groupIndex) y de orden (por sortIndex, luego por posición). */
export function columnasDeGrupo(columnas: readonly Columna[]): Columna[] {
  return columnas.filter((c) => c.groupIndex != null && c.groupIndex >= 0).sort((a, b) => a.groupIndex! - b.groupIndex!);
}

export function columnasDeOrden(columnas: readonly Columna[]): Columna[] {
  return columnas
    .filter((c) => c.sortOrder && (c.groupIndex == null || c.groupIndex < 0))
    .sort((a, b) => (a.sortIndex ?? Infinity) - (b.sortIndex ?? Infinity) || a.indice - b.indice);
}

const intl = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

export function comparar(a: any, b: any): number {
  if (a == null || a === '') return b == null || b === '' ? 0 : -1;
  if (b == null || b === '') return 1;
  if (a instanceof Date) a = a.getTime();
  if (b instanceof Date) b = b.getTime();
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b);
  return intl.compare(String(a), String(b));
}

export function ordenar(datos: readonly any[], columnas: readonly Columna[]): any[] {
  const criterios = [
    ...columnasDeGrupo(columnas).map((c) => ({ c, signo: c.sortOrder === 'desc' ? -1 : 1 })),
    ...columnasDeOrden(columnas).map((c) => ({ c, signo: c.sortOrder === 'desc' ? -1 : 1 })),
  ];
  if (!criterios.length) return [...datos];
  // Se calcula una vez la llave de cada fila: calculateCellValue puede ser caro.
  const llaves = new Map(datos.map((d) => [d, criterios.map(({ c }) => valorDeOrden(c, d))]));
  return [...datos].sort((x, y) => {
    const a = llaves.get(x)!;
    const b = llaves.get(y)!;
    for (let i = 0; i < criterios.length; i++) {
      const r = comparar(a[i], b[i]) * criterios[i].signo;
      if (r) return r;
    }
    return 0;
  });
}

/** Arma el árbol de grupos sobre filas ya ordenadas. */
export function agrupar(datos: readonly any[], columnas: readonly Columna[], lookup?: TextoLookup): Grupo[] {
  const niveles = columnasDeGrupo(columnas);
  const armar = (filas: readonly any[], nivel: number, prefijo: string): Grupo[] => {
    const col = niveles[nivel];
    if (!col) return [];
    const grupos: Grupo[] = [];
    let actual: Grupo | null = null;
    for (const fila of filas) {
      const texto = textoDe(col, fila, lookup);
      if (!actual || actual.texto !== texto) {
        actual = { nivel, clave: `${prefijo}\u0001${texto}`, columna: col, valor: valorDe(col, fila), texto, filas: [], hijos: [] };
        grupos.push(actual);
      }
      actual.filas.push(fila);
    }
    for (const g of grupos) g.hijos = armar(g.filas, nivel + 1, g.clave);
    return grupos;
  };
  return armar(datos, 0, '');
}

/** La lista que se pinta: grupos y filas de datos, respetando lo plegado. */
export function aplanar(
  datos: readonly any[],
  grupos: readonly Grupo[],
  plegado: (g: Grupo) => boolean,
  claveDe: (dato: any) => any,
): Renglon[] {
  const salida: Renglon[] = [];
  let indice = 0;
  const indices = new Map(datos.map((d, i) => [d, i]));
  if (!grupos.length) return datos.map((dato) => ({ tipo: 'dato', dato, clave: claveDe(dato), indice: indice++ }));
  const recorrer = (gs: readonly Grupo[]) => {
    for (const g of gs) {
      const expandido = !plegado(g);
      salida.push({ tipo: 'grupo', grupo: g, expandido });
      if (!expandido) continue;
      if (g.hijos.length) recorrer(g.hijos);
      else for (const dato of g.filas) salida.push({ tipo: 'dato', dato, clave: claveDe(dato), indice: indices.get(dato) ?? indice++ });
    }
  };
  recorrer(grupos);
  return salida;
}

/** El valor de un total sobre unas filas. `custom` sigue el protocolo de calculateCustomSummary de DevExtreme. */
export function calcularTotal(t: Total, filas: readonly any[], columnas: readonly Columna[], custom?: (o: any) => void): any {
  const col = columnas.find((c) => c.clave === t.column || c.dataField === t.column || c.name === t.column);
  const valores = filas.map((f) => (col ? valorDe(col, f) : leerCampo(f, t.column)));
  const numeros = valores.filter((v) => v != null && v !== '' && !Number.isNaN(Number(v))).map(Number);
  switch (t.summaryType) {
    case 'count':
      return filas.length;
    case 'sum':
      return numeros.reduce((a, b) => a + b, 0);
    case 'avg':
      return numeros.length ? numeros.reduce((a, b) => a + b, 0) / numeros.length : null;
    case 'min':
      return valores.reduce((m, v) => (v == null || (m != null && comparar(v, m) >= 0) ? m : v), null);
    case 'max':
      return valores.reduce((m, v) => (v == null || (m != null && comparar(v, m) <= 0) ? m : v), null);
    case 'custom': {
      if (!custom) return null;
      const o: any = { name: t.name, summaryProcess: 'start', totalValue: 0, component: null };
      custom(o);
      o.summaryProcess = 'calculate';
      filas.forEach((f, i) => {
        o.value = valores[i];
        o.data = f;
        custom(o);
      });
      o.summaryProcess = 'finalize';
      custom(o);
      return o.totalValue;
    }
    default:
      return null;
  }
}

/** El texto de un total: valueFormat (o el formato de su columna), displayFormat con {0} y customizeText. */
export function textoDeTotal(t: Total, valor: any, columnas: readonly Columna[]): string {
  const col = columnas.find((c) => c.clave === t.column || c.dataField === t.column || c.name === t.column);
  const formato = t.valueFormat ?? (t.summaryType === 'count' ? undefined : col?.format);
  const base = { format: formato, dataType: t.summaryType === 'count' ? 'number' : col?.dataType, trueText: 'Sí', falseText: 'No' };
  const valueText = formatear(base, valor);
  const texto = (t.displayFormat ?? '{0}').replace('{0}', valueText).replace('{1}', col?.caption ?? '');
  return t.customizeText ? t.customizeText({ value: valor, valueText: texto }) : texto;
}
