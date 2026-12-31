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
import { Expr, FuenteDeLista } from '../datos/fuente-de-lista';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { JicIcono } from '../nucleo/icono';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { CustomItemCreatingEvent, SelectionChangedEvent } from '../select-box/select-box';

/** Varios valores como etiquetas, con la misma fuente de datos y búsqueda que jic-select-box. */
@Component({
  selector: 'jic-tag-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicTagBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  styles: [
    ESTILOS_CAMPO,
    ESTILOS_DESPLEGABLE,
    `
      .caja {
        flex-wrap: wrap;
        gap: 4px;
        padding: 3px 4px;
        cursor: text;
      }
      .etiquetas {
        display: contents;
      }
      .etiqueta-valor {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        max-inline-size: 100%;
        block-size: calc(var(--jic-alto) - 10px);
        padding-inline: 8px 2px;
        border-radius: 999px;
        background: var(--jic-seleccion);
        color: var(--jic-acento);
        font-size: var(--jic-tam-chico);
        font-weight: 700;
      }
      .etiqueta-valor span {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .etiqueta-valor button {
        display: grid;
        place-items: center;
        inline-size: 18px;
        block-size: 18px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
      .etiqueta-valor button:hover {
        background: color-mix(in srgb, var(--jic-acento) 18%, transparent);
      }
      input {
        flex: 1 1 60px;
        min-inline-size: 60px;
        block-size: calc(var(--jic-alto) - 8px);
      }
      .marca {
        display: inline-grid;
        place-items: center;
        inline-size: 16px;
        block-size: 16px;
        border: 1.5px solid color-mix(in srgb, var(--jic-texto) 45%, var(--jic-borde));
        border-radius: var(--jic-radio);
        flex: none;
        color: var(--jic-texto-sobre-acento);
      }
      .elegido .marca {
        background: var(--jic-acento);
        border-color: var(--jic-acento);
      }
      .desplegable .item.elegido {
        font-weight: 400;
        color: inherit;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
        padding: 6px 10px;
        border-block-start: 1px solid var(--jic-borde);
      }
      .accion {
        block-size: var(--jic-alto);
        padding: 0 12px;
        border: 0;
        border-radius: var(--jic-radio);
        background: transparent;
        color: var(--jic-texto);
        font: 700 var(--jic-tam) var(--jic-fuente);
        cursor: pointer;
      }
      .accion.principal {
        background: var(--jic-acento);
        color: var(--jic-texto-sobre-acento);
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
        (pointerdown)="tocarCampo($event)"
      >
        @for (item of elegidos(); track $index) {
          <span class="etiqueta-valor">
            <span>{{ fuente.textoDe(item) }}</span>
            @if (!readOnly() && !disabled()) {
              <button
                type="button"
                tabindex="-1"
                [attr.aria-label]="'Quitar ' + fuente.textoDe(item)"
                (pointerdown)="$event.stopPropagation()"
                (click)="quitar(item, $event)"
              >
                <jic-icono nombre="cross-small" />
              </button>
            }
          </span>
        }
        <input
          #campo
          [id]="idCampo()"
          role="combobox"
          autocomplete="off"
          [attr.aria-expanded]="desplegable.abierto()"
          [value]="texto()"
          [placeholder]="elegidos().length ? '' : placeholderVisible()"
          [readOnly]="readOnly() || !(searchEnabled() || acceptCustomValue())"
          [disabled]="disabled()"
          (input)="escribir($event)"
          (keydown)="teclado($event)"
          (focus)="entrar($event)"
          (blur)="alSalir($event)"
        />
        @if (etiquetaDentro()) {
          <label class="etiqueta arriba" [for]="idCampo()">{{ label() }}</label>
        }
        @if (borrable()) {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            aria-label="Borrar todo"
            (pointerdown)="$event.stopPropagation()"
            (click)="fijar([], $event)"
          >
            <jic-icono nombre="close" />
          </button>
        }
        @if (showDropDownButton() && !readOnly()) {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            aria-label="Abrir lista"
            (pointerdown)="$event.preventDefault(); $event.stopPropagation()"
            (click)="alternar()"
          >
            <jic-icono nombre="angle-small-down" />
          </button>
        }
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>

    <ng-template #panel>
      @if (desplegable.abierto()) {
        <div
          class="desplegable ajustable"
          [class.arriba]="desplegable.posicion().arriba"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          [style.min-width.px]="desplegable.posicion().width"
          [style.max-width.px]="desplegable.posicion().anchoMaximo"
          [style.max-height.px]="desplegable.posicion().maxHeight"
          (pointerdown)="$event.preventDefault()"
        >
          <div class="lista jic-desplazable" role="listbox" aria-multiselectable="true" (scroll)="desplazar($event)">
            @for (item of fuente.items(); track $index) {
              <div
                class="item"
                role="option"
                [class.resaltado]="$index === resaltado()"
                [class.elegido]="estaElegido(item)"
                [attr.aria-selected]="estaElegido(item)"
                [attr.title]="fuente.textoDe(item) || null"
                (pointerenter)="resaltado.set($index)"
                (click)="alternarItem(item, $event)"
              >
                @if (showSelectionControls()) {
                  <span class="marca">
                    @if (estaElegido(item)) {
                      <svg
                        viewBox="0 0 16 16"
                        width="12"
                        height="12"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.4"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      >
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                    }
                  </span>
                }
                @if (plantillaItem(); as t) {
                  <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: $index }" />
                } @else {
                  {{ fuente.textoDe(item) }}
                }
              </div>
            } @empty {
              @if (!fuente.cargando()) {
                <div class="vacio">{{ noDataText() }}</div>
              }
            }
          </div>
          @if (applyValueMode() === 'useButtons') {
            <div class="acciones">
              <button type="button" class="accion" (click)="cancelar()">Cancelar</button>
              <button type="button" class="accion principal" (click)="aplicar($event)">Aceptar</button>
            </div>
          } @else {
            <span class="asa" (pointerdown)="desplegable.redimensionar($event)"></span>
          }
        </div>
      }
    </ng-template>
  `,
})
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: los valores elegidos no tienen tipo.
export class JicTagBox<T = any> extends JicEditor<any[]> {
  readonly items = input<T[] | null | undefined>();
  readonly dataSource = input<unknown>();
  readonly valueExpr = input<Expr<T>>();
  readonly displayExpr = input<Expr<T>>();
  readonly searchEnabled = input(false, { transform: booleanAttribute });
  readonly searchExpr = input<Expr<T> | Expr<T>[]>();
  readonly searchMode = input<'contains' | 'startswith'>('contains');
  readonly minSearchLength = input(0);
  readonly searchTimeout = input(500);
  readonly noDataText = input('Sin datos');
  readonly showSelectionControls = input(false, { transform: booleanAttribute });
  readonly applyValueMode = input<'instantly' | 'useButtons'>('instantly');
  readonly acceptCustomValue = input(false, { transform: booleanAttribute });
  readonly showDropDownButton = input(true);
  readonly openOnFieldClick = input(true);
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly maxDisplayedTags = input<number | undefined>();
  readonly onSelectionChanged = output<SelectionChangedEvent<T>>();
  readonly onCustomItemCreating = output<CustomItemCreatingEvent<T>>();

  protected readonly texto = signal('');
  protected readonly resaltado = signal(-1);
  protected readonly elegidos = signal<T[]>([]);
  /** Con useButtons, lo marcado antes de Aceptar. */
  private readonly borrador = signal<unknown[] | null>(null);
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');
  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.caja().nativeElement,
    {},
    () => this.cerrar(),
  );
  protected readonly fuente = new FuenteDeLista<T>({
    fuente: () => this.dataSource() ?? this.items(),
    valueExpr: () => this.valueExpr(),
    displayExpr: () => this.displayExpr(),
    searchExpr: () => this.searchExpr(),
    searchMode: () => this.searchMode(),
    minSearchLength: () => this.minSearchLength(),
    searchTimeout: () => this.searchTimeout(),
    cargarAlCambiar: () => this.desplegable.abierto(),
  });
  private readonly valores = computed(() => this.borrador() ?? this.valor() ?? []);

  constructor() {
    super();
    effect(() => {
      const v = this.valor() ?? [];
      this.fuente.items();
      untracked(
        () =>
          void Promise.all(v.map((x) => this.fuente.itemDe(x))).then((items) => {
            if ((this.valor() ?? []) === v) this.elegidos.set(items.filter((i): i is NonNullable<typeof i> => i != null) as T[]);
          }),
      );
    });
  }

  protected override placeholderPorDefecto(): string {
    return 'Seleccionar...';
  }

  protected override estaVacio(v: unknown[] | null | undefined): boolean {
    return !v?.length;
  }

  protected override iguales(a: unknown[] | null | undefined, b: unknown[] | null | undefined): boolean {
    return (a ?? []).length === (b ?? []).length && (a ?? []).every((x, i) => x === (b ?? [])[i]);
  }

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  open(): void {
    if (this.readOnly() || this.disabled() || this.desplegable.abierto()) return;
    this.desplegable.abrir();
    if (!this.fuente.cargada()) this.fuente.buscar(this.texto(), true);
  }

  close(): void {
    this.cerrar();
  }

  protected cerrar(): void {
    this.desplegable.cerrar();
    this.borrador.set(null);
    if (this.texto()) {
      this.texto.set('');
      this.fuente.buscar('', true);
    }
  }

  protected alternar(): void {
    if (this.desplegable.abierto()) this.cerrar();
    else {
      this.open();
      this.focus();
    }
  }

  protected tocarCampo(event: PointerEvent): void {
    if ((event.target as HTMLElement).closest('button')) return;
    if (event.target !== this.entrada()?.nativeElement) event.preventDefault();
    this.focus();
    if (this.openOnFieldClick()) this.open();
  }

  protected escribir(event: Event): void {
    const t = (event.target as HTMLInputElement).value;
    this.texto.set(t);
    this.resaltado.set(0);
    this.open();
    this.fuente.buscar(t);
  }

  protected teclado(event: KeyboardEvent): void {
    const n = this.fuente.items().length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!this.desplegable.abierto()) return this.open();
      this.resaltado.update((i) => (n ? (i + (event.key === 'ArrowDown' ? 1 : n - 1)) % n : -1));
    } else if (event.key === 'Enter') {
      const item = this.fuente.items()[this.resaltado()];
      // Con valores propios, lo escrito gana salvo que sea justo el ítem resaltado: la lista filtra con demora y su
      // primer ítem podía quitarse en vez de agregar lo que se escribió.
      const propio = this.acceptCustomValue() && !!this.texto() && this.fuente.textoDe(item).toLowerCase() !== this.texto().trim().toLowerCase();
      if (this.desplegable.abierto() && item && !propio) {
        event.preventDefault();
        this.alternarItem(item, event);
      } else if (this.acceptCustomValue() && this.texto()) {
        event.preventDefault();
        void this.crearPropio(event);
      }
    } else if (event.key === 'Backspace' && !this.texto() && this.elegidos().length && !this.readOnly()) {
      this.quitar(this.elegidos().at(-1)!, event);
    } else if (event.key === 'Escape' && this.desplegable.abierto()) {
      event.stopPropagation();
      this.cerrar();
    } else if (event.key === 'Tab') {
      this.cerrar();
    }
  }

  protected alSalir(event: FocusEvent): void {
    if (this.desplegable.panel()?.contains(event.relatedTarget as Node)) return;
    this.cerrar();
    this.salir(event);
  }

  protected desplazar(event: Event): void {
    const el = event.target as HTMLElement;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 40) void this.fuente.siguientePagina();
  }

  protected estaElegido(item: T): boolean {
    return this.valores().includes(this.fuente.valorDe(item));
  }

  protected alternarItem(item: T, event: Event): void {
    const v = this.fuente.valorDe(item);
    const actuales = this.valores();
    const nuevos = actuales.includes(v) ? actuales.filter((x) => x !== v) : [...actuales, v];
    if (this.applyValueMode() === 'useButtons') this.borrador.set(nuevos);
    else this.fijar(nuevos, event);
  }

  protected quitar(item: T, event: Event): void {
    const v = this.fuente.valorDe(item);
    this.fijar(
      (this.valor() ?? []).filter((x) => x !== v),
      event,
    );
  }

  protected aplicar(event: Event): void {
    const b = this.borrador();
    if (b) this.fijar(b, event);
    this.cerrar();
  }

  protected cancelar(): void {
    this.cerrar();
  }

  protected fijar(valores: unknown[], event?: Event): void {
    const antes = new Set(this.valor() ?? []);
    const despues = new Set(valores);
    const items = [...this.fuente.items(), ...this.elegidos()];
    const de = (v: unknown) => items.find((i) => this.fuente.valorDe(i) === v);
    this.fijarValor(valores, event);
    this.onSelectionChanged.emit({
      component: this,
      element: this.elemento,
      selectedItem: null,
      addedItems: valores
        .filter((v) => !antes.has(v))
        .map(de)
        .filter((i): i is T => i !== undefined),
      removedItems: [...antes]
        .filter((v) => !despues.has(v))
        .map(de)
        .filter((i): i is T => i !== undefined),
    });
  }

  private async crearPropio(event: Event): Promise<void> {
    const text = this.texto();
    const e: CustomItemCreatingEvent<T> = { component: this, element: this.elemento, text };
    this.onCustomItemCreating.emit(e);
    const item = (await e.customItem) ?? (this.valueExpr() ? null : (text as unknown as T));
    if (item == null) return;
    this.fuente.recordar(item);
    this.texto.set('');
    this.fijar([...(this.valor() ?? []), this.fuente.valorDe(item)], event);
  }
}

export const JicTagBoxModule = [JicTagBox, JicTemplate] as const;
