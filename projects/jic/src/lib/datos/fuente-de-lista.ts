import { DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Selector, leerCampo } from './consulta';
import { DataSource, aDataSource } from './data-source';

export type Expr<T = any> = string | ((item: T) => unknown) | null | undefined;

/**
 * Lo que comparten combo, etiquetas, lookup y lista: de dónde salen los ítems (`items` o `dataSource`, sea arreglo,
 * store, DataSource u opciones), cómo se buscan con `searchExpr`/`searchMode`/`minSearchLength`/`searchTimeout`, cómo
 * se pide la página siguiente y cómo se encuentra el ítem de un valor que no está en la página cargada.
 */
export class FuenteDeLista<T = any> {
  readonly items = signal<T[]>([]);
  readonly cargando = signal(false);
  readonly cargada = signal(false);
  private ds: DataSource<T> | null = null;
  private espera: ReturnType<typeof setTimeout> | undefined;
  /** Los ítems ya resueltos por valor, para no pedir de nuevo el mismo byKey. */
  private readonly conocidos = new Map<unknown, T>();

  constructor(
    private readonly o: {
      fuente: () => unknown;
      valueExpr: () => Expr<T>;
      displayExpr: () => Expr<T>;
      searchExpr: () => Expr<T> | Expr<T>[];
      searchMode: () => string;
      minSearchLength: () => number;
      searchTimeout: () => number;
      /** Si al cambiar la fuente hay que cargar ya (lista visible o desplegable abierto). */
      cargarAlCambiar: () => boolean;
    },
  ) {
    effect(() => {
      const fuente = this.o.fuente();
      untracked(() => {
        this.ds?.dispose();
        this.ds = aDataSource<T>(fuente);
        this.conocidos.clear();
        this.cargada.set(false);
        this.items.set(Array.isArray(fuente) ? fuente : []);
        if (Array.isArray(fuente)) this.cargada.set(true);
        else if (this.o.cargarAlCambiar()) void this.recargar();
        // Como en DevExtreme: la pantalla puede recargar ella la fuente (getDataSource().reload() al abrir), y esa carga
        // descarta la que había empezado el control. Sin escucharla, la lista quedaba vacía y «cargando» para siempre.
        this.ds?.on('changed', () => {
          this.items.set([...this.ds!.items()]);
          this.cargada.set(true);
        });
        this.ds?.on('loadingChanged', (v) => this.cargando.set(v as boolean));
      });
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.espera);
      this.ds?.dispose();
    });
  }

  readonly valorDe = (item: T | null | undefined): unknown => {
    if (item == null) return null;
    const e = this.o.valueExpr();
    // '' es «sin expresión», como en dxSelectBox: hay envoltorios que la mandan por defecto.
    return !e || e === 'this' ? item : leerCampo(item, e as Selector<T>);
  };

  readonly textoDe = (item: T | null | undefined): string => {
    if (item == null) return '';
    const e = this.o.displayExpr();
    const v = !e ? item : leerCampo(item, e as Selector<T>);
    return v == null ? '' : typeof v === 'object' ? '' : String(v);
  };

  readonly esUltimaPagina = computed(() => {
    this.items();
    return !this.ds || this.ds.isLastPage();
  });

  dataSource(): DataSource<T> | null {
    return this.ds;
  }

  /** Lo que se buscará: lo tecleado, o nada si no alcanza minSearchLength. */
  buscar(texto: string, inmediato = false): void {
    clearTimeout(this.espera);
    const correr = () => {
      if (!this.ds) return;
      const min = this.o.minSearchLength();
      if (texto && texto.length < min) {
        this.items.set([]);
        return;
      }
      const expr = this.o.searchExpr() ?? (this.o.displayExpr() || 'this');
      this.ds.searchExpr(expr as Selector<T> | Selector<T>[]);
      this.ds.searchOperation(this.o.searchMode());
      this.ds.searchValue(texto || null);
      void this.recargar();
    };
    if (inmediato) correr();
    else this.espera = setTimeout(correr, this.o.searchTimeout());
  }

  async recargar(): Promise<void> {
    if (!this.ds) return;
    this.cargando.set(true);
    try {
      await this.ds.reload();
      this.items.set([...this.ds.items()]);
      this.cargada.set(true);
    } finally {
      this.cargando.set(this.ds?.isLoading() ?? false);
    }
  }

  async siguientePagina(): Promise<void> {
    if (!this.ds || this.ds.isLastPage() || this.cargando()) return;
    this.cargando.set(true);
    try {
      await this.ds.cargarSiguiente();
      this.items.set([...this.ds.items()]);
    } finally {
      this.cargando.set(false);
    }
  }

  /** El ítem de un valor: primero lo cargado, luego byKey (o un filtro por valueExpr si no es la clave del store). */
  async itemDe(valor: unknown): Promise<T | null> {
    if (valor == null) return null;
    const e = this.o.valueExpr();
    if (!e || e === 'this') return valor as T;
    const enLista = this.items().find((i) => this.valorDe(i) === valor) ?? this.conocidos.get(valor);
    if (enLista) return enLista;
    if (!this.ds) return null;
    const store = this.ds.store();
    const clave = store.key();
    let item: T | undefined;
    if (!clave || clave === e) item = await store.byKey(valor as never);
    else item = (await store.load({ filter: [e as string, '=', valor] }))[0];
    if (item) this.conocidos.set(valor, item);
    return item ?? null;
  }

  /** Un ítem que no vino del store (acceptCustomValue): se recuerda para poder mostrarlo. */
  recordar(item: T): void {
    this.conocidos.set(this.valorDe(item), item);
  }
}
