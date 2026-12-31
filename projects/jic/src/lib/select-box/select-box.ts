import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  input,
  output,
  signal,
  untracked,
  viewChild,
  forwardRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicButton } from '../button/button';
import { Expr, FuenteDeLista } from '../datos/fuente-de-lista';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { JicIcono } from '../nucleo/icono';
import { Medida } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { ToolbarButtonOptions } from '../popup/popup';

/** Un botón del campo, como en `[buttons]` de DevExtreme: 'clear', 'dropDown' o uno propio. */
export type BotonDeCampo =
  | 'clear'
  | 'dropDown'
  | { name?: string; location?: 'before' | 'after'; options?: ToolbarButtonOptions & { elementAttr?: Record<string, string> } };

export interface SelectionChangedEvent<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- igual que DevExtreme.
  component: any;
  element: HTMLElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme lo tipa any y HSCloud lo asigna a su tipo.
  selectedItem: any;
  addedItems: T[];
  removedItems: T[];
}

export interface CustomItemCreatingEvent<T> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- igual que DevExtreme.
  component: any;
  element: HTMLElement;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: el ítem nuevo, o una promesa de él.
  customItem?: any;
}

interface Fila<T> {
  grupo?: string;
  item?: T;
  indice: number;
}

@Component({
  selector: 'jic-select-box, jic-lookup, jic-autocomplete',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicSelectBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono, JicButton],
  styles: [
    ESTILOS_CAMPO,
    ESTILOS_DESPLEGABLE,
    `
      .caja {
        cursor: pointer;
      }
      input {
        cursor: inherit;
        text-overflow: ellipsis;
      }
      .flecha {
        transition: transform var(--jic-transicion);
      }
      .abierta .flecha {
        transform: rotate(180deg);
      }
      .campo-propio {
        flex: 1;
        min-inline-size: 0;
        display: flex;
        align-items: center;
        padding-inline: calc(var(--jic-relleno-x) - 2px);
      }
    `,
  ],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div
        #caja
        class="caja"
        [attr.data-modo]="stylingMode()"
        [class.foco]="enfocado()"
        [class.invalido]="invalido()"
        [class.abierta]="desplegable.abierto()"
        (pointerdown)="tocarCampo($event)"
      >
        @for (b of botonesAntes(); track $index) {
          <ng-container *ngTemplateOutlet="botonPropio; context: { $implicit: b }" />
        }
        @if (plantillaCampo(); as t) {
          <div class="campo-propio"><ng-container *ngTemplateOutlet="t; context: { $implicit: elegido() }" /></div>
        } @else {
          <input
            #campo
            [id]="idCampo()"
            role="combobox"
            autocomplete="off"
            [attr.aria-expanded]="desplegable.abierto()"
            [attr.aria-controls]="idLista"
            [attr.aria-activedescendant]="resaltado() >= 0 ? idLista + '-' + resaltado() : null"
            [attr.aria-invalid]="invalido() || null"
            [value]="textoVisible()"
            [attr.title]="textoVisible() || null"
            [placeholder]="placeholderVisible()"
            [readOnly]="readOnly() || !buscable()"
            [disabled]="disabled()"
            (input)="escribir($event)"
            (keydown)="teclado($event)"
            (focus)="entrar($event)"
            (blur)="alSalir($event)"
          />
        }
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
        @if (cargandoValor()) {
          <span class="prefijo"><jic-icono nombre="spinner" /></span>
        }
        @for (b of botonesDespues(); track $index) {
          @if (b === 'clear') {
            @if (borrable()) {
              <button
                type="button"
                class="boton-campo"
                tabindex="-1"
                aria-label="Borrar"
                (pointerdown)="$event.stopPropagation()"
                (click)="elegir(null, $event)"
              >
                <jic-icono nombre="close" />
              </button>
            }
          } @else if (b === 'dropDown') {
            @if (showDropDownButton() && !esAuto && !readOnly()) {
              <button
                type="button"
                class="boton-campo flecha"
                tabindex="-1"
                aria-label="Abrir lista"
                (pointerdown)="$event.preventDefault()"
                (click)="alternar()"
              >
                <jic-icono nombre="angle-small-down" />
              </button>
            }
          } @else {
            <ng-container *ngTemplateOutlet="botonPropio; context: { $implicit: b }" />
          }
        }
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>

    <ng-template #botonPropio let-b>
      <span class="boton-propio" (pointerdown)="$event.stopPropagation()">
        <jic-button
          [icon]="b.options?.icon ?? ''"
          [text]="b.options?.text ?? ''"
          [hint]="b.options?.hint"
          [stylingMode]="$any(b.options?.stylingMode) ?? 'text'"
          [disabled]="!!b.options?.disabled"
          (onClick)="b.options?.onClick?.($event)"
        />
      </span>
    </ng-template>

    <ng-template #panel>
      @if (desplegable.abierto()) {
        <div
          class="desplegable ajustable"
          [class.arriba]="desplegable.posicion().arriba"
          [class]="dropDownOptions()?.wrapperAttr?.class ?? ''"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          [style.min-width.px]="desplegable.posicion().width"
          [style.max-width.px]="desplegable.posicion().anchoMaximo"
          [style.max-height.px]="desplegable.posicion().maxHeight"
          (pointerdown)="$event.preventDefault()"
        >
          <div class="lista jic-desplazable" role="listbox" [id]="idLista" (scroll)="desplazar($event)">
            @for (f of filas(); track f.indice) {
              @if (f.grupo !== undefined) {
                <div class="grupo">{{ f.grupo }}</div>
              } @else {
                <div
                  class="item"
                  role="option"
                  [id]="idLista + '-' + f.indice"
                  [attr.title]="fuente.textoDe(f.item) || null"
                  [class.resaltado]="f.indice === resaltado()"
                  [class.elegido]="esElegido(f.item)"
                  [attr.aria-selected]="esElegido(f.item)"
                  (pointerenter)="resaltado.set(f.indice)"
                  (click)="elegir(f.item!, $event)"
                >
                  @if (plantillaItem(); as t) {
                    <ng-container *ngTemplateOutlet="t; context: { $implicit: f.item, index: f.indice }" />
                  } @else {
                    {{ fuente.textoDe(f.item) }}
                  }
                </div>
              }
            } @empty {
              @if (!fuente.cargando()) {
                <div class="vacio">{{ textoVacio() }}</div>
              }
            }
            @if (fuente.cargando()) {
              <div class="mas"><jic-icono nombre="spinner" /></div>
            }
          </div>
          <span class="asa" (pointerdown)="desplegable.redimensionar($event)"></span>
        </div>
      }
    </ng-template>
  `,
})
export class JicSelectBox<T = any> extends JicEditor<any> {
  readonly items = input<T[] | null | undefined>();
  readonly dataSource = input<unknown>();
  readonly valueExpr = input<Expr<T>>();
  readonly displayExpr = input<Expr<T>>();
  /** Sin valor: no en el combo, sí en `jic-lookup` (como `dx-lookup`). */
  readonly searchEnabled = input(undefined, { transform: (v: unknown) => (v === undefined ? undefined : booleanAttribute(v)) });
  protected readonly buscable = computed(() => this.searchEnabled() ?? (this.elemento.localName === 'jic-lookup' || this.esAuto));
  /** `jic-autocomplete` es el combo que sugiere mientras se escribe: su valor es el texto, esté o no en la lista. */
  protected readonly esAuto = this.elemento.localName === 'jic-autocomplete';
  /** De `dx-autocomplete`: cómo filtra y cuántas sugerencias muestra. */
  readonly filterOperation = input<'contains' | 'startswith' | undefined>();
  readonly maxItemCount = input<number | undefined>();
  readonly searchExpr = input<Expr<T> | Expr<T>[]>();
  readonly searchMode = input<'contains' | 'startswith'>('contains');
  readonly minSearchLength = input(0);
  readonly searchTimeout = input(500);
  readonly showDataBeforeSearch = input(true);
  readonly noDataText = input<string>('Sin datos');
  readonly acceptCustomValue = input(false, { transform: booleanAttribute });
  readonly showDropDownButton = input(true);
  readonly grouped = input(false, { transform: booleanAttribute });
  /** Aceptado por compatibilidad: la lista ya se ajusta a su contenido y lo largo sigue en otra línea. */
  readonly wrapItemText = input(false, { transform: booleanAttribute });
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly fieldTemplate = input<string | TemplateRef<unknown> | undefined>();
  readonly buttons = input<BotonDeCampo[] | undefined>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme acepta cualquier opción de popup aquí; se usan width, maxHeight y wrapperAttr.
  readonly dropDownOptions = input<any>();
  readonly openOnFieldClick = input(true);
  /** Aceptado por compatibilidad: la lista se crea al abrir. */
  readonly deferRendering = input(true);
  readonly onSelectionChanged = output<SelectionChangedEvent<T>>();
  readonly onCustomItemCreating = output<CustomItemCreatingEvent<T>>();
  readonly onOpened = output<{ component: unknown; element: HTMLElement }>();
  readonly onClosed = output<{ component: unknown; element: HTMLElement }>();

  protected readonly idLista = `${this.idCampo()}-lista`;
  protected readonly texto = signal<string | null>(null);
  protected readonly resaltado = signal(-1);
  protected readonly elegido = signal<T | null>(null);
  protected readonly cargandoValor = signal(false);

  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  protected readonly plantillaCampo = computed(() => plantillaPorNombre(this.plantillas(), this.fieldTemplate()));
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');

  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.caja().nativeElement,
    {
      ancho: () => this.dropDownOptions()?.width as number | string | undefined,
      altoMaximo: () => this.dropDownOptions()?.maxHeight ?? 320,
    },
    () => this.close(),
  );

  protected readonly fuente = new FuenteDeLista<T>({
    fuente: () => this.dataSource() ?? this.items(),
    valueExpr: () => this.valueExpr(),
    displayExpr: () => this.displayExpr(),
    searchExpr: () => this.searchExpr(),
    searchMode: () => this.filterOperation() ?? this.searchMode(),
    minSearchLength: () => this.minSearchLength(),
    searchTimeout: () => this.searchTimeout(),
    cargarAlCambiar: () => this.desplegable.abierto(),
  });

  /** Ítems y encabezados de grupo en una sola lista plana, con su índice para el teclado. */
  protected readonly filas = computed<Fila<T>[]>(() => {
    const todos = this.fuente.items();
    const items = this.maxItemCount() ? todos.slice(0, this.maxItemCount()) : todos;
    if (!this.grouped()) return items.map((item, indice) => ({ item, indice }));
    const filas: Fila<T>[] = [];
    let i = 0;
    const filtro = this.texto()?.trim().toLowerCase();
    for (const g of items as unknown as { key: string; items: T[] }[]) {
      const hijos = filtro ? g.items.filter((h) => this.fuente.textoDe(h).toLowerCase().includes(filtro)) : g.items;
      if (!hijos.length) continue;
      filas.push({ grupo: String(g.key), indice: -1 - filas.length });
      for (const item of hijos) filas.push({ item, indice: i++ });
    }
    return filas;
  });
  private readonly opciones = computed(() => this.filas().filter((f) => f.item !== undefined));
  protected readonly textoVisible = computed(
    () => this.texto() ?? (this.esAuto ? String(this.valor() ?? '') : this.fuente.textoDe(this.elegido())),
  );
  protected readonly textoVacio = computed(() =>
    this.texto() && this.minSearchLength() > (this.texto() ?? '').length
      ? `Escriba al menos ${this.minSearchLength()} letras`
      : this.noDataText(),
  );
  protected readonly botonesAntes = computed(() => (this.buttons() ?? []).filter((b) => typeof b === 'object' && b.location === 'before'));
  protected readonly botonesDespues = computed(() => {
    const b = this.buttons();
    if (!b) return ['clear', 'dropDown'] as BotonDeCampo[];
    return b.filter((x) => typeof x !== 'object' || x.location !== 'before');
  });

  constructor() {
    super();
    // El ítem del valor: se busca en lo cargado o se pide (byKey) para mostrar su texto.
    effect(() => {
      const valor = this.valor();
      this.fuente.items();
      untracked(() => void this.resolver(valor));
    });
    // Si la lista cambió (búsqueda, página) el resaltado no puede quedar fuera de ella.
    effect(() => {
      const n = this.opciones().length;
      untracked(() => {
        if (this.resaltado() >= n) this.resaltado.set(n ? 0 : -1);
      });
    });
  }

  protected override placeholderPorDefecto(): string {
    return 'Seleccionar...';
  }

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement ?? this.caja().nativeElement;
  }

  open(): void {
    if (this.readOnly() || this.disabled() || this.desplegable.abierto()) return;
    this.desplegable.abrir();
    const indice = this.opciones().findIndex((f) => this.esElegido(f.item));
    this.resaltado.set(indice);
    if (!this.fuente.cargada() || (this.buscable() && !this.showDataBeforeSearch() && !this.texto())) {
      if (this.showDataBeforeSearch() || this.texto()) this.fuente.buscar(this.texto() ?? '', true);
    }
    this.onOpened.emit({ component: this, element: this.elemento });
    if (indice >= 0) requestAnimationFrame(() => this.mostrarResaltado());
  }

  close(): void {
    if (!this.desplegable.abierto()) return;
    this.desplegable.cerrar();
    this.confirmarTexto();
    this.onClosed.emit({ component: this, element: this.elemento });
  }

  getDataSource() {
    return this.fuente.dataSource();
  }

  protected alternar(): void {
    if (this.desplegable.abierto()) this.close();
    else {
      this.open();
      this.focus();
    }
  }

  protected tocarCampo(event: PointerEvent): void {
    if (this.esAuto || !this.openOnFieldClick() || (event.target as HTMLElement).closest('button')) return;
    if (!this.buscable()) event.preventDefault();
    this.focus();
    if (this.desplegable.abierto() && !this.buscable()) this.close();
    else this.open();
  }

  protected escribir(event: Event): void {
    const t = (event.target as HTMLInputElement).value;
    this.texto.set(t);
    if (this.esAuto && t.trim().length < Math.max(1, this.minSearchLength())) return this.close();
    this.open();
    // En el autocompletar, Enter sin flechas deja lo escrito: ninguna sugerencia queda marcada de entrada.
    this.resaltado.set(this.esAuto ? -1 : 0);
    if (!this.grouped()) this.fuente.buscar(t);
  }

  protected teclado(event: KeyboardEvent): void {
    const n = this.opciones().length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp':
        event.preventDefault();
        if (event.altKey || !this.desplegable.abierto()) return this.open();
        this.resaltado.update((i) => (n ? (i + (event.key === 'ArrowDown' ? 1 : n - 1)) % n : -1));
        this.mostrarResaltado();
        if (event.key === 'ArrowDown' && this.resaltado() >= n - 3) void this.fuente.siguientePagina();
        return;
      case 'Enter': {
        const f = this.opciones()[this.resaltado()];
        if (this.desplegable.abierto() && f) {
          event.preventDefault();
          this.elegir(f.item!, event);
        } else if ((this.acceptCustomValue() || this.esAuto) && this.texto()) {
          event.preventDefault();
          void this.crearPropio(event);
        }
        this.onEnterKey.emit({ component: this, element: this.elemento, event });
        return;
      }
      case 'Escape':
        if (this.desplegable.abierto()) {
          event.stopPropagation();
          this.texto.set(null);
          this.close();
        }
        return;
      case 'Tab':
        this.close();
        return;
    }
  }

  protected alSalir(event: FocusEvent): void {
    // El foco puede ir al panel (desplazar la lista): ahí no se cierra.
    if (this.desplegable.panel()?.contains(event.relatedTarget as Node)) return;
    this.close();
    this.salir(event);
  }

  protected desplazar(event: Event): void {
    const el = event.target as HTMLElement;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) void this.fuente.siguientePagina();
  }

  protected esElegido(item: T | undefined): boolean {
    return item !== undefined && this.valor() != null && this.fuente.valorDe(item) === this.valor();
  }

  protected elegir(item: T | null, event?: Event): void {
    const anterior = this.elegido();
    this.texto.set(null);
    this.elegido.set(item);
    this.fijarValor(item == null ? null : this.fuente.valorDe(item), event);
    if (anterior !== item) {
      this.onSelectionChanged.emit({
        component: this,
        element: this.elemento,
        selectedItem: item,
        addedItems: item == null ? [] : [item],
        removedItems: anterior == null ? [] : [anterior],
      });
    }
    this.desplegable.cerrar();
    if (this.desplegable.abierto() === false && this.searchValueActivo) {
      this.searchValueActivo = false;
      this.fuente.buscar('', true);
    }
  }

  private searchValueActivo = false;

  private async crearPropio(event: Event): Promise<void> {
    const texto = this.texto() ?? '';
    const e: CustomItemCreatingEvent<T> = { component: this, element: this.elemento, text: texto };
    this.onCustomItemCreating.emit(e);
    const item = (await e.customItem) ?? (this.valueExpr() ? null : (texto as unknown as T));
    if (item == null) return;
    this.fuente.recordar(item);
    this.elegir(item, event);
  }

  /** Al cerrar sin elegir, lo tecleado vuelve al texto del valor (o se crea un ítem propio si se aceptan). */
  private confirmarTexto(): void {
    const t = this.texto();
    if (t == null) return;
    if (this.esAuto) {
      this.texto.set(null);
      if (t !== (this.valor() ?? '')) this.fijarValor(t as unknown as T, new Event('change'));
      return;
    }
    if (this.acceptCustomValue() && t && t !== this.fuente.textoDe(this.elegido())) {
      void this.crearPropio(new Event('change'));
      return;
    }
    if (t === '' && this.showClearButton()) this.elegir(null);
    this.texto.set(null);
    if (this.buscable()) this.searchValueActivo = true;
  }

  private mostrarResaltado(): void {
    this.desplegable
      .panel()
      ?.querySelector(`#${CSS.escape(`${this.idLista}-${this.resaltado()}`)}`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }

  private async resolver(valor: unknown): Promise<void> {
    if (valor == null) {
      this.elegido.set(null);
      return;
    }
    const actual = this.elegido();
    if (actual != null && this.fuente.valorDe(actual) === valor) return;
    const enLista = this.fuente.items().find((i) => this.fuente.valorDe(i) === valor);
    if (enLista) {
      this.elegido.set(enLista);
      return;
    }
    this.cargandoValor.set(true);
    try {
      const item = await this.fuente.itemDe(valor);
      if (this.valor() === valor) this.elegido.set(item);
    } finally {
      this.cargandoValor.set(false);
    }
  }
}

export const JicSelectBoxModule = [JicSelectBox, JicTemplate] as const;
/** `dx-lookup` es el mismo combo con búsqueda: en JIC, `jic-lookup` es `jic-select-box` con `searchEnabled` por defecto. */
export const JicLookupModule = [JicSelectBox, JicTemplate] as const;
export const JicAutocompleteModule = [JicSelectBox, JicTemplate] as const;
