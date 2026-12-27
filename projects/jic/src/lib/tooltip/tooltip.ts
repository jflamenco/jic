import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Capa, resolverObjetivo } from '../nucleo/capa';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

type Lado = 'top' | 'bottom' | 'left' | 'right';
type Evento = string | { name: string; delay?: number } | undefined;

export interface FlotanteEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
  element: HTMLElement;
}
export interface FlotanteHidingEvent extends FlotanteEvent {
  cancel: boolean;
}

/** El objetivo como lo acepta DevExtreme: selector, elemento, ElementRef o un control con `element()`. */
function elementoDe(t: unknown): HTMLElement | null {
  const e = resolverObjetivo(t);
  if (e) return e;
  const f = (t as { element?: () => unknown } | null)?.element;
  return typeof f === 'function' ? (f.call(t) as HTMLElement) : null;
}

function nombreYDemora(e: Evento): { nombre: string; demora: number } | null {
  if (!e) return null;
  const nombre = typeof e === 'string' ? e : e.name;
  return {
    nombre: nombre === 'dxclick' ? 'click' : nombre === 'dxhoverstart' ? 'mouseenter' : nombre === 'dxhoverend' ? 'mouseleave' : nombre,
    demora: typeof e === 'string' ? 0 : (e.delay ?? 0),
  };
}

/**
 * Lo común de `jic-tooltip` y `jic-popover`: se pega a `target` del lado de `position` (y se da vuelta si no cabe), se
 * abre y cierra con `showEvent`/`hideEvent` o con `[(visible)]`, y vive al final de <body> para que nada lo recorte.
 */
@Directive({ host: { style: 'display: none' } })
export abstract class JicFlotante {
  readonly target = input<unknown>();
  readonly position = input<Lado | { at?: string; my?: string; of?: unknown } | (string & {})>('top');
  readonly showEvent = input<Evento>();
  readonly hideEvent = input<Evento>();
  readonly visible = model(false);
  readonly width = input<Medida>('auto');
  readonly maxWidth = input<Medida>();
  readonly height = input<Medida>('auto');
  readonly contentTemplate = input<string | TemplateRef<unknown> | undefined>('content');
  readonly wrapperAttr = input<Record<string, string> | undefined>();
  readonly onShowing = output<FlotanteEvent>();
  readonly onShown = output<FlotanteEvent>();
  readonly onHiding = output<FlotanteHidingEvent>();
  readonly onHidden = output<FlotanteEvent>();

  protected readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaCapa = viewChild.required<TemplateRef<unknown>>('capa');
  protected readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly lado = signal<Lado>('top');
  protected readonly lugar = signal({ top: -9999, left: -9999, flecha: 0 });
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly maxAnchoCss = computed(() => aCss(this.maxWidth()));
  protected readonly altoCss = computed(() => aCss(this.height()));
  private readonly capa = new Capa(inject(ViewContainerRef), () => this.plantillaCapa());
  private reloj = 0;
  private readonly seguir = () => requestAnimationFrame(() => this.ubicar());
  private readonly tocarAfuera = (e: PointerEvent) => {
    const t = e.target as Node;
    if (this.objetivo()?.contains(t) || this.capa.nodos().some((n) => n.contains(t))) return;
    if (this.cierraAlTocarAfuera(e)) this.pedirCierre();
  };
  private readonly tecla = (e: KeyboardEvent) => e.key === 'Escape' && this.pedirCierre();

  get instance(): this {
    return this;
  }

  constructor() {
    // Los eventos de mostrar y ocultar en el objetivo.
    effect((limpiar) => {
      const el = this.objetivo();
      const ver = nombreYDemora(this.showEvent());
      const ocultar = nombreYDemora(this.hideEvent());
      if (!el || (!ver && !ocultar)) return;
      const alVer = () => this.programar(true, ver?.demora ?? 0);
      const alOcultar = () => this.programar(false, ocultar?.demora ?? 0);
      if (ver) el.addEventListener(ver.nombre, alVer);
      if (ocultar) el.addEventListener(ocultar.nombre, alOcultar);
      limpiar(() => {
        if (ver) el.removeEventListener(ver.nombre, alVer);
        if (ocultar) el.removeEventListener(ocultar.nombre, alOcultar);
      });
    });
    effect(() => {
      const ver = this.visible();
      untracked(() => (ver ? this.abrir() : this.cerrar()));
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.reloj);
      this.quitarOyentes();
      this.capa.destruir();
    });
  }

  protected abstract cierraAlTocarAfuera(e: PointerEvent): boolean;

  protected objetivo(): HTMLElement | null {
    const p = this.position();
    return elementoDe(this.target() ?? (typeof p === 'object' ? p.of : undefined));
  }

  protected plantillaContenido(): TemplateRef<unknown> | null {
    return plantillaPorNombre(this.plantillas(), this.contentTemplate());
  }

  show(): Promise<boolean> {
    this.visible.set(true);
    return Promise.resolve(true);
  }

  hide(): Promise<boolean> {
    this.pedirCierre();
    return Promise.resolve(true);
  }

  toggle(mostrar?: boolean): Promise<boolean> {
    return (mostrar ?? !this.visible()) ? this.show() : this.hide();
  }

  repaint(): void {
    this.ubicar();
  }

  protected pedirCierre(): void {
    if (!this.visible()) return;
    const e: FlotanteHidingEvent = { component: this, element: this.elemento, cancel: false };
    this.onHiding.emit(e);
    if (!e.cancel) this.visible.set(false);
  }

  private programar(ver: boolean, demora: number): void {
    clearTimeout(this.reloj);
    const hacer = () => (ver ? this.visible.set(true) : this.pedirCierre());
    if (demora) this.reloj = window.setTimeout(hacer, demora);
    else hacer();
  }

  private abrir(): void {
    this.onShowing.emit({ component: this, element: this.elemento });
    this.capa.mostrar();
    this.ubicar();
    requestAnimationFrame(() => this.ubicar());
    document.addEventListener('pointerdown', this.tocarAfuera, true);
    document.addEventListener('keydown', this.tecla);
    window.addEventListener('resize', this.seguir);
    window.addEventListener('scroll', this.seguir, true);
    this.onShown.emit({ component: this, element: this.elemento });
  }

  private cerrar(): void {
    if (!this.capa.creada) return;
    this.quitarOyentes();
    this.capa.destruir();
    this.onHidden.emit({ component: this, element: this.elemento });
  }

  private quitarOyentes(): void {
    document.removeEventListener('pointerdown', this.tocarAfuera, true);
    document.removeEventListener('keydown', this.tecla);
    window.removeEventListener('resize', this.seguir);
    window.removeEventListener('scroll', this.seguir, true);
  }

  /** Del lado pedido; si no cabe en la ventana, del contrario; y siempre dentro de la ventana. */
  private ubicar(): void {
    const el = this.objetivo();
    // La caja es el nodo raíz de la capa: querySelector no se encuentra a sí mismo, y sin esto nunca se ubicaba.
    const caja = this.capa.nodos().find((n) => n.classList.contains('flotante'));
    if (!el || !caja) return;
    const p = this.position();
    const pedido = ((typeof p === 'object' ? p.at?.split(' ')[0] : p) ?? 'top') as Lado;
    const r = el.getBoundingClientRect();
    const w = caja.offsetWidth;
    const h = caja.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sep = 10;
    const cabe: Record<Lado, boolean> = {
      top: r.top - h - sep >= 0,
      bottom: r.bottom + h + sep <= vh,
      left: r.left - w - sep >= 0,
      right: r.right + w + sep <= vw,
    };
    const contrario: Record<Lado, Lado> = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };
    const lado = cabe[pedido] || !cabe[contrario[pedido]] ? pedido : contrario[pedido];
    let top: number;
    let left: number;
    if (lado === 'top' || lado === 'bottom') {
      top = lado === 'top' ? r.top - h - sep : r.bottom + sep;
      left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), vw - w - 8);
    } else {
      left = lado === 'left' ? r.left - w - sep : r.right + sep;
      top = Math.min(Math.max(8, r.top + r.height / 2 - h / 2), vh - h - 8);
    }
    const flecha = lado === 'top' || lado === 'bottom' ? r.left + r.width / 2 - left : r.top + r.height / 2 - top;
    this.lado.set(lado);
    this.lugar.set({ top, left, flecha });
  }
}

const ESTILOS = `
  .flotante {
    position: fixed;
    z-index: var(--jic-capa);
    box-sizing: border-box;
    border: 1px solid var(--jic-borde);
    border-radius: calc(var(--jic-radio) * 2);
    background: var(--jic-fondo);
    color: var(--jic-texto);
    box-shadow: var(--jic-sombra-flotante);
    font: var(--jic-tam) / 1.43 var(--jic-fuente);
  }
  .flecha {
    position: absolute;
    inline-size: 10px;
    block-size: 10px;
    background: inherit;
    border: inherit;
    border-radius: 2px;
    transform: rotate(45deg);
  }
  .lado-top .flecha { inset-block-end: -6px; inset-inline-start: calc(var(--flecha) - 5px); border-block-start-color: transparent; border-inline-start-color: transparent; }
  .lado-bottom .flecha { inset-block-start: -6px; inset-inline-start: calc(var(--flecha) - 5px); border-block-end-color: transparent; border-inline-end-color: transparent; }
  .lado-left .flecha { inset-inline-end: -6px; inset-block-start: calc(var(--flecha) - 5px); border-inline-start-color: transparent; border-block-end-color: transparent; }
  .lado-right .flecha { inset-inline-start: -6px; inset-block-start: calc(var(--flecha) - 5px); border-inline-end-color: transparent; border-block-start-color: transparent; }
  .cuerpo { position: relative; padding: var(--jic-espacio) calc(var(--jic-espacio) * 1.5); overflow: auto; max-block-size: 70vh; }
`;

/** `<dx-tooltip>`: un globo con texto o contenido, que sale al pasar el mouse sobre `target` (o con `[(visible)]`). */
@Component({
  selector: 'jic-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  styles: [
    ESTILOS,
    `
      .flotante {
        pointer-events: none;
      }
      .cuerpo {
        font-size: var(--jic-tam-chico);
      }
    `,
  ],
  template: `
    <ng-template #capa>
      <div
        class="flotante"
        role="tooltip"
        [class]="'lado-' + lado() + ' ' + (wrapperAttr()?.['class'] ?? '')"
        [style.top.px]="lugar().top"
        [style.left.px]="lugar().left"
        [style.width]="anchoCss()"
        [style.max-width]="maxAnchoCss() ?? '320px'"
        [style.--flecha.px]="lugar().flecha"
      >
        <span class="flecha"></span>
        <div class="cuerpo">
          @if (plantillaContenido(); as t) {
            <ng-container *ngTemplateOutlet="t" />
          } @else {
            <ng-content />
          }
        </div>
      </div>
    </ng-template>
  `,
})
export class JicTooltip extends JicFlotante {
  readonly hideOnOutsideClick = input(true);

  protected cierraAlTocarAfuera(): boolean {
    return this.hideOnOutsideClick();
  }
}

/** `<dx-popover>`: como el tooltip pero con título, botón de cerrar y contenido con el que se trabaja. */
@Component({
  selector: 'jic-popover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  styles: [
    ESTILOS,
    `
      .titulo {
        position: relative;
        display: flex;
        align-items: center;
        gap: var(--jic-espacio);
        padding: var(--jic-espacio) calc(var(--jic-espacio) * 1.5);
        border-block-end: 1px solid var(--jic-borde);
        font-weight: 600;
      }
      .titulo span {
        flex: 1;
      }
      .cerrar {
        display: inline-grid;
        place-items: center;
        inline-size: 28px;
        block-size: 28px;
        border: 0;
        border-radius: var(--jic-radio);
        background: transparent;
        color: var(--jic-texto-secundario);
        cursor: pointer;
      }
      .cerrar:hover {
        background: var(--jic-hover);
      }
      .cuerpo {
        padding: calc(var(--jic-espacio) * 1.5);
      }
    `,
  ],
  template: `
    <ng-template #capa>
      <div
        class="flotante"
        role="dialog"
        [attr.aria-label]="title() || null"
        [class]="'lado-' + lado() + ' ' + (wrapperAttr()?.['class'] ?? '')"
        [style.top.px]="lugar().top"
        [style.left.px]="lugar().left"
        [style.width]="anchoCss()"
        [style.max-width]="maxAnchoCss()"
        [style.height]="altoCss()"
        [style.--flecha.px]="lugar().flecha"
      >
        <span class="flecha"></span>
        @if (showTitle() && (title() || showCloseButton())) {
          <header class="titulo">
            <span>{{ title() }}</span>
            @if (showCloseButton()) {
              <button type="button" class="cerrar" aria-label="Cerrar" (click)="pedirCierre()"><jic-icono nombre="close" /></button>
            }
          </header>
        }
        <div class="cuerpo">
          @if (plantillaContenido(); as t) {
            <ng-container *ngTemplateOutlet="t" />
          } @else {
            <ng-content />
          }
        </div>
      </div>
    </ng-template>
  `,
})
export class JicPopover extends JicFlotante {
  readonly title = input('');
  readonly showTitle = input(false, { transform: booleanAttribute });
  readonly showCloseButton = input(false, { transform: booleanAttribute });
  readonly hideOnOutsideClick = input<boolean | ((e: PointerEvent) => boolean)>(true);

  protected cierraAlTocarAfuera(e: PointerEvent): boolean {
    const h = this.hideOnOutsideClick();
    return typeof h === 'function' ? h(e) : h;
  }
}

export const JicTooltipModule = [JicTooltip, JicTemplate] as const;
export const JicPopoverModule = [JicPopover, JicTemplate] as const;
