import { DestroyRef, Directive, ElementRef, inject, input, output, signal } from '@angular/core';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los datos de los ítems no tienen tipo. */

export interface SortableReorderEvent {
  component: JicSortable;
  element: HTMLElement;
  fromIndex: number;
  toIndex: number;
  itemData: any;
  itemElement: HTMLElement;
}

/**
 * `<dx-sortable>`: los hijos directos se reordenan arrastrándolos (desde `handle`, si se da). El elemento sigue al
 * puntero, el destino se marca, y al soltar sale `onReorder` con `fromIndex` y `toIndex`; la pantalla mueve sus datos,
 * como con DevExtreme. Con el teclado: el asa enfocada mueve con Alt + flechas.
 */
@Directive({
  selector: 'jic-sortable',
  host: { '(pointerdown)': 'empezar($event)', '(keydown)': 'teclado($event)' },
})
export class JicSortable {
  readonly data = input<any[] | undefined>();
  readonly handle = input<string | undefined>();
  readonly filter = input<string | undefined>();
  readonly itemOrientation = input<'vertical' | 'horizontal'>('vertical');
  readonly disabled = input(false);
  readonly onReorder = output<SortableReorderEvent>();
  readonly onDragStart = output<{ component: JicSortable; element: HTMLElement; fromIndex: number; itemData: any }>();
  readonly onDragEnd = output<{ component: JicSortable; element: HTMLElement; fromIndex: number; toIndex: number }>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly arrastrando = signal(false);
  private limpiar?: () => void;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.limpiar?.());
  }

  private hijos(): HTMLElement[] {
    const f = this.filter();
    return Array.from(this.elemento.children).filter((h): h is HTMLElement => h instanceof HTMLElement && (!f || h.matches(f)));
  }

  /** El índice del hijo cuyo centro queda más cerca del punto (sirve en una fila, una columna o una cuadrícula). */
  private masCercano(x: number, y: number, hijos: HTMLElement[]): number {
    let mejor = -1;
    let distancia = Infinity;
    hijos.forEach((h, i) => {
      const r = h.getBoundingClientRect();
      const d = (r.left + r.width / 2 - x) ** 2 + (r.top + r.height / 2 - y) ** 2;
      if (d < distancia) [mejor, distancia] = [i, d];
    });
    return mejor;
  }

  protected empezar(e: PointerEvent): void {
    if (this.disabled() || e.button !== 0) return;
    const objetivo = e.target as HTMLElement;
    const hijos = this.hijos();
    const item = hijos.find((h) => h.contains(objetivo));
    const asa = this.handle();
    if (!item || (asa && !objetivo.closest(asa))) return;
    e.preventDefault();
    const desde = hijos.indexOf(item);
    const [x0, y0] = [e.clientX, e.clientY];
    let hasta = desde;
    let destino: HTMLElement | undefined;
    this.arrastrando.set(true);
    item.classList.add('jic-arrastrando');
    item.style.position = 'relative';
    item.style.zIndex = '5';
    item.style.pointerEvents = 'none';
    this.onDragStart.emit({ component: this, element: this.elemento, fromIndex: desde, itemData: this.data()?.[desde] });
    const mover = (m: PointerEvent) => {
      item.style.transform = `translate(${m.clientX - x0}px, ${m.clientY - y0}px)`;
      hasta = this.masCercano(m.clientX, m.clientY, hijos);
      destino?.classList.remove('jic-destino');
      destino = hasta !== desde ? hijos[hasta] : undefined;
      destino?.classList.add('jic-destino');
    };
    const soltar = () => {
      this.limpiar?.();
      this.onDragEnd.emit({ component: this, element: this.elemento, fromIndex: desde, toIndex: hasta });
      if (hasta >= 0 && hasta !== desde) this.reordenar(desde, hasta, item);
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar, { once: true });
    this.limpiar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      destino?.classList.remove('jic-destino');
      item.classList.remove('jic-arrastrando');
      item.style.removeProperty('transform');
      item.style.removeProperty('position');
      item.style.removeProperty('z-index');
      item.style.removeProperty('pointer-events');
      this.arrastrando.set(false);
      this.limpiar = undefined;
    };
  }

  protected teclado(e: KeyboardEvent): void {
    const horizontal = this.itemOrientation() === 'horizontal';
    const paso = !e.altKey
      ? 0
      : e.key === (horizontal ? 'ArrowRight' : 'ArrowDown')
        ? 1
        : e.key === (horizontal ? 'ArrowLeft' : 'ArrowUp')
          ? -1
          : 0;
    if (!paso || this.disabled()) return;
    const hijos = this.hijos();
    const item = hijos.find((h) => h.contains(e.target as Node));
    if (!item) return;
    const desde = hijos.indexOf(item);
    const hasta = desde + paso;
    if (hasta < 0 || hasta >= hijos.length) return;
    e.preventDefault();
    this.reordenar(desde, hasta, item);
  }

  private reordenar(desde: number, hasta: number, item: HTMLElement): void {
    this.onReorder.emit({
      component: this,
      element: this.elemento,
      fromIndex: desde,
      toIndex: hasta,
      itemData: this.data()?.[desde],
      itemElement: item,
    });
  }
}

export const JicSortableModule = [JicSortable] as const;
