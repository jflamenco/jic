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

/** En una fila de dato del modo árbol: su nivel, si tiene hijos y si están a la vista. */
export interface Rama {
  nivel: number;
  hijos: boolean;
  abierta: boolean;
}
export type Renglon =
  { tipo: 'dato'; dato: any; clave: any; indice: number; rama?: Rama } | { tipo: 'grupo'; grupo: Grupo; expandido: boolean };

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
  /** Por columna (clave), lo escrito en la fila de filtro y su operación. */
  filtrosDeFila?: ReadonlyMap<string, FiltroDeFila>;
}

export type OperacionDeFiltro = 'contains' | 'notcontains' | 'startswith' | 'endswith' | '=' | '<>' | '<' | '>' | '<=' | '>=';
export interface FiltroDeFila {
  operacion: OperacionDeFiltro;
  valor: any;
}
export type TipoDeFiltro = 'texto' | 'numero' | 'fecha' | 'booleano' | 'lookup';

const OPERACIONES: Record<TipoDeFiltro, OperacionDeFiltro[]> = {
  texto: ['contains', 'notcontains', 'startswith', 'endswith', '=', '<>'],
  numero: ['=', '<>', '<', '>', '<=', '>='],
  fecha: ['=', '<>', '<', '>', '<=', '>='],
  booleano: ['='],
  lookup: ['='],
};

/** Las operaciones que ofrece la fila de filtro: las de `filterOperations` que apliquen al tipo, o todas las del tipo. */
export function operacionesDe(col: Columna, tipo: TipoDeFiltro): OperacionDeFiltro[] {
  const propias = col.filterOperations?.filter((o): o is OperacionDeFiltro => OPERACIONES[tipo].includes(o as OperacionDeFiltro));
  return propias?.length ? propias : OPERACIONES[tipo];
}

export function operacionPorDefecto(col: Columna, tipo: TipoDeFiltro): OperacionDeFiltro {
  const elegida = col.selectedFilterOperation as OperacionDeFiltro | undefined;
  return elegida && operacionesDe(col, tipo).includes(elegida) ? elegida : operacionesDe(col, tipo)[0];
}

/** El tipo de la columna para filtrar: el de `dataType`, o el del primer valor que traen los datos. */
export function tipoDeFiltro(col: Columna, muestra: any): TipoDeFiltro {
  if (col.lookup) return 'lookup';
  const t =
    col.dataType ??
    (typeof muestra === 'number' ? 'number' : typeof muestra === 'boolean' ? 'boolean' : muestra instanceof Date ? 'date' : 'string');
  return t === 'number' ? 'numero' : t === 'boolean' ? 'booleano' : t === 'date' || t === 'datetime' ? 'fecha' : 'texto';
}

const dia = (v: any): number | null => {
  const f =
    v instanceof Date
      ? v
      : v == null || v === ''
        ? null
        : new Date(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T00:00` : v);
  return f && !isNaN(f.getTime()) ? new Date(f.getFullYear(), f.getMonth(), f.getDate()).getTime() : null;
};

function cumpleFila(col: Columna, fila: any, f: FiltroDeFila, lookup?: TextoLookup): boolean {
  const { operacion: op, valor } = f;
  if (op === 'contains' || op === 'notcontains' || op === 'startswith' || op === 'endswith' || (typeof valor === 'string' && !col.lookup)) {
    const texto = sinAcentos(textoDe(col, fila, lookup));
    const buscado = sinAcentos(String(valor));
    if (op === 'contains') return texto.includes(buscado);
    if (op === 'notcontains') return !texto.includes(buscado);
    if (op === 'startswith') return texto.startsWith(buscado);
    if (op === 'endswith') return texto.endsWith(buscado);
    return op === '<>' ? texto !== buscado : texto === buscado;
  }
  const esFecha = valor instanceof Date;
  const a = esFecha ? dia(valorDe(col, fila)) : valorDe(col, fila);
  const b = esFecha ? dia(valor) : valor;
  if (a == null) return op === '<>';
  switch (op) {
    case '=':
      return a === b;
    case '<>':
      return a !== b;
    case '<':
      return a < b;
    case '>':
      return a > b;
    case '<=':
      return a <= b;
    case '>=':
      return a >= b;
  }
  return true;
}

export function filtrar(datos: readonly any[], columnas: readonly Columna[], c: Criterios, lookup?: TextoLookup): any[] {
  const busqueda = sinAcentos(c.busqueda?.trim() ?? '');
  const buscables = columnas.filter((col) => col.visible && col.allowSearch && !col.type);
  const encabezados = [...(c.filtrosDeEncabezado ?? new Map())].filter(([, s]) => s.size);
  const deFila = [...(c.filtrosDeFila ?? new Map<string, FiltroDeFila>())]
    .filter(([, f]) => f.valor != null && f.valor !== '')
    .map(([clave, f]) => ({ col: columnas.find((x) => x.clave === clave), f }))
    .filter((x): x is { col: Columna; f: FiltroDeFila } => !!x.col);
  return datos.filter((fila) => {
    if (c.filtro && !cumple(fila, c.filtro)) return false;
    for (const { col, f } of deFila) if (!cumpleFila(col, fila, f, lookup)) return false;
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
/**
 * El árbol de `jic-tree-list` en filas, en el orden de `todos`. Con un filtro o búsqueda (`visibles` menor que
 * `todos`), se ven las encontradas con sus antepasados, y esas ramas quedan abiertas, como en DevExtreme.
 */
export function aplanarArbol(
  todos: readonly any[],
  visibles: readonly any[],
  claveDe: (dato: any) => any,
  padreDe: (dato: any) => any,
  esRaiz: (padre: any) => boolean,
  abierta: (clave: any) => boolean,
): Renglon[] {
  const hijos = new Map<any, any[]>();
  const porClave = new Map<any, any>();
  for (const d of todos) {
    porClave.set(claveDe(d), d);
    const p = padreDe(d);
    if (!hijos.has(p)) hijos.set(p, []);
    hijos.get(p)!.push(d);
  }
  const filtrando = visibles.length < todos.length;
  const conRastro = new Set<any>();
  if (filtrando)
    for (const d of visibles) {
      // La encontrada y sus antepasados, hasta la raíz (con tope por si los datos traen un ciclo).
      for (let n: any = d, vueltas = 0; n !== undefined && vueltas < 1000; n = porClave.get(padreDe(n)), vueltas++) {
        if (conRastro.has(claveDe(n))) break;
        conRastro.add(claveDe(n));
      }
    }
  const salida: Renglon[] = [];
  let indice = 0;
  const recorrer = (lista: readonly any[], nivel: number) => {
    for (const dato of lista) {
      const clave = claveDe(dato);
      if (filtrando && !conRastro.has(clave)) continue;
      const propios = (hijos.get(clave) ?? []).filter((h) => !filtrando || conRastro.has(claveDe(h)));
      const abiertaAhora = propios.length > 0 && (filtrando || abierta(clave));
      salida.push({ tipo: 'dato', dato, clave, indice: indice++, rama: { nivel, hijos: propios.length > 0, abierta: abiertaAhora } });
      if (abiertaAhora) recorrer(propios, nivel + 1);
    }
  };
  recorrer(
    todos.filter((d) => esRaiz(padreDe(d))),
    0,
  );
  return salida;
}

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
