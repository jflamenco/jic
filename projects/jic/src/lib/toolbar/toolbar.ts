import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicButton } from '../button/button';
import { JicApariencia, JicAparienciaNombre, TOKENS_SOBRE_MARCA, aparienciaEfectiva } from '../nucleo/apariencia';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { enfocables, moverFoco } from '../nucleo/capa';
import { JicIcono } from '../nucleo/icono';
import { ItemDeBarra, JicItem } from '../nucleo/item';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { JicWidget } from './widget';

type Lado = 'before' | 'center' | 'after';

/**
 * Barra de acciones con ítems a la izquierda, al centro y a la derecha. Los de `locateInMenu="auto"` pasan al menú ⋮ cuando
 * no caben, empezando por el último, y vuelven cuando hay espacio; el centro se acorta antes de mandar algo al menú.
 * Con las flechas se recorre la barra. `principal` la vuelve la barra de la app, con la apariencia elegida.
 */
@Component({
  selector: 'jic-toolbar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicButton, JicIcono, JicWidget],
  host: {
    role: 'toolbar',
    '[class]': 'clases()',
    '[style.display]': 'visible() ? null : "none"',
    '[style.padding-inline-start]': 'corrimiento()?.inicio',
    '[style.padding-inline-end]': 'corrimiento()?.fin',
    '(keydown)': 'teclado($event)',
  },
  styles: [
    ESTILOS_DESPLEGABLE,
    `
      :host {
        display: block;
        min-inline-size: 0;
        color: var(--jic-texto);
        font: var(--jic-tam) / 1.43 var(--jic-fuente);
      }
      .fila {
        display: flex;
        align-items: center;
        gap: var(--jic-espacio);
        min-block-size: calc(var(--jic-alto) + 4px);
        /* Sólo a lo ancho: la etiqueta de un editor va sobre su borde y se cortaba arriba. */
        overflow-x: clip;
      }
      .separador {
        align-self: stretch;
        inline-size: 1px;
        margin-block: 6px;
        background: var(--jic-borde);
      }
      .lado {
        display: flex;
        align-items: center;
        gap: var(--jic-espacio);
        flex: none;
      }
      .centro {
        flex: 1 1 auto;
        justify-content: center;
        min-inline-size: 0;
        overflow-x: clip;
      }
      .despues {
        margin-inline-start: auto;
      }
      .item {
        display: flex;
        align-items: center;
        flex: none;
        min-inline-size: 0;
      }
      .centro .item {
        flex: 0 1 auto;
        overflow-x: clip;
      }
      .item:empty {
        display: none;
      }

      /* La barra principal y sus tres apariencias. Las clases llevan el prefijo jic- para que ninguna regla de la app las alcance. */
      :host(.jic-principal) {
        position: relative;
        z-index: 2;
        padding-inline: 12px;
        transition:
          background var(--jic-transicion),
          box-shadow var(--jic-transicion);
      }
      :host(.jic-principal) .fila {
        min-block-size: calc(var(--jic-alto) + 24px);
      }
      :host(.jic-principal.jic-marca) {
        ${TOKENS_SOBRE_MARCA}
        background:
          linear-gradient(115deg, color-mix(in srgb, #fff 10%, transparent), transparent 55%),
          var(--jic-marca);
        box-shadow: 0 2px 12px color-mix(in srgb, var(--jic-marca) 40%, transparent);
      }
      :host(.jic-principal.jic-flotante) {
        margin: 8px 8px 0;
        border: 1px solid color-mix(in srgb, var(--jic-borde) 70%, transparent);
        border-radius: calc(var(--jic-radio) * 3);
        background: color-mix(in srgb, var(--jic-fondo) 86%, transparent);
        backdrop-filter: blur(14px) saturate(1.4);
        box-shadow:
          0 8px 28px color-mix(in srgb, #000 9%, transparent),
          0 1px 3px color-mix(in srgb, #000 6%, transparent);
      }
      :host(.jic-principal.jic-riel) {
        background: var(--jic-fondo-pagina);
        border-block-end: 1px solid var(--jic-borde);
      }
      :host(.jic-principal.jic-riel) .fila {
        min-block-size: calc(var(--jic-alto) + 16px);
      }
      /* lateral: transparente sobre la página, corrida lo que ocupa el menú (que le pasa por encima). */
      :host(.jic-principal.jic-lateral) {
        background: transparent;
        transition: padding 250ms cubic-bezier(0.2, 0, 0, 1);
      }

      .desplegable .item-menu {
        display: flex;
        align-items: center;
        gap: 10px;
        min-block-size: var(--jic-alto);
        padding: 4px var(--jic-relleno-x);
        white-space: nowrap;
      }
      .desplegable .item-menu.boton {
        cursor: pointer;
      }
      .desplegable .item-menu.boton:hover,
      .desplegable .item-menu.boton:focus-visible {
        outline: none;
        background: var(--jic-hover);
      }
      .desplegable .item-menu.deshabilitado {
        opacity: 0.45;
        pointer-events: none;
      }
      .desplegable .item-menu jic-icono {
        color: var(--jic-texto-secundario);
        font-size: calc(var(--jic-tam) + 2px);
      }
    `,
  ],
  template: `
    <div class="fila" #fila>
      @for (lado of lados; track lado) {
        <div class="lado" [class.antes]="lado === 'before'" [class.centro]="lado === 'center'" [class.despues]="lado === 'after'">
          @for (item of enFila(lado); track item) {
            <div class="item" [class]="item.cssClass() ?? ''" [attr.data-item]="indice(item)">
              <ng-container *ngTemplateOutlet="pintar; context: { $implicit: item }" />
            </div>
          }
          @if (lado === 'after' && enMenu().length) {
            <jic-button
              #botonMenu
              class="boton-menu"
              icon="overflow"
              stylingMode="text"
              hint="Más opciones"
              [attr.aria-haspopup]="'menu'"
              [attr.aria-expanded]="desplegable.abierto()"
              (onClick)="alternarMenu()"
            />
          }
        </div>
      }
    </div>

    <ng-template #pintar let-item>
      @if (item.itemType?.() === 'separator') {
        <span class="separador" role="separator"></span>
      } @else if (item.plantilla(); as p) {
        <ng-container *ngTemplateOutlet="p.plantilla; context: { $implicit: item.options() ?? {} }" />
      } @else if (plantillaDe(item.template()); as t) {
        <ng-container *ngTemplateOutlet="t; context: { $implicit: item.options() ?? {} }" />
      } @else if (item.widget()) {
        <ng-container [jicWidget]="item.widget()" [jicWidgetOptions]="opcionesEnFila(item)" />
      } @else if (item.text()) {
        <span>{{ item.text() }}</span>
      } @else {
        <ng-container *ngTemplateOutlet="item.contenido()" />
      }
    </ng-template>

    <ng-template #panel>
      @if (desplegable.abierto()) {
        <div
          class="desplegable jic-menu-barra"
          role="menu"
          [class.arriba]="desplegable.posicion().arriba"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          [style.min-width.px]="desplegable.posicion().width"
          [style.max-height.px]="desplegable.posicion().maxHeight"
          (keydown)="tecladoMenu($event)"
        >
          <div class="lista jic-desplazable">
            @for (item of enMenu(); track item) {
              @if (plantillaDe(item.menuItemTemplate()); as t) {
                <div class="item-menu"><ng-container *ngTemplateOutlet="t; context: { $implicit: item.options() ?? {} }" /></div>
              } @else if (esBoton(item)) {
                <div
                  class="item-menu boton"
                  role="menuitem"
                  tabindex="-1"
                  [class.deshabilitado]="item.disabled() || item.options()?.disabled"
                  (click)="tocarEnMenu(item, $event)"
                  (keydown.enter)="tocarEnMenu(item, $event)"
                >
                  @if (item.options()?.icon) {
                    <jic-icono [nombre]="item.options().icon" />
                  }
                  {{ item.options()?.text || item.options()?.hint || item.text() }}
                </div>
              } @else {
                <div class="item-menu"><ng-container *ngTemplateOutlet="pintar; context: { $implicit: item }" /></div>
              }
            }
          </div>
        </div>
      }
    </ng-template>
  `,
})
export class JicToolbar {
  readonly visible = input(true);
  readonly disabled = input(false, { transform: booleanAttribute });
  /** La barra de la app: toma la apariencia (`marca`, `flotante`, `riel`, `lateral`). Las barras de una pantalla no la llevan. */
  readonly principal = input(false, { transform: booleanAttribute });
  readonly apariencia = input<JicAparienciaNombre | undefined>();
  /** Las entradas, si las arma el control dueño (la grilla); si no, los `jici-item` de adentro. */
  readonly elementos = input<readonly ItemDeBarra[] | undefined>();
  private readonly hijos = contentChildren(JicItem);
  readonly items = computed<readonly ItemDeBarra[]>(() => this.elementos() ?? this.hijos());

  protected readonly lados: readonly Lado[] = ['before', 'center', 'after'];
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly fila = viewChild.required<ElementRef<HTMLElement>>('fila');
  private readonly botonMenu = viewChild<JicButton>('botonMenu');
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');
  private readonly aparienciaActual = aparienciaEfectiva(this.apariencia);
  /** Los `auto` que no cupieron. */
  private readonly desbordados = signal<ReadonlySet<ItemDeBarra>>(new Set());
  private readonly anchos = new WeakMap<ItemDeBarra, number>();

  protected readonly clases = computed(() => (this.principal() ? `jic-principal jic-${this.aparienciaActual()}` : ''));
  private readonly reserva = inject(JicApariencia).reservaDelMenu;
  protected readonly corrimiento = computed(() => {
    if (!this.principal() || this.aparienciaActual() !== 'lateral') return null;
    const { inicio, fin } = this.reserva();
    return { inicio: `${inicio + 12}px`, fin: `${fin + 12}px` };
  });
  private readonly visibles = computed(() => this.items().filter((i) => i.visible()));
  protected readonly enMenu = computed(() => this.visibles().filter((i) => i.locateInMenu() === 'always' || this.desbordados().has(i)));
  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.botonMenu()?.element() ?? this.elemento,
    { ancho: () => 220 },
  );

  constructor() {
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.acomodar());
    observador?.observe(this.elemento);
    inject(DestroyRef).onDestroy(() => observador?.disconnect());
    // También cuando un ítem aparece, se oculta o cambia de ancho.
    afterRenderEffect(() => this.acomodar());
  }

  get instance(): this {
    return this;
  }

  protected enFila(lado: Lado): ItemDeBarra[] {
    const menu = new Set(this.enMenu());
    return this.visibles().filter(
      (i) => !menu.has(i) && (i.location() === lado || (lado === 'center' && !this.lados.includes(i.location() as Lado))),
    );
  }

  protected indice(item: ItemDeBarra): number {
    return this.items().indexOf(item);
  }

  protected plantillaDe(nombre: string | TemplateRef<unknown> | undefined): TemplateRef<unknown> | null {
    return plantillaPorNombre(this.plantillas(), nombre);
  }

  protected esBoton(item: ItemDeBarra): boolean {
    return /^(dx|jic)Button$/.test(item.widget() ?? '');
  }

  /** `showText: 'inMenu'` deja el botón sólo con ícono en la fila. `disabled` del ítem o de la barra gana. */
  protected opcionesEnFila(item: ItemDeBarra): Record<string, unknown> {
    const o = { ...(item.options() ?? {}) };
    if (item.showText() === 'inMenu' && o['icon']) o['text'] = '';
    if (item.disabled() || this.disabled()) o['disabled'] = true;
    return o;
  }

  protected alternarMenu(): void {
    if (this.desplegable.abierto()) return this.desplegable.cerrar();
    this.desplegable.abrir();
    requestAnimationFrame(() => this.desplegable.panel()?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
  }

  protected tocarEnMenu(item: ItemDeBarra, event: Event): void {
    this.desplegable.cerrar();
    item.options()?.onClick?.({ component: null, element: this.elemento, event, itemData: item.options() });
  }

  /** Flechas, Inicio y Fin recorren lo enfocable de la fila; Tab entra y sale de la barra como de un solo control. */
  protected teclado(e: KeyboardEvent): void {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const destino = moverFoco(enfocables(this.fila().nativeElement), e.key, ['ArrowLeft', 'ArrowRight']);
    if (!destino || (e.target as HTMLElement).matches('input, textarea')) return;
    e.preventDefault();
    destino.focus();
  }

  protected tecladoMenu(e: KeyboardEvent): void {
    const panel = this.desplegable.panel();
    if (e.key === 'Escape') {
      this.desplegable.cerrar();
      this.botonMenu()?.element().querySelector('button')?.focus();
      return;
    }
    const destino =
      panel && moverFoco(Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]')), e.key, ['ArrowUp', 'ArrowDown']);
    if (!destino) return;
    e.preventDefault();
    destino.focus();
  }

  /** Mide lo que hay en la fila y manda al menú los `auto` que no caben, del último al primero. */
  private acomodar(): void {
    const fila = this.fila().nativeElement;
    for (const el of Array.from(fila.querySelectorAll<HTMLElement>('[data-item]'))) {
      const item = this.items()[Number(el.dataset['item'])];
      if (item) this.anchos.set(item, el.getBoundingClientRect().width);
    }
    const hueco = parseFloat(getComputedStyle(fila).columnGap) || 0;
    const fijos = this.visibles().filter((i) => i.locateInMenu() !== 'always');
    const ancho = (i: ItemDeBarra) => (this.anchos.get(i) ?? 0) + hueco;
    // El centro cede hasta 120 px antes de que algo pase al menú.
    const centro = (i: ItemDeBarra) => i.location() !== 'before' && i.location() !== 'after';
    const anchoCentro = Math.min(
      120,
      fijos.filter(centro).reduce((s, i) => s + ancho(i), 0),
    );
    let necesario = fijos.filter((i) => !centro(i)).reduce((s, i) => s + ancho(i), 0) + anchoCentro;
    const botonMenu = (this.botonMenu()?.element().getBoundingClientRect().width || 32) + hueco;
    const hayFijosEnMenu = this.visibles().length !== fijos.length;
    if (hayFijosEnMenu) necesario += botonMenu;
    const disponible = fila.clientWidth;
    const fuera = new Set<ItemDeBarra>();
    for (const i of [...fijos].reverse()) {
      if (necesario <= disponible) break;
      if (i.locateInMenu() !== 'auto') continue;
      if (!fuera.size && !hayFijosEnMenu) necesario += botonMenu;
      fuera.add(i);
      necesario -= centro(i) ? 0 : ancho(i);
    }
    const antes = this.desbordados();
    if (fuera.size !== antes.size || [...fuera].some((i) => !antes.has(i))) this.desbordados.set(fuera);
  }
}

export const JicToolbarModule = [JicToolbar, JicItem, JicTemplate] as const;
