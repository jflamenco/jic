import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, output, viewChild } from '@angular/core';
import { Medida, aCss } from '../nucleo/medida';

export interface ScrollEvent {
  component: JicScrollView;
  element: HTMLElement;
  event: Event;
  scrollOffset: { top: number; left: number };
  reachedTop: boolean;
  reachedBottom: boolean;
  reachedLeft: boolean;
  reachedRight: boolean;
}

/** Un contenedor con desplazamiento nativo y barra fina con los colores del tema; misma API que dx-scroll-view. */
@Component({
  selector: 'jic-scroll-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.inline-size]': 'ancho()', '[style.block-size]': 'alto()' },
  styles: `
    :host {
      display: block;
      min-block-size: 0;
      min-inline-size: 0;
    }
    .contenido {
      block-size: 100%;
      inline-size: 100%;
      overscroll-behavior: contain;
      scrollbar-width: thin;
      scrollbar-color: color-mix(in srgb, var(--jic-texto) 25%, transparent) transparent;
    }
    .contenido.al-pasar:not(:hover) {
      scrollbar-color: transparent transparent;
    }
    .contenido.nunca {
      scrollbar-width: none;
    }
    .contenido.nunca::-webkit-scrollbar {
      display: none;
    }
  `,
  template: `
    <div
      #contenido
      class="contenido"
      [class.al-pasar]="showScrollbar() === 'onHover' || showScrollbar() === 'onScroll'"
      [class.nunca]="showScrollbar() === 'never'"
      [style.overflow-x]="direction() === 'vertical' ? 'hidden' : 'auto'"
      [style.overflow-y]="direction() === 'horizontal' ? 'hidden' : 'auto'"
      (scroll)="desplazar($event)"
    >
      <ng-content />
    </div>
  `,
})
export class JicScrollView {
  readonly direction = input<'vertical' | 'horizontal' | 'both'>('vertical');
  readonly showScrollbar = input<'onScroll' | 'onHover' | 'always' | 'never'>('onScroll');
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  /** Aceptados por compatibilidad: el desplazamiento es el nativo del navegador. */
  readonly useNative = input(true);
  readonly bounceEnabled = input(false);
  readonly scrollByContent = input(true);
  readonly onScroll = output<ScrollEvent>();

  protected readonly ancho = computed(() => aCss(this.width()));
  protected readonly alto = computed(() => aCss(this.height()));
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');

  get instance(): this {
    return this;
  }

  private get caja(): HTMLElement {
    return this.contenido().nativeElement;
  }

  content(): HTMLElement {
    return this.caja;
  }

  scrollTop(): number {
    return this.caja.scrollTop;
  }

  scrollLeft(): number {
    return this.caja.scrollLeft;
  }

  scrollHeight(): number {
    return this.caja.scrollHeight;
  }

  clientHeight(): number {
    return this.caja.clientHeight;
  }

  scrollTo(destino: number | { top?: number; left?: number }): void {
    this.caja.scrollTo(typeof destino === 'number' ? { top: destino } : destino);
  }

  scrollBy(cuanto: number | { top?: number; left?: number }): void {
    this.caja.scrollBy(typeof cuanto === 'number' ? { top: cuanto } : cuanto);
  }

  scrollToElement(el: Element | string): void {
    const e = typeof el === 'string' ? this.caja.querySelector(el) : el;
    e?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }

  /** En DevExtreme recalcula el tamaño; el desplazamiento nativo no lo necesita. */
  update(): Promise<void> {
    return Promise.resolve();
  }

  protected desplazar(event: Event): void {
    const c = this.caja;
    this.onScroll.emit({
      component: this,
      element: this.elemento,
      event,
      scrollOffset: { top: c.scrollTop, left: c.scrollLeft },
      reachedTop: c.scrollTop <= 0,
      reachedBottom: c.scrollTop + c.clientHeight >= c.scrollHeight - 1,
      reachedLeft: c.scrollLeft <= 0,
      reachedRight: c.scrollLeft + c.clientWidth >= c.scrollWidth - 1,
    });
  }
}

export const JicScrollViewModule = [JicScrollView] as const;
