import { computed, signal } from '@angular/core';
import { leerCampo } from '../datos/consulta';
import { validarValor } from '../validacion/reglas';
import { Columna, valorDe } from './columna';
import { ModoDeEdicion, OpcionesDeEdicion } from './opciones';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: las filas no tienen tipo. */

/** Un cambio pendiente, con la forma de `e.changes` de DevExtreme (`data` de un update trae sólo lo cambiado). */
export interface CambioDeGrilla {
  type: 'insert' | 'update' | 'remove';
  key: any;
  data?: any;
}

interface Evento {
  component: any;
  element: HTMLElement;
}
export interface InitNewRowEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  promise?: Promise<void>;
}
export interface RowInsertingEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  cancel: boolean | Promise<boolean> | Promise<void>;
}
export interface RowInsertedEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  key: TKey;
  error?: unknown;
}
export interface RowUpdatingEvent<TData = any, TKey = any> extends Evento {
  oldData: TData;
  newData: Partial<TData>;
  key: TKey;
  cancel: boolean | Promise<boolean> | Promise<void>;
}
export interface RowUpdatedEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  key: TKey;
  error?: unknown;
}
export interface RowRemovingEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  key: TKey;
  cancel: boolean | Promise<boolean> | Promise<void>;
}
export interface RowRemovedEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  key: TKey;
  error?: unknown;
}
export interface SavingEvent extends Evento {
  changes: CambioDeGrilla[];
  cancel: boolean;
  promise?: Promise<void>;
}
export interface SavedEvent extends Evento {
  changes: CambioDeGrilla[];
}
export interface EditingStartEvent<TData = any, TKey = any> extends Evento {
  data: TData;
  key: TKey;
  column?: Columna;
  cancel: boolean;
}
export interface EditCancelingEvent extends Evento {
  changes: CambioDeGrilla[];
  cancel: boolean;
}

/** Lo que la edición necesita de la grilla; la grilla lo arma con sus propios métodos y salidas. */
export interface GrillaEditable {
  readonly component: any;
  readonly element: HTMLElement;
  opciones(): OpcionesDeEdicion | undefined;
  columnas(): readonly Columna[];
  /** Las columnas de datos que se ven, en su orden, para moverse con Tab. */
  columnasVisibles(): readonly Columna[];
  original(clave: any): any;
  claveDe(dato: any): any;
  insertar(dato: any): Promise<unknown>;
  actualizar(clave: any, cambios: any, dato: any): Promise<unknown>;
  quitar(clave: any, dato: any): Promise<unknown>;
  recargar(): Promise<unknown>;
  confirmar(texto: string): Promise<boolean>;
  avisar: {
    initNewRow(e: InitNewRowEvent): void;
    rowInserting(e: RowInsertingEvent): void;
    rowInserted(e: RowInsertedEvent): void;
    rowUpdating(e: RowUpdatingEvent): void;
    rowUpdated(e: RowUpdatedEvent): void;
    rowRemoving(e: RowRemovingEvent): void;
    rowRemoved(e: RowRemovedEvent): void;
    saving(e: SavingEvent): void;
    saved(e: SavedEvent): void;
    editingStart(e: EditingStartEvent): void;
    editCanceling(e: EditCancelingEvent): void;
    editCanceled(e: { component: any; element: HTMLElement; changes: CambioDeGrilla[] }): void;
  };
}

let siguienteNueva = 0;
/** Clave provisional de una fila nueva hasta que se guarda. */
export class ClaveNueva {
  readonly n = ++siguienteNueva;
  toString(): string {
    return `nueva-${this.n}`;
  }
}

function escribir(destino: Record<string, any>, ruta: string, valor: any): void {
  const partes = ruta.split('.');
  const ultimo = partes.pop()!;
  let o = destino;
  for (const p of partes) o = o[p] ??= {};
  o[ultimo] = valor;
}

/** Escribe los cambios en el mismo objeto, entrando en los objetos anidados (`{ a: { b } }` no pisa el resto de `a`). */
export function aplicarEn(destino: any, cambios: any): void {
  for (const [k, v] of Object.entries(cambios ?? {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) && destino[k] && typeof destino[k] === 'object')
      aplicarEn(destino[k], v);
    else destino[k] = v;
  }
}

function fusionar(base: any, cambios: any): any {
  if (!cambios) return base;
  const r = { ...base };
  for (const [k, v] of Object.entries(cambios))
    r[k] = v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date) ? fusionar(base?.[k] ?? {}, v) : v;
  return r;
}

/** `e.cancel` puede ser un booleano o una promesa que resuelve en true para cancelar (DevExtreme acepta las dos). */
async function cancelado(c: unknown): Promise<boolean> {
  return (await c) === true;
}

/**
 * La edición de la grilla, sin Angular más que señales: los cambios pendientes, qué fila o celda se edita, la validación
 * y el guardado con los eventos de DevExtreme en su orden (onSaving → onRow…ing → store → onRow…ed → onSaved).
 */
export class EdicionDeGrilla {
  readonly filaEditando = signal<any>(undefined);
  readonly celda = signal<{ clave: any; col: string } | null>(null);
  readonly cambios = signal<ReadonlyMap<any, CambioDeGrilla>>(new Map());
  readonly errores = signal<ReadonlyMap<any, ReadonlyMap<string, string>>>(new Map());
  readonly guardando = signal(false);

  readonly modo = computed((): ModoDeEdicion => {
    const m = this.g.opciones()?.mode() as ModoDeEdicion | undefined;
    return m === 'cell' || m === 'batch' || m === 'popup' || m === 'form' ? m : 'row';
  });
  /** Edita por celdas (cell y batch) o por fila entera (row, popup y form). */
  readonly porCelda = computed(() => this.modo() === 'cell' || this.modo() === 'batch');
  readonly hayCambios = computed(() => this.cambios().size > 0);
  readonly nuevas = computed(() => [...this.cambios().values()].filter((c) => c.type === 'insert'));
  /** El objeto que edita el formulario de los modos popup y form. */
  readonly datosDeFormulario = computed(() => {
    const clave = this.filaEditando();
    return clave === undefined || this.porCelda() ? null : this.datoVisible(clave);
  });

  constructor(private readonly g: GrillaEditable) {}

  // ---------- Lo que se puede ----------
  puedeAgregar(): boolean {
    return !!this.g.opciones()?.allowAdding();
  }

  puedeActualizar(fila?: any): boolean {
    return this.porFila(this.g.opciones()?.allowUpdating(), fila);
  }

  puedeBorrar(fila?: any): boolean {
    return this.porFila(this.g.opciones()?.allowDeleting(), fila);
  }

  private porFila(v: boolean | ((e: any) => boolean) | undefined, fila?: any): boolean {
    if (typeof v !== 'function') return !!v;
    return fila === undefined || v({ component: this.g.component, row: fila });
  }

  /** Una columna se edita si permite, si tiene de dónde leer y escribir, y si la grilla deja actualizar (o la fila es nueva). */
  editable(col: Columna, clave: any): boolean {
    if (col.type || !col.allowEditing) return false;
    if (!col.dataField && !col.setCellValue) return false;
    if (col.calculateCellValue && !col.setCellValue) return false;
    return this.esNueva(clave) || this.puedeActualizar();
  }

  // ---------- Lo que se ve ----------
  esNueva(clave: any): boolean {
    return clave instanceof ClaveNueva;
  }

  esBorrada(clave: any): boolean {
    return this.cambios().get(clave)?.type === 'remove';
  }

  modificada(clave: any, col: Columna): boolean {
    const c = this.cambios().get(clave);
    return c?.type === 'update' && !!col.dataField && leerCampo(c.data, col.dataField) !== undefined;
  }

  datoVisible(clave: any, original = this.g.original(clave)): any {
    const c = this.cambios().get(clave);
    if (!c) return original;
    if (c.type === 'insert') return c.data;
    return c.type === 'update' ? fusionar(original, c.data) : original;
  }

  editando(clave: any, col?: Columna): boolean {
    if (this.porCelda()) {
      const c = this.celda();
      return !!c && c.clave === clave && (!col || c.col === col.clave);
    }
    return this.modo() === 'row' && this.filaEditando() === clave && (!col || this.editable(col, clave));
  }

  error(clave: any, col: Columna): string | null {
    return this.errores().get(clave)?.get(col.clave) ?? null;
  }

  // ---------- Empezar ----------
  async agregar(): Promise<void> {
    if (!this.puedeAgregar()) return;
    if (!this.porCelda() || this.modo() === 'cell') {
      if (this.hayCambios() && !(await this.guardar())) return;
    }
    const e: InitNewRowEvent = { component: this.g.component, element: this.g.element, data: {} };
    this.g.avisar.initNewRow(e);
    await e.promise;
    const clave = new ClaveNueva();
    this.poner(clave, { type: 'insert', key: clave, data: e.data });
    if (this.porCelda()) {
      const primera = this.g.columnasVisibles().find((c) => this.editable(c, clave));
      this.celda.set(primera ? { clave, col: primera.clave } : null);
    } else this.filaEditando.set(clave);
  }

  async editarFila(clave: any): Promise<void> {
    if (this.filaEditando() === clave) return;
    if (this.filaEditando() !== undefined && this.hayCambios() && !(await this.guardar())) return;
    if (!this.empezar(clave)) return;
    this.filaEditando.set(clave);
  }

  async editarCelda(clave: any, col: Columna): Promise<void> {
    if (!this.editable(col, clave) || this.esBorrada(clave)) return;
    const actual = this.celda();
    if (actual && actual.clave === clave && actual.col === col.clave) return;
    // En modo cell, salir de la celda guarda; una fila nueva, al salir de la fila (para no darla de alta a medias).
    const guardarAntes = this.modo() === 'cell' && !!actual && this.hayCambios() && (actual.clave !== clave || !this.esNueva(actual.clave));
    if (guardarAntes && !(await this.guardar())) return;
    if (!this.esNueva(clave) && !this.empezar(clave, col)) return;
    this.celda.set({ clave, col: col.clave });
  }

  private empezar(clave: any, column?: Columna): boolean {
    const e: EditingStartEvent = {
      component: this.g.component,
      element: this.g.element,
      data: this.datoVisible(clave),
      key: clave,
      column,
      cancel: false,
    };
    this.g.avisar.editingStart(e);
    return !e.cancel;
  }

  // ---------- Cambiar ----------
  /** El valor que escribió el usuario: pasa por `setCellValue` si la columna lo tiene, como en DevExtreme. */
  async fijar(clave: any, col: Columna, valor: any): Promise<void> {
    const nuevo: Record<string, any> = {};
    if (col.setCellValue) await col.setCellValue(nuevo, valor, this.datoVisible(clave));
    else escribir(nuevo, col.dataField!, valor);
    const c = this.cambios().get(clave);
    if (c?.type === 'insert') Object.assign(c.data, fusionar(c.data, nuevo));
    this.poner(clave, c?.type === 'insert' ? { ...c } : { type: 'update', key: clave, data: fusionar(c?.data ?? {}, nuevo) });
    // Como DevExtreme: cada celda que cambia (también las que toca `setCellValue`) se valida en ese momento.
    await this.validarCeldas(
      clave,
      this.g.columnas().filter((x) => x === col || (!!x.dataField && x.dataField.split('.')[0] in nuevo)),
    );
  }

  valor(clave: any, col: Columna): any {
    return valorDe(col, this.datoVisible(clave));
  }

  /** Sale de la celda: en modo cell guarda; en batch el cambio queda pendiente. */
  async cerrarCelda(): Promise<void> {
    const c = this.celda();
    if (!c) return;
    if (this.modo() === 'cell' && !(await this.guardar())) return;
    this.celda.set(null);
  }

  /** Tab y Mayús+Tab: la siguiente celda editable de la fila. */
  async moverCelda(adelante: boolean): Promise<void> {
    const c = this.celda();
    if (!c) return;
    const cols = this.g.columnasVisibles().filter((x) => this.editable(x, c.clave));
    const i = cols.findIndex((x) => x.clave === c.col);
    const siguiente = cols[i + (adelante ? 1 : -1)];
    if (siguiente) this.celda.set({ clave: c.clave, col: siguiente.clave });
    else await this.cerrarCelda();
  }

  async borrar(clave: any): Promise<void> {
    if (!this.puedeBorrar(this.g.original(clave))) return;
    if (this.esNueva(clave)) {
      this.quitarCambio(clave);
      return;
    }
    if (this.modo() === 'batch') {
      this.poner(clave, { type: 'remove', key: clave });
      return;
    }
    const opc = this.g.opciones();
    if (
      (opc?.confirmDelete() ?? true) &&
      !(await this.g.confirmar(opc?.texts()?.['confirmDeleteMessage'] ?? '¿Está seguro de que desea eliminar este registro?'))
    )
      return;
    this.poner(clave, { type: 'remove', key: clave });
    if (!(await this.guardar())) this.quitarCambio(clave);
  }

  recuperar(clave: any): void {
    if (this.esBorrada(clave)) this.quitarCambio(clave);
  }

  // ---------- Validar ----------
  /** Valida las columnas editables de la fila; deja los mensajes en `errores`. Espera las reglas asíncronas. */
  async validarFila(clave: any): Promise<boolean> {
    const cols = this.g.columnas().filter((c) => this.editable(c, clave) || this.esNueva(clave));
    return this.validarCeldas(clave, cols, true);
  }

  /** Valida esas celdas de la fila; `todaLaFila` borra además los mensajes de las demás. */
  private async validarCeldas(clave: any, columnas: Columna[], todaLaFila = false): Promise<boolean> {
    const dato = this.datoVisible(clave);
    const finales = await Promise.all(
      columnas
        .filter((c) => c.validationRules.length)
        .map(async (c) => {
          const r = validarValor(c.validationRules, valorDe(c, dato), { data: dato, column: c }, c.caption);
          return [c.clave, r.complete ? await r.complete : r] as const;
        }),
    );
    const fila = new Map(todaLaFila ? [] : this.errores().get(clave));
    for (const [k, r] of finales) {
      if (r.isValid) fila.delete(k);
      else fila.set(k, r.brokenRule?.message ?? '');
    }
    const todos = new Map(this.errores());
    if (fila.size) todos.set(clave, fila);
    else todos.delete(clave);
    this.errores.set(todos);
    return finales.every(([, r]) => r.isValid);
  }

  // ---------- Guardar y cancelar ----------
  /** Guarda todo lo pendiente; devuelve false si algo no pasó (validación, `e.cancel`, error del store) y queda en edición. */
  async guardar(): Promise<boolean> {
    if (this.guardando()) return false;
    const pendientes = [...this.cambios().values()];
    if (!pendientes.length) {
      this.terminar();
      return true;
    }
    const validas = await Promise.all(pendientes.filter((c) => c.type !== 'remove').map((c) => this.validarFila(c.key)));
    if (validas.includes(false)) return false;

    this.guardando.set(true);
    try {
      const saving: SavingEvent = {
        component: this.g.component,
        element: this.g.element,
        changes: pendientes.map((c) => ({ ...c, data: c.data })),
        cancel: false,
      };
      this.g.avisar.saving(saving);
      await saving.promise;
      if (saving.cancel) return false;
      for (const c of saving.changes) if (!(await this.aplicar(c))) return false;
      this.g.avisar.saved({ component: this.g.component, element: this.g.element, changes: saving.changes });
      this.terminar();
      await this.g.recargar();
      return true;
    } finally {
      this.guardando.set(false);
    }
  }

  private async aplicar(c: CambioDeGrilla): Promise<boolean> {
    const base = { component: this.g.component, element: this.g.element };
    if (c.type === 'insert') {
      const e: RowInsertingEvent = { ...base, data: c.data, cancel: false };
      this.g.avisar.rowInserting(e);
      if (await cancelado(e.cancel)) return false;
      await this.g.insertar(e.data);
      this.quitarCambio(c.key);
      this.g.avisar.rowInserted({ ...base, data: e.data, key: this.g.claveDe(e.data) });
      return true;
    }
    const original = this.g.original(c.key);
    if (c.type === 'update') {
      const e: RowUpdatingEvent = { ...base, oldData: original, newData: { ...c.data }, key: c.key, cancel: false };
      this.g.avisar.rowUpdating(e);
      if (await cancelado(e.cancel)) return false;
      await this.g.actualizar(c.key, e.newData, original);
      this.quitarCambio(c.key);
      this.g.avisar.rowUpdated({ ...base, data: fusionar(original, e.newData), key: c.key });
      return true;
    }
    const e: RowRemovingEvent = { ...base, data: original, key: c.key, cancel: false };
    this.g.avisar.rowRemoving(e);
    if (await cancelado(e.cancel)) return false;
    await this.g.quitar(c.key, original);
    this.quitarCambio(c.key);
    this.g.avisar.rowRemoved({ ...base, data: original, key: c.key });
    return true;
  }

  cancelar(): void {
    const changes = [...this.cambios().values()];
    const e: EditCancelingEvent = { component: this.g.component, element: this.g.element, changes, cancel: false };
    this.g.avisar.editCanceling(e);
    if (e.cancel) return;
    this.cambios.set(new Map());
    this.terminar();
    this.g.avisar.editCanceled({ component: this.g.component, element: this.g.element, changes });
  }

  private terminar(): void {
    this.filaEditando.set(undefined);
    this.celda.set(null);
    this.errores.set(new Map());
  }

  private poner(clave: any, c: CambioDeGrilla): void {
    const m = new Map(this.cambios());
    m.set(clave, c);
    this.cambios.set(m);
  }

  private quitarCambio(clave: any): void {
    const m = new Map(this.cambios());
    m.delete(clave);
    this.cambios.set(m);
  }
}
