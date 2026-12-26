import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicButton, ButtonStylingMode, ButtonType } from '../button/button';
import { leerCampo } from '../datos/consulta';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicIcono } from '../nucleo/icono';
import { Medida, aplicarAtributos } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export interface DropDownItemClickEvent<T> {
  component: JicDropDownButton<T>;
  element: HTMLElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: el ítem llega sin tipo.
  itemData: any;
  event: Event;
}

/** Botón que abre un menú de acciones (o un contenido propio con dropDownContentTemplate). */
@Component({
  selector: 'jic-drop-down-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicButton, JicIcono],
  host: { '[style.display]': 'visible() ? null : "none"' },
  styles: [
    ESTILOS_DESPLEGABLE,
    `
      :host {
        display: inline-flex;
        vertical-align: middle;
      }
      .desplegable .item {
        gap: 10px;
      }
      .desplegable .item.deshabilitado {
        opacity: 0.45;
        pointer-events: none;
      }
      .desplegable .item jic-icono {
        color: var(--jic-texto-secundario);
        font-size: calc(var(--jic-tam) + 2px);
      }
      .desplegable .item.peligro {
        color: var(--jic-peligro);
      }
      .desplegable .item.peligro jic-icono {
        color: inherit;
      }
    `,
  ],
  template: `
    <jic-button
      #boton
      [text]="textoBoton()"
      [icon]="iconoBoton()"
      [type]="type()"
      [stylingMode]="stylingMode()"
      [hint]="hint()"
      [disabled]="disabled()"
      [attr.aria-haspopup]="'menu'"
      [attr.aria-expanded]="desplegable.abierto()"
      (onClick)="alternar()"
    >
      @if (showArrowIcon()) {
        <jic-icono nombre="angle-small-down" />
      }
    </jic-button>
    <ng-template #panel>
      @if (desplegable.abierto()) {
        <div
          class="desplegable"
          [class.arriba]="desplegable.posicion().arriba"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          [style.min-width.px]="desplegable.posicion().width"
          [style.max-height.px]="desplegable.posicion().maxHeight"
          (keydown)="teclado($event)"
        >
          @if (plantillaContenido(); as t) {
            <ng-container *ngTemplateOutlet="t" />
          } @else {
            <div class="lista jic-desplazable" role="menu">
              @for (item of items() ?? []; track $index) {
                <div
                  class="item"
                  role="menuitem"
                  tabindex="-1"
                  [class.resaltado]="$index === resaltado()"
                  [class.deshabilitado]="$any(item)?.disabled"
                  [class.peligro]="$any(item)?.type === 'danger'"
                  [class.elegido]="useSelectMode() && esElegido(item)"
                  (pointerenter)="resaltado.set($index)"
                  (click)="elegir(item, $event)"
                >
                  @if ($any(item)?.icon) {
                    <jic-icono [nombre]="$any(item).icon" />
                  }
                  @if (plantillaItem(); as t) {
                    <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: $index }" />
                  } @else {
                    {{ texto(item) }}
                  }
                </div>
              }
            </div>
          }
        </div>
      }
    </ng-template>
  `,
})
export class JicDropDownButton<T = any> {
  readonly items = input<T[] | null | undefined>();
  readonly displayExpr = input<string | ((item: T) => string) | undefined>('text');
  readonly keyExpr = input<string | undefined>('this');
  readonly text = input('');
  readonly icon = input('');
  readonly type = input<ButtonType>('normal');
  readonly stylingMode = input<ButtonStylingMode>('outlined');
  readonly hint = input<string | undefined>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly visible = input(true);
  readonly showArrowIcon = input(true);
  readonly useSelectMode = input(false);
  readonly selectedItemKey = input<unknown>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- DevExtreme acepta cualquier opción de popup aquí; se usan width, maxHeight y wrapperAttr.
  readonly dropDownOptions = input<any>();
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly dropDownContentTemplate = input<string | TemplateRef<unknown> | undefined>('content');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: atributos sueltos para el elemento raíz.
  readonly elementAttr = input<any>();
  readonly onItemClick = output<DropDownItemClickEvent<T>>();
  readonly onButtonClick = output<{ component: JicDropDownButton<T>; event: Event }>();
  readonly onSelectionChanged = output<{ item: T; previousItem: T | null }>();
  readonly onContentReady = output<{ component: JicDropDownButton<T>; element: HTMLElement }>();

  protected readonly resaltado = signal(-1);
  private readonly elegido = signal<T | null>(null);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  protected readonly plantillaContenido = computed(() => plantillaPorNombre(this.plantillas(), this.dropDownContentTemplate()));
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');
  private readonly boton = viewChild.required(JicButton);
  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.boton().element(),
    { ancho: () => this.dropDownOptions()?.width as number | undefined, altoMaximo: () => this.dropDownOptions()?.maxHeight ?? 360 },
  );
  protected readonly textoBoton = computed(() => (this.useSelectMode() && this.elegido() ? this.texto(this.elegido()!) : this.text()));
  protected readonly iconoBoton = computed(
    () => (this.useSelectMode() && (this.elegido() as { icon?: string } | null)?.icon) || this.icon(),
  );

  constructor() {
    queueMicrotask(() => this.onContentReady.emit({ component: this, element: this.elemento }));
    effect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
  }

  get instance(): this {
    return this;
  }

  open(): void {
    this.desplegable.abrir();
    this.resaltado.set(0);
    requestAnimationFrame(() => this.desplegable.panel()?.querySelector<HTMLElement>('.item')?.focus());
  }

  close(): void {
    this.desplegable.cerrar();
  }

  protected texto(item: T): string {
    const d = this.displayExpr();
    if (typeof item !== 'object' || item === null) return String(item ?? '');
    const v = typeof d === 'function' ? d(item) : leerCampo(item, d ?? 'text');
    return v == null ? '' : String(v);
  }

  protected esElegido(item: T): boolean {
    const k = this.keyExpr();
    const sel = this.selectedItemKey();
    return sel !== undefined ? (k && k !== 'this' ? leerCampo(item, k) : item) === sel : item === this.elegido();
  }

  protected alternar(): void {
    if (this.desplegable.abierto()) this.close();
    else this.open();
  }

  protected elegir(item: T, event: Event): void {
    const anterior = this.elegido();
    this.elegido.set(item);
    this.close();
    this.boton().focus();
    (item as { onClick?: (e: unknown) => void })?.onClick?.({ component: this, itemData: item, event });
    this.onItemClick.emit({ component: this, element: this.elemento, itemData: item, event });
    if (this.useSelectMode() && anterior !== item) this.onSelectionChanged.emit({ item, previousItem: anterior });
  }

  protected teclado(event: KeyboardEvent): void {
    const lista = this.items() ?? [];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.resaltado.update((i) => (i + (event.key === 'ArrowDown' ? 1 : lista.length - 1)) % Math.max(lista.length, 1));
      this.desplegable.panel()?.querySelectorAll<HTMLElement>('.item')[this.resaltado()]?.focus();
    } else if (event.key === 'Enter' && lista[this.resaltado()]) {
      event.preventDefault();
      this.elegir(lista[this.resaltado()], event);
    } else if (event.key === 'Escape') {
      this.close();
      this.boton().focus();
    }
  }
}

export const JicDropDownButtonModule = [JicDropDownButton, JicTemplate] as const;
