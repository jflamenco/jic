import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Capa, enfocables, moverFoco, resolverObjetivo } from '../nucleo/capa';
import { JicIcono } from '../nucleo/icono';

/** Una opción del menú, con la forma de DevExtreme. `onItemClick` en el ítem se llama además del evento del menú. */
export interface ItemDeMenu {
  text?: string;
  icon?: string;
  items?: ItemDeMenu[];
  disabled?: boolean;
  visible?: boolean;
  beginGroup?: boolean;
  selected?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onItemClick?: (e: any) => void;
  [extra: string]: unknown;
}

export interface ContextMenuItemClickEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
  element: HTMLElement;
  itemData: ItemDeMenu;
  event: Event;
}

/**
 * `<dx-context-menu>`: el menú del clic derecho sobre `target` (o el que abre `abrirEn(x, y)`), con submenús al costado,
 * separadores (`beginGroup`) y teclado: flechas, Enter, → abre el submenú, ← y Escape cierran.
 */
@Component({
  selector: 'jic-context-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  host: { style: 'display: none' },
  styles: `
    .menu {
      position: fixed;
      z-index: inherit; /* el turno de la capa lo lleva .niveles */
      min-inline-size: 180px;
      max-inline-size: 320px;
      padding: 4px;
      border: 1px solid var(--jic-borde);
      border-radius: calc(var(--jic-radio) * 2);
      background: var(--jic-fondo);
      color: var(--jic-texto);
      box-shadow: var(--jic-sombra-flotante);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
    }
    .item {
      position: relative;
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      inline-size: 100%;
      min-block-size: var(--jic-alto);
      padding: 0 var(--jic-espacio);
      border: 0;
      border-radius: var(--jic-radio);
      background: transparent;
      color: inherit;
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    .item:hover,
    .item:focus-visible,
    .item.abierto {
      outline: none;
      background: var(--jic-hover);
    }
    .item:disabled {
      opacity: 0.5;
      cursor: default;
    }
    .item.elegido {
      color: var(--jic-acento);
    }
    .icono {
      inline-size: 18px;
      color: var(--jic-texto-secundario);
    }
    .texto {
      flex: 1;
    }
    .mas {
      color: var(--jic-texto-secundario);
    }
    hr {
      margin: 4px 0;
      border: 0;
      border-block-start: 1px solid var(--jic-borde);
    }
  `,
  template: `
    <ng-template #capa>
      <!-- Un contenedor para que los submenús que se abren después también vayan a <body> con el resto. -->
      <div class="niveles">
        @for (nivel of niveles(); track $index; let n = $index) {
          <div
            class="menu"
            role="menu"
            [attr.data-nivel]="n"
            [style.top.px]="nivel.top"
            [style.left.px]="nivel.left"
            (keydown)="teclado($event, n)"
            (contextmenu)="$event.preventDefault()"
          >
            @for (item of nivel.items; track $index) {
              @if (item.visible !== false) {
                @if (item.beginGroup && $index > 0) {
                  <hr />
                }
                <button
                  type="button"
                  class="item"
                  role="menuitem"
                  [class.abierto]="niveles()[n + 1]?.padre === item"
                  [class.elegido]="!!item.selected"
                  [disabled]="!!item.disabled"
                  [attr.aria-haspopup]="item.items?.length ? 'menu' : null"
                  (mouseenter)="pasar(item, n, $event)"
                  (click)="tocar(item, n, $event)"
                >
                  <span class="icono">
                    @if (item.icon) {
                      <jic-icono [nombre]="item.icon" />
                    }
                  </span>
                  <span class="texto">{{ textoDe(item) }}</span>
                  @if (item.items?.length) {
                    <jic-icono class="mas" nombre="chevronright" />
                  }
                </button>
              }
            }
          </div>
        }
      </div>
    </ng-template>
  `,
})
export class JicContextMenu {
  readonly items = input<ItemDeMenu[] | null | undefined>();
  readonly dataSource = input<ItemDeMenu[] | null | undefined>();
  readonly target = input<unknown>();
  readonly showEvent = input<string | { name: string } | undefined>('dxcontextmenu');
  readonly displayExpr = input<string | ((item: ItemDeMenu) => string)>('text');
  readonly visible = model(false);
  readonly cssClass = input<string>();
  readonly onItemClick = output<ContextMenuItemClickEvent>();
  readonly onShowing = output<{ component: JicContextMenu; element: HTMLElement; cancel: boolean; jQEvent?: Event; event?: Event }>();
  readonly onHidden = output<{ component: JicContextMenu; element: HTMLElement }>();

  private readonly plantilla = viewChild.required<TemplateRef<unknown>>('capa');
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly capa = new Capa(inject(ViewContainerRef), () => this.plantilla());
  protected readonly niveles = signal<{ items: ItemDeMenu[]; top: number; left: number; padre?: ItemDeMenu }[]>([]);
  /** Los menús abiertos (el principal y sus submenús), en orden. */
  private menus(): HTMLElement[] {
    return [...(this.capa.nodos()[0]?.querySelectorAll<HTMLElement>('.menu') ?? [])];
  }

  private readonly tocarAfuera = (e: PointerEvent) => {
    if (!this.capa.nodos().some((n) => n.contains(e.target as Node))) this.hide();
  };

  get instance(): this {
    return this;
  }

  constructor() {
    effect((limpiar) => {
      const el = resolverObjetivo(this.target());
      const ev = this.showEvent();
      if (!el || !ev) return;
      const nombre = typeof ev === 'string' ? ev : ev.name;
      const tipo = nombre === 'dxcontextmenu' ? 'contextmenu' : nombre === 'dxclick' ? 'click' : nombre;
      const abrir = (e: Event) => {
        e.preventDefault();
        const m = e as MouseEvent;
        const r = el.getBoundingClientRect();
        this.abrirEn(m.clientX || r.left, m.clientY || r.bottom, undefined, e);
      };
      el.addEventListener(tipo, abrir);
      limpiar(() => el.removeEventListener(tipo, abrir));
    });
    effect(() => {
      if (!this.visible() && this.niveles().length) this.cerrarCapa();
    });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('pointerdown', this.tocarAfuera, true);
      this.capa.destruir();
    });
  }

  /** Abre el menú en un punto de la pantalla; con `items`, usa esos en vez de los de la entrada (lo usa la grilla). */
  abrirEn(x: number, y: number, items?: ItemDeMenu[], event?: Event): void {
    const e = { component: this, element: this.elemento, cancel: false, jQEvent: event, event };
    this.onShowing.emit(e);
    if (e.cancel) return;
    const lista = (items ?? this.items() ?? this.dataSource() ?? []).filter((i) => i.visible !== false);
    if (!lista.length) return;
    this.niveles.set([{ items: lista, top: y, left: x }]);
    this.capa.mostrar();
    this.visible.set(true);
    document.addEventListener('pointerdown', this.tocarAfuera, true);
    requestAnimationFrame(() => {
      this.acomodar(0);
      enfocables(this.menus()[0] ?? this.elemento)[0]?.focus();
    });
  }

  show(): Promise<boolean> {
    const el = resolverObjetivo(this.target());
    const r = el?.getBoundingClientRect();
    this.abrirEn(r?.left ?? 0, r?.bottom ?? 0);
    return Promise.resolve(true);
  }

  hide(): Promise<boolean> {
    this.visible.set(false);
    return Promise.resolve(true);
  }

  protected textoDe(item: ItemDeMenu): string {
    const d = this.displayExpr();
    return String(typeof d === 'function' ? d(item) : (item[d] ?? ''));
  }

  protected pasar(item: ItemDeMenu, n: number, event: MouseEvent): void {
    const niveles = this.niveles().slice(0, n + 1);
    if (item.items?.length && !item.disabled) {
      const r = (event.currentTarget as HTMLElement).getBoundingClientRect();
      niveles.push({ items: item.items.filter((i) => i.visible !== false), top: r.top - 4, left: r.right + 2, padre: item });
    }
    this.niveles.set(niveles);
    requestAnimationFrame(() => this.acomodar(niveles.length - 1));
  }

  protected tocar(item: ItemDeMenu, n: number, event: MouseEvent): void {
    if (item.items?.length) {
      this.pasar(item, n, event);
      requestAnimationFrame(() => enfocables(this.menus()[n + 1] ?? this.elemento)[0]?.focus());
      return;
    }
    const e: ContextMenuItemClickEvent = { component: this, element: this.elemento, itemData: item, event };
    item.onItemClick?.(e);
    this.onItemClick.emit(e);
    this.hide();
  }

  protected teclado(event: KeyboardEvent, n: number): void {
    const menu = this.menus()[n];
    if (!menu) return;
    if (event.key === 'Escape' || (event.key === 'ArrowLeft' && n > 0)) {
      event.preventDefault();
      if (n === 0) this.hide();
      else {
        this.niveles.set(this.niveles().slice(0, n));
        enfocables(this.menus()[n - 1])[0]?.focus();
      }
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      (document.activeElement as HTMLElement | null)?.click();
      return;
    }
    const siguiente = moverFoco(enfocables(menu), event.key, ['ArrowUp', 'ArrowDown']);
    if (siguiente) {
      event.preventDefault();
      siguiente.focus();
    }
  }

  /** Mete el menú en la ventana: si no cabe a la derecha o abajo, lo corre hacia el otro lado. */
  private acomodar(n: number): void {
    const menu = this.menus()[n];
    const nivel = this.niveles()[n];
    if (!menu || !nivel) return;
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    let { left, top } = nivel;
    if (left + w > window.innerWidth - 8)
      left = nivel.padre ? Math.max(8, left - w - (this.menus()[n - 1]?.offsetWidth ?? 0) - 4) : Math.max(8, window.innerWidth - w - 8);
    if (top + h > window.innerHeight - 8) top = Math.max(8, window.innerHeight - h - 8);
    if (left !== nivel.left || top !== nivel.top) this.niveles.update((l) => l.map((x, i) => (i === n ? { ...x, left, top } : x)));
  }

  private cerrarCapa(): void {
    document.removeEventListener('pointerdown', this.tocarAfuera, true);
    this.niveles.set([]);
    this.capa.destruir();
    this.onHidden.emit({ component: this, element: this.elemento });
  }
}

export const JicContextMenuModule = [JicContextMenu] as const;
