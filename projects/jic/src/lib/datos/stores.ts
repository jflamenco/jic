import { LoadOptions, consultar, leerCampo } from './consulta';

export type { LoadOptions } from './consulta';

type Resultado<T> = T[] | { data: T[]; totalCount?: number } | null | undefined;
type Async<V> = V | PromiseLike<V>;

/** Lo que devuelve `load`: la página y, si se sabe, el total sin paginar. */
export interface Pagina<T> {
  data: T[];
  totalCount: number | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- tipos abiertos como en DevExtreme: HSCloud arma estos stores sin genéricos. */
export interface CustomStoreOptions<T = any, K = any> {
  key?: string | string[];
  load?: (loadOptions: LoadOptions) => any;
  byKey?: (key: K, extra?: any) => any;
  insert?: (values: any) => any;
  update?: (key: K, values: any) => any;
  remove?: (key: K) => any;
  totalCount?: (loadOptions: LoadOptions) => any;
  /** 'raw': `load` trae todo una vez y el resto (filtro, orden, página) se hace en memoria. */
  loadMode?: 'processed' | 'raw';
  cacheRawData?: boolean;
  onLoaded?: (resultado: T[]) => void;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** La base de los dos stores: clave, y lo que DevExtreme expone como `key()` y `keyOf()`. */
abstract class StoreBase<T, K> {
  constructor(protected readonly clave?: string | string[]) {}

  key(): string | string[] | undefined {
    return this.clave;
  }

  keyOf(item: T): K {
    if (!this.clave) return item as unknown as K;
    if (Array.isArray(this.clave)) return Object.fromEntries(this.clave.map((c) => [c, leerCampo(item, c)])) as K;
    return leerCampo(item, this.clave) as K;
  }

  abstract load(loadOptions?: LoadOptions<T>): Promise<T[]>;
  /** Como `load`, pero con el total: lo que necesitan la grilla paginada y el combo con desplazamiento. */
  abstract cargar(loadOptions?: LoadOptions<T>): Promise<Pagina<T>>;
  abstract byKey(key: K): Promise<T | undefined>;
}

function normalizar<T>(r: Resultado<T>): Pagina<T> {
  if (Array.isArray(r)) return { data: r, totalCount: null };
  return { data: r?.data ?? [], totalCount: r?.totalCount ?? null };
}

const iguales = (a: unknown, b: unknown) => a === b || (typeof a === 'object' && a !== null && JSON.stringify(a) === JSON.stringify(b));

export class CustomStore<T = any, K = any> extends StoreBase<T, K> {
  private crudo: Promise<T[]> | null = null;

  constructor(private readonly o: CustomStoreOptions<T, K> = {}) {
    super(o.key);
  }

  async cargar(loadOptions: LoadOptions<T> = {}): Promise<Pagina<T>> {
    if (this.o.loadMode === 'raw') {
      const r = consultar(await this.todo(), loadOptions);
      return { data: r.data, totalCount: r.totalCount };
    }
    if (!this.o.load) return { data: [], totalCount: 0 };
    const pagina = normalizar<T>(await this.o.load(loadOptions));
    if (pagina.totalCount == null && loadOptions.requireTotalCount && this.o.totalCount)
      pagina.totalCount = await this.o.totalCount(loadOptions);
    this.o.onLoaded?.(pagina.data);
    return pagina;
  }

  async load(loadOptions: LoadOptions<T> = {}): Promise<T[]> {
    return (await this.cargar(loadOptions)).data;
  }

  async byKey(key: K): Promise<T | undefined> {
    if (this.o.byKey) return await this.o.byKey(key);
    // Sin byKey, DevExtreme busca con un filtro por la clave; en modo crudo, en lo ya cargado.
    const clave = this.clave;
    if (this.o.loadMode === 'raw' || !clave || Array.isArray(clave)) return (await this.todo()).find((i) => iguales(this.keyOf(i), key));
    return (await this.load({ filter: [clave, '=', key] }))[0];
  }

  async totalCount(loadOptions: LoadOptions<T> = {}): Promise<number> {
    if (this.o.totalCount && this.o.loadMode !== 'raw') return await this.o.totalCount(loadOptions);
    const p = await this.cargar({ ...loadOptions, skip: undefined, take: undefined, requireTotalCount: true });
    return p.totalCount ?? p.data.length;
  }

  // Promise<any>, como DevExtreme: devuelve lo que devuelva el insert/update/remove de la pantalla, y ella lo tipa.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async insert(values: T): Promise<any> {
    const r = await this.o.insert?.(values);
    this.clearRawDataCache();
    return r;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async update(key: K, values: T): Promise<any> {
    const r = await this.o.update?.(key, values);
    this.clearRawDataCache();
    return r;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async remove(key: K): Promise<any> {
    const r = await this.o.remove?.(key);
    this.clearRawDataCache();
    return r;
  }

  /** Puede editar o dar de alta: DevExtreme lo decide por la presencia de insert/update/remove. */
  puede(operacion: 'insert' | 'update' | 'remove'): boolean {
    return !!this.o[operacion];
  }

  clearRawDataCache(): void {
    this.crudo = null;
  }

  private todo(): Promise<T[]> {
    if (!this.crudo || this.o.cacheRawData === false) {
      const pedido = Promise.resolve(this.o.load?.({})).then((r) => normalizar<T>(r).data);
      // Si falla, no se queda guardado el error: el siguiente intento vuelve a pedir.
      pedido.catch(() => (this.crudo = null));
      this.crudo = pedido;
    }
    return this.crudo;
  }
}

export interface ArrayStoreOptions<T = any> {
  data?: T[];
  key?: string | string[];
}

export class ArrayStore<T = any, K = any> extends StoreBase<T, K> {
  private datos: T[];

  constructor(o: ArrayStoreOptions<T> | T[] = {}) {
    const opciones = Array.isArray(o) ? { data: o } : o;
    super(opciones.key);
    this.datos = opciones.data ?? [];
  }

  async cargar(loadOptions: LoadOptions<T> = {}): Promise<Pagina<T>> {
    const r = consultar(this.datos, loadOptions);
    return { data: r.data, totalCount: r.totalCount };
  }

  async load(loadOptions: LoadOptions<T> = {}): Promise<T[]> {
    return (await this.cargar(loadOptions)).data;
  }

  async byKey(key: K): Promise<T | undefined> {
    return this.datos.find((i) => iguales(this.keyOf(i), key));
  }

  async totalCount(loadOptions: LoadOptions<T> = {}): Promise<number> {
    return consultar(this.datos, { ...loadOptions, skip: undefined, take: undefined }).totalCount;
  }

  // Como DevExtreme, cambia el mismo arreglo que recibió: la pantalla lo lee después de editar en la grilla.
  async insert(values: T): Promise<T> {
    this.datos.push(values);
    return values;
  }

  async update(key: K, values: Partial<T>): Promise<T | undefined> {
    const d = this.datos.find((x) => iguales(this.keyOf(x), key));
    return d ? (Object.assign(d as object, values) as T) : undefined;
  }

  async remove(key: K): Promise<void> {
    const i = this.datos.findIndex((d) => iguales(this.keyOf(d), key));
    if (i >= 0) this.datos.splice(i, 1);
  }

  puede(): boolean {
    return true;
  }

  clear(): void {
    this.datos.length = 0;
  }
}

export type Store<T = any, K = any> = CustomStore<T, K> | ArrayStore<T, K>;
