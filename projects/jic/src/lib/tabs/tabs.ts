import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChildren,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { leerCampo } from '../datos/consulta';
import { moverFoco } from '../nucleo/capa';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export interface TabsItemClickEvent<T> {
  component: JicTabs<T>;
  element: HTMLElement;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: el ítem llega sin tipo.
  itemData: any;
  itemIndex: number;
  event: Event;
}

/** Pestañas: la elegida subrayada con el acento; si no caben, la fila se desplaza y la elegida queda a la vista. */
@Component({
  selector: 'jic-tabs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  host: {
    role: 'tablist',
    '[style.display]': 'visible() ? null : "none"',
    '[style.width]': 'anchoCss()',
    '[class.deshabilitado]': 'disabled()',
    '(keydown)': 'teclado($event)',
  },
  styles: `
    :host {
      display: flex;
      max-inline-size: 100%;
      overflow-x: auto;
      scrollbar-width: none;
      border-block-end: 1px solid var(--jic-borde);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto-secundario);
    }
    :host(.deshabilitado) {
      opacity: 0.5;
      pointer-events: none;
    }
    .pestana {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex: none;
      min-block-size: calc(var(--jic-alto) + 8px);
      padding: 0 calc(var(--jic-relleno-x) + 4px);
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      white-space: nowrap;
      cursor: pointer;
      transition:
        color var(--jic-transicion),
        background var(--jic-transicion);
    }
    .pestana:hover {
      color: var(--jic-texto);
      background: var(--jic-hover);
    }
    .pestana:focus-visible {
      outline: 2px solid var(--jic-foco);
      outline-offset: -2px;
    }
    .pestana[aria-selected='true'] {
      color: var(--jic-acento);
      font-weight: 600;
    }
    .pestana[aria-selected='true']::after {
      content: '';
      position: absolute;
      inset: auto 8px -1px;
      block-size: 2px;
      border-radius: 2px;
      background: var(--jic-acento);
    }
    .pestana:disabled {
      opacity: 0.45;
      cursor: default;
    }
    .insignia {
      min-inline-size: 18px;
      padding: 0 5px;
      border-radius: 9px;
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
      font-size: var(--jic-tam-chico);
      line-height: 18px;
      text-align: center;
    }
  `,
  template: `
    @for (item of items() ?? []; track $index) {
      <button
        type="button"
        class="pestana"
        role="tab"
        [attr.aria-selected]="$index === elegida()"
        [tabindex]="$index === elegida() ? 0 : -1"
        [disabled]="$any(item)?.disabled"
        (click)="tocar(item, $index, $event)"
      >
        @if (plantillaItem(); as t) {
          <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: $index }" />
        } @else {
          @if ($any(item)?.icon) {
            <jic-icono [nombre]="$any(item).icon" />
          }
          {{ texto(item) }}
          @if ($any(item)?.badge) {
            <span class="insignia">{{ $any(item).badge }}</span>
          }
        }
      </button>
    }
  `,
})
export class JicTabs<T = any> {
  readonly items = input<T[] | null | undefined>();
  readonly keyExpr = input<string | undefined>();
  readonly displayExpr = input<string | ((item: T) => string) | undefined>('text');
  readonly selectedItemKeys = input<unknown[] | null | undefined>();
  readonly selectedIndex = input<number | undefined>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly visible = input(true);
  readonly width = input<Medida>();
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly onItemClick = output<TabsItemClickEvent<T>>();
  readonly onSelectionChanged = output<{ addedItems: T[]; removedItems: T[] }>();
  readonly selectedIndexChange = output<number>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaItem = computed(() => plantillaPorNombre(this.plantillas(), this.itemTemplate()));
  protected readonly anchoCss = computed(() => aCss(this.width()));
  /** La elegida: la de selectedItemKeys, o selectedIndex; cambia al tocar aunque el padre no la devuelva. */
  protected readonly elegida = linkedSignal(() => {
    const claves = this.selectedItemKeys();
    const k = this.keyExpr();
    if (claves?.length) return (this.items() ?? []).findIndex((i) => (k ? leerCampo(i, k) : i) === claves[0]);
    return this.selectedIndex() ?? 0;
  });

  constructor() {
    // La pestaña elegida a la vista cuando la fila se desplaza.
    queueMicrotask(() => this.traerALaVista());
  }

  get instance(): this {
    return this;
  }

  protected texto(item: T): string {
    if (typeof item !== 'object' || item === null) return String(item ?? '');
    const d = this.displayExpr();
    const v = typeof d === 'function' ? d(item) : leerCampo(item, d ?? 'text');
    return v == null ? '' : String(v);
  }

  protected tocar(item: T, indice: number, event: Event): void {
    this.onItemClick.emit({ component: this, element: this.elemento, itemData: item, itemIndex: indice, event });
    const antes = this.elegida();
    if (antes === indice) return;
    this.elegida.set(indice);
    const items = this.items() ?? [];
    this.selectedIndexChange.emit(indice);
    this.onSelectionChanged.emit({ addedItems: [item], removedItems: antes >= 0 && items[antes] !== undefined ? [items[antes]] : [] });
    this.traerALaVista();
  }

  protected teclado(e: KeyboardEvent): void {
    const botones = Array.from(this.elemento.querySelectorAll<HTMLButtonElement>('.pestana:not(:disabled)'));
    const destino = moverFoco(botones, e.key, ['ArrowLeft', 'ArrowRight']);
    if (!destino) return;
    e.preventDefault();
    destino.focus();
  }

  private traerALaVista(): void {
    requestAnimationFrame(() =>
      this.elemento.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }),
    );
  }
}

export const JicTabsModule = [JicTabs, JicTemplate] as const;
