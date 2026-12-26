/**
 * Filtro, búsqueda, orden y página en memoria con la sintaxis de DevExtreme: `['nombre', 'contains', 'ana']`,
 * `[[...], 'or', [...]]`, `['!', [...]]`, `{ selector, desc }`. Lo usan ArrayStore, CustomStore con `loadMode: 'raw'`
 * y los controles que reciben un arreglo.
 */
export type Selector<T = unknown> = string | ((item: T) => unknown);
export type FilterExpr = unknown[];
export type SortExpr<T = unknown> =
  Selector<T> | { selector: Selector<T>; desc?: boolean } | (Selector<T> | { selector: Selector<T>; desc?: boolean })[];

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- igual que DevExtreme, para que el código de HSCloud compile sin cambios.
export interface LoadOptions<T = any> {
  filter?: FilterExpr;
  sort?: SortExpr<T> | null;
  skip?: number;
  take?: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  searchValue?: any;
  searchExpr?: Selector<T> | Selector<T>[];
  searchOperation?: string;
  requireTotalCount?: boolean;
  group?: unknown;
  userData?: Record<string, unknown>;
  [extra: string]: unknown;
}

export function leerCampo<T>(item: T, selector: Selector<T> | undefined): unknown {
  if (selector == null || selector === 'this') return item;
  if (typeof selector === 'function') return selector(item);
  if (item == null) return undefined;
  if (!selector.includes('.')) return (item as Record<string, unknown>)[selector];
  return selector.split('.').reduce<unknown>((v, k) => (v == null ? v : (v as Record<string, unknown>)[k]), item);
}

const normal = (v: unknown) =>
  String(v ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function comparar(valor: unknown, op: string, objetivo: unknown): boolean {
  switch (op.toLowerCase()) {
    case '=':
      return typeof valor === 'string' && typeof objetivo === 'string' ? normal(valor) === normal(objetivo) : valor == objetivo;
    case '<>':
    case '!=':
      return !comparar(valor, '=', objetivo);
    case '>':
      return (valor as number) > (objetivo as number);
    case '>=':
      return (valor as number) >= (objetivo as number);
    case '<':
      return (valor as number) < (objetivo as number);
    case '<=':
      return (valor as number) <= (objetivo as number);
    case 'contains':
      return normal(valor).includes(normal(objetivo));
    case 'notcontains':
      return !normal(valor).includes(normal(objetivo));
    case 'startswith':
      return normal(valor).startsWith(normal(objetivo));
    case 'endswith':
      return normal(valor).endsWith(normal(objetivo));
    default:
      return false;
  }
}

const esCondicion = (f: unknown[]) =>
  f.length >= 2 &&
  (typeof f[0] === 'string' || typeof f[0] === 'function') &&
  !Array.isArray(f[1]) &&
  typeof f[1] !== 'undefined' &&
  !['and', 'or'].includes(String(f[1]).toLowerCase());

/** ¿Cumple el ítem el filtro? Sin operador entre grupos se entiende «and», como en DevExtreme. */
export function cumple<T>(item: T, filtro: unknown): boolean {
  if (!Array.isArray(filtro) || !filtro.length) return true;
  if (filtro[0] === '!') return !cumple(item, filtro[1]);
  if (esCondicion(filtro)) {
    const [campo, op, valor] = filtro.length === 2 ? [filtro[0], '=', filtro[1]] : filtro;
    return comparar(leerCampo(item, campo as Selector<T>), String(op), valor);
  }
  let resultado: boolean | null = null;
  let union = 'and';
  for (const parte of filtro) {
    if (typeof parte === 'string' && ['and', 'or'].includes(parte.toLowerCase())) {
      union = parte.toLowerCase();
      continue;
    }
    const r = cumple(item, parte);
    resultado = resultado === null ? r : union === 'or' ? resultado || r : resultado && r;
    union = 'and';
  }
  return resultado ?? true;
}

/** El filtro de búsqueda que arma DevExtreme a partir de searchExpr/searchValue/searchOperation. */
export function filtroDeBusqueda<T>(
  expr: Selector<T> | Selector<T>[] | undefined,
  valor: unknown,
  operacion = 'contains',
): FilterExpr | null {
  if (valor == null || valor === '' || expr == null) return null;
  const campos = Array.isArray(expr) ? expr : [expr];
  const partes = campos.map((c) => [c, operacion, valor]);
  return partes.length === 1 ? partes[0] : partes.flatMap((p, i) => (i ? ['or', p] : [p]));
}

function ordenar<T>(items: T[], orden: SortExpr<T> | null | undefined): T[] {
  if (!orden) return items;
  const lista = (Array.isArray(orden) ? orden : [orden]).map((o) =>
    typeof o === 'object' && o !== null && 'selector' in o ? o : { selector: o as Selector<T>, desc: false },
  );
  return [...items].sort((a, b) => {
    for (const { selector, desc } of lista) {
      const x = leerCampo(a, selector);
      const y = leerCampo(b, selector);
      const r =
        typeof x === 'string' || typeof y === 'string'
          ? String(x ?? '').localeCompare(String(y ?? ''), 'es')
          : x == y
            ? 0
            : (x as number) < (y as number)
              ? -1
              : 1;
      if (r) return desc ? -r : r;
    }
    return 0;
  });
}

/** Aplica todo lo de loadOptions a un arreglo. Devuelve la página y cuántos cumplen sin paginar. */
export function consultar<T>(items: readonly T[], o: LoadOptions<T> = {}): { data: T[]; totalCount: number } {
  const busqueda = filtroDeBusqueda(o.searchExpr, o.searchValue, o.searchOperation);
  let r = items.filter((i) => cumple(i, o.filter) && cumple(i, busqueda));
  r = ordenar(r, o.sort);
  const totalCount = r.length;
  if (o.skip || o.take != null) r = r.slice(o.skip ?? 0, o.take != null ? (o.skip ?? 0) + o.take : undefined);
  return { data: r, totalCount };
}

/** `Query(arreglo)` de `devextreme/data/query`, lo que usa HSCloud: `filter(…)` encadenable y `toArray()`. */
export interface Consulta<T> {
  filter(filtro: FilterExpr | ((item: T) => boolean)): Consulta<T>;
  toArray(): T[];
}

export function Query<T>(items: readonly T[]): Consulta<T> {
  return {
    filter: (f) => Query(items.filter(typeof f === 'function' ? f : (i) => cumple(i, f))),
    toArray: () => [...items],
  };
}
