import { FilterExpr, LoadOptions, Selector, SortExpr, leerCampo } from './consulta';
import { ArrayStore, CustomStore, CustomStoreOptions, Store } from './stores';

export interface DataSourceOptions<T = any, K = any> {
  store?: Store<T, K> | T[] | ({ type: 'array'; data: T[]; key?: string } & Record<string, unknown>) | StoreAjeno;
  key?: string;
  paginate?: boolean;
  pageSize?: number;
  filter?: FilterExpr | null;
  sort?: SortExpr<T> | null;
  searchExpr?: Selector<T> | Selector<T>[];
  searchOperation?: string;
  searchValue?: unknown;
  requireTotalCount?: boolean;
  /** Agrupa lo cargado en `{ key, items }`, que es lo que pintan combo y lista con `grouped`. */
  group?: Selector<T>;
  map?: (item: T) => T;
  postProcess?: (items: T[]) => T[];
  onChanged?: () => void;
  onLoadingChanged?: (cargando: boolean) => void;
  /** Atajos de DevExtreme: un DataSource armado directo con las funciones de un CustomStore. */
  load?: CustomStoreOptions<T, K>['load'];
  byKey?: CustomStoreOptions<T, K>['byKey'];
}

type Evento = 'changed' | 'loadingChanged';

/**
 * El DataSource de DevExtreme: un store más página, filtro, orden y búsqueda. Paginado de 20 por defecto, como allá;
 * `load()` trae la página actual y la agrega a `items()` si es la siguiente (lo que hace el combo al desplazarse).
 */
export class DataSource<T = any, K = any> {
  private readonly almacen: Store<T, K>;
  private readonly o: DataSourceOptions<T, K>;
  private lista: T[] = [];
  private crudos: T[] = [];
  private total: number | null = null;
  private pagina = 0;
  private cargando = false;
  private ultimoLote = 0;
  private turno = 0;
  private readonly oyentes = new Map<Evento, Set<(...a: unknown[]) => void>>();

  constructor(origen: DataSourceOptions<T, K> | Store<T, K> | T[] | StoreAjeno) {
    const ajeno = deOtraLibreria<T, K>(origen);
    if (Array.isArray(origen)) {
      this.o = {};
      this.almacen = new ArrayStore<T, K>({ data: origen });
    } else if (origen instanceof CustomStore || origen instanceof ArrayStore) {
      this.o = {};
      this.almacen = origen;
    } else if (ajeno) {
      this.o = {};
      this.almacen = ajeno;
    } else {
      const op = origen as DataSourceOptions<T, K>;
      this.o = { ...op };
      const s = op.store;
      if (s instanceof CustomStore || s instanceof ArrayStore) this.almacen = s;
      else if (Array.isArray(s)) this.almacen = new ArrayStore<T, K>({ data: s, key: op.key });
      else if (s && (s as { type?: string }).type === 'array')
        this.almacen = new ArrayStore<T, K>({ data: (s as { data: T[] }).data, key: (s as { key?: string }).key ?? op.key });
      else this.almacen = deOtraLibreria<T, K>(s) ?? new CustomStore<T, K>({ key: op.key, load: op.load, byKey: op.byKey });
    }
  }

  store(): Store<T, K> {
    return this.almacen;
  }

  key(): string | string[] | undefined {
    return this.almacen.key();
  }

  items(): T[] {
    return this.lista;
  }

  isLoading(): boolean {
    return this.cargando;
  }

  isLoaded(): boolean {
    return !this.cargando && this.ultimoLote > 0;
  }

  totalCount(): number {
    return this.total ?? -1;
  }

  isLastPage(): boolean {
    if (!this.paginate()) return true;
    if (this.total != null) return this.lista.length >= this.total;
    return this.ultimoLote < this.pageSize();
  }

  paginate(v?: boolean): boolean {
    if (v !== undefined) this.o.paginate = v;
    return this.o.paginate ?? true;
  }

  pageSize(v?: number): number {
    if (v !== undefined) this.o.pageSize = v;
    return this.o.pageSize ?? 20;
  }

  pageIndex(v?: number): number {
    if (v !== undefined) this.pagina = v;
    return this.pagina;
  }

  filter(f?: FilterExpr | null): FilterExpr | null | undefined {
    if (f !== undefined) this.o.filter = f;
    return this.o.filter;
  }

  sort(s?: SortExpr<T> | null): SortExpr<T> | null | undefined {
    if (s !== undefined) this.o.sort = s;
    return this.o.sort;
  }

  searchValue(v?: unknown): unknown {
    if (v !== undefined) this.o.searchValue = v;
    return this.o.searchValue;
  }

  searchExpr(e?: Selector<T> | Selector<T>[]): Selector<T> | Selector<T>[] | undefined {
    if (e !== undefined) this.o.searchExpr = e;
    return this.o.searchExpr;
  }

  searchOperation(op?: string): string {
    if (op !== undefined) this.o.searchOperation = op;
    return this.o.searchOperation ?? 'contains';
  }

  loadOptions(): LoadOptions<T> {
    const paginar = this.paginate();
    return {
      filter: this.o.filter ?? undefined,
      sort: this.o.sort ?? undefined,
      searchValue: this.o.searchValue,
      searchExpr: this.o.searchExpr,
      searchOperation: this.o.searchValue != null && this.o.searchValue !== '' ? this.searchOperation() : undefined,
      skip: paginar ? this.pagina * this.pageSize() : undefined,
      take: paginar ? this.pageSize() : undefined,
      requireTotalCount: this.o.requireTotalCount ?? false,
      userData: {},
    };
  }

  /** Carga la página actual. Si una búsqueda nueva empezó mientras tanto, la respuesta vieja se descarta. */
  async load(): Promise<T[]> {
    const turno = ++this.turno;
    const pagina = this.pagina;
    this.marcarCargando(true);
    try {
      const r = await this.almacen.cargar(this.loadOptions());
      if (turno !== this.turno) return this.lista;
      let datos = this.o.map ? r.data.map(this.o.map) : r.data;
      if (this.o.postProcess) datos = this.o.postProcess(datos);
      this.ultimoLote = r.data.length;
      this.total = r.totalCount;
      this.crudos = pagina === 0 ? datos : [...this.crudos, ...datos];
      this.lista = this.o.group ? (agrupar(this.crudos, this.o.group) as T[]) : this.crudos;
      this.emitir('changed');
      this.o.onChanged?.();
      return datos;
    } finally {
      if (turno === this.turno) this.marcarCargando(false);
    }
  }

  /** Vuelve a la primera página y carga; descarta lo que hubiera en memoria del store crudo. */
  reload(): Promise<T[]> {
    if (this.almacen instanceof CustomStore) this.almacen.clearRawDataCache();
    this.pagina = 0;
    return this.load();
  }

  /** La siguiente página para el desplazamiento infinito. Nada si ya es la última. */
  async cargarSiguiente(): Promise<T[]> {
    if (this.cargando || this.isLastPage()) return [];
    this.pagina++;
    return this.load();
  }

  byKey(key: K): Promise<T | undefined> {
    return this.almacen.byKey(key);
  }

  on(evento: Evento, f: (...a: unknown[]) => void): this {
    if (!this.oyentes.has(evento)) this.oyentes.set(evento, new Set());
    this.oyentes.get(evento)!.add(f);
    return this;
  }

  off(evento: Evento, f?: (...a: unknown[]) => void): this {
    if (f) this.oyentes.get(evento)?.delete(f);
    else this.oyentes.delete(evento);
    return this;
  }

  dispose(): void {
    this.oyentes.clear();
    this.turno++;
  }

  private marcarCargando(v: boolean): void {
    if (this.cargando === v) return;
    this.cargando = v;
    this.emitir('loadingChanged', v);
    this.o.onLoadingChanged?.(v);
  }

  private emitir(evento: Evento, ...a: unknown[]): void {
    this.oyentes.get(evento)?.forEach((f) => f(...a));
  }
}

function agrupar<T>(items: T[], selector: Selector<T>): { key: unknown; items: T[] }[] {
  const grupos = new Map<unknown, T[]>();
  for (const i of items) {
    const k = leerCampo(i, selector);
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k)!.push(i);
  }
  return [...grupos].map(([key, lista]) => ({ key, items: lista }));
}

/** Un store o DataSource de DevExtreme: lo que llega mientras una pantalla ya es JIC y su servicio todavía no. */
export interface StoreAjeno {
  load(opciones?: unknown): PromiseLike<unknown>;
  byKey?(key: unknown): PromiseLike<unknown>;
  key?(): unknown;
  store?(): StoreAjeno;
}

/** Envuelve un store de otra librería (DevExtreme) para que JIC lo use; null si no lo es. */
function deOtraLibreria<T, K>(x: unknown): CustomStore<T, K> | null {
  if (!x || typeof x !== 'object' || x instanceof CustomStore || x instanceof ArrayStore || x instanceof DataSource) return null;
  const o = x as StoreAjeno;
  const s = typeof o.store === 'function' ? o.store() : o;
  if (typeof s?.load !== 'function') return null;
  const clave = typeof s.key === 'function' ? (s.key() as string | string[] | undefined) : undefined;
  return new CustomStore<T, K>({
    key: clave,
    load: (lo) => s.load(lo),
    byKey: typeof s.byKey === 'function' ? (k) => s.byKey!(k) : undefined,
  });
}

/** Las opciones de un DataSource de DevExtreme (paginate, pageSize, group, filter, sort, searchExpr) que se conservan. */
function opcionesDeOtraLibreria<T>(x: unknown): Partial<DataSourceOptions<T>> {
  const o = x as Record<string, unknown>;
  if (typeof o['store'] !== 'function') return {};
  const leer = (n: string) => (typeof o[n] === 'function' ? (o[n] as () => unknown).call(o) : undefined);
  const r: Partial<DataSourceOptions<T>> = {};
  const [paginate, pageSize, group, filter, sort, searchExpr] = ['paginate', 'pageSize', 'group', 'filter', 'sort', 'searchExpr'].map(leer);
  if (typeof paginate === 'boolean') r.paginate = paginate;
  if (typeof pageSize === 'number') r.pageSize = pageSize;
  if (group) r.group = (Array.isArray(group) ? group[0] : group) as Selector<T>;
  if (filter) r.filter = filter as FilterExpr;
  if (sort) r.sort = sort as SortExpr<T>;
  if (searchExpr) r.searchExpr = searchExpr as Selector<T>;
  return r;
}

/** Lo que un control recibe en `items` o `dataSource`, sea como sea, convertido en DataSource. */
export function aDataSource<T>(fuente: unknown, opciones: Partial<DataSourceOptions<T>> = {}): DataSource<T> | null {
  if (fuente == null) return null;
  if (fuente instanceof DataSource) return fuente;
  if (Array.isArray(fuente)) return new DataSource<T>({ store: fuente, paginate: false, ...opciones });
  if (fuente instanceof CustomStore || fuente instanceof ArrayStore) return new DataSource<T>({ store: fuente, ...opciones });
  const ajeno = deOtraLibreria<T, unknown>(fuente);
  if (ajeno) return new DataSource<T>({ ...opcionesDeOtraLibreria<T>(fuente), ...opciones, store: ajeno } as DataSourceOptions<T>);
  if (typeof fuente === 'object') return new DataSource<T>({ ...opciones, ...(fuente as DataSourceOptions<T>) });
  return null;
}
