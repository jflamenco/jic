import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  contentChildren,
  inject,
  input,
  model,
  numberAttribute,
  output,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicApariencia, JicAparienciaNombre, TOKENS_SOBRE_MARCA, aparienciaEfectiva } from '../nucleo/apariencia';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export type DrawerOpenedStateMode = 'shrink' | 'overlap' | 'push';
export type DrawerRevealMode = 'slide' | 'expand';

/** El margen que la apariencia `flotante` deja alrededor del panel. */
const MARGEN_FLOTANTE = 8;

/**
 * El panel lateral de la app (`*jicTemplate="let d of 'panel'"`) y su contenido. No mide nada: el ancho sale de minSize y
 * maxSize, así que nunca se abre con 0 px. En `overlap` se cierra con Escape, tocando afuera o deslizando hacia el borde.
 * El menú que vaya adentro (`jic-tree-view`) se pone en modo riel solo cuando el panel queda en minSize.
 */
@Component({
  selector: 'jic-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  host: {
    '[class]': 'clases()',
    '[style.--ancho]': 'anchoActual() + "px"',
    '[style.--maximo]': 'anchoAbierto() + "px"',
    '[style.--minimo]': 'anchoCerrado() + "px"',
    '[style.height]': 'height()',
    '[style.--duracion]': 'animationEnabled() ? animationDuration() + "ms" : "0ms"',
    '(keydown.escape)': 'escape()',
  },
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: var(--direccion, row);
      overflow: hidden;
      min-block-size: 0;
    }
    :host(.despues) {
      --direccion: row-reverse;
    }
    .panel {
      position: relative;
      z-index: 3;
      flex: none;
      inline-size: var(--ancho);
      overflow: hidden;
      transition: inline-size var(--duracion) cubic-bezier(0.2, 0, 0, 1);
    }
    /* El panel le da su alto al contenido, como dx-drawer: un menú con height 100% se desplaza solo. Sin esto crecía con
       sus ítems, el que se desplazaba era el panel y la rueda no hacía nada sobre el menú, que no deja pasar su scroll
       (overscroll-behavior: contain). */
    .interior {
      display: flex;
      flex-direction: column;
      block-size: 100%;
      inline-size: var(--ancho);
      overflow: hidden auto;
      overscroll-behavior: contain;
      transition:
        inline-size var(--duracion) cubic-bezier(0.2, 0, 0, 1),
        transform var(--duracion) cubic-bezier(0.2, 0, 0, 1);
    }
    :host(.slide) .interior {
      inline-size: var(--maximo);
      transform: translateX(calc(var(--ancho) - var(--maximo)));
    }
    :host(.despues.slide) .interior {
      transform: translateX(calc(var(--maximo) - var(--ancho)));
    }
    /* Cerrado con minSize, el panel es un riel de íconos: se ve desde su borde, aunque revealMode sea slide. */
    :host(.slide.en-riel) .interior {
      inline-size: var(--ancho);
      transform: none;
    }
    /* La plantilla 'panel' es del componente que usa el drawer: sin ::ng-deep el encapsulado la deja fuera de la regla. */
    .interior > ::ng-deep :not(.marca),
    .menu > ::ng-deep * {
      flex: 1 1 0;
      min-block-size: 0;
    }
    .menu {
      display: flex;
      flex-direction: column;
    }
    .contenido {
      position: relative;
      flex: 1 1 auto;
      min-inline-size: 0;
      overflow: auto;
    }
    :host(.overlap) .panel {
      position: absolute;
      inset-block: 0;
      inset-inline-start: 0;
    }
    :host(.overlap.despues) .panel {
      inset-inline: auto 0;
    }
    :host(.overlap) .contenido {
      margin-inline-start: var(--minimo);
    }
    :host(.overlap.despues) .contenido {
      margin-inline: 0 var(--minimo);
    }
    :host(.push) .contenido {
      flex: none;
      inline-size: calc(100% - var(--minimo));
    }
    .velo {
      position: absolute;
      inset: 0;
      z-index: 2;
      background: var(--jic-velo);
      animation: jic-aparecer var(--duracion);
    }

    /* Apariencias: el panel. */
    :host(.jic-marca) .interior {
      ${TOKENS_SOBRE_MARCA}
      background:
        linear-gradient(180deg, color-mix(in srgb, #fff 6%, transparent), transparent 40%),
        color-mix(in srgb, var(--jic-marca) 92%, #000);
    }
    :host(.jic-flotante) .panel {
      overflow: visible;
      padding: ${MARGEN_FLOTANTE}px 0 ${MARGEN_FLOTANTE}px ${MARGEN_FLOTANTE}px;
    }
    :host(.jic-flotante.despues) .panel {
      padding-inline: 0 ${MARGEN_FLOTANTE}px;
    }
    :host(.jic-flotante) .interior {
      inline-size: calc(var(--ancho) - ${MARGEN_FLOTANTE}px);
      border: 1px solid color-mix(in srgb, var(--jic-borde) 70%, transparent);
      border-radius: calc(var(--jic-radio) * 3);
      background: var(--jic-fondo);
      box-shadow:
        0 8px 28px color-mix(in srgb, #000 9%, transparent),
        0 1px 3px color-mix(in srgb, #000 6%, transparent);
    }
    :host(.oculto) .interior {
      box-shadow: none;
      visibility: hidden;
      transition-property: inline-size, transform, visibility;
    }
    :host(.jic-flotante.slide) .interior {
      inline-size: calc(var(--maximo) - ${MARGEN_FLOTANTE}px);
    }
    :host(.jic-flotante.slide.en-riel) .interior {
      inline-size: calc(var(--ancho) - ${MARGEN_FLOTANTE}px);
    }
    /* lateral: el panel va de arriba abajo de la pantalla, sobre la barra, y el contenido se corre lo que mide. */
    :host(.jic-lateral) .panel {
      position: fixed;
      inset-block: 0;
      inset-inline-start: 0;
      z-index: 5;
    }
    :host(.jic-lateral.despues) .panel {
      inset-inline: auto 0;
    }
    :host(.jic-lateral:not(.overlap)) .contenido {
      margin-inline-start: var(--ancho);
      transition: margin var(--duracion) cubic-bezier(0.2, 0, 0, 1);
    }
    :host(.jic-lateral.despues:not(.overlap)) .contenido {
      margin-inline: 0 var(--ancho);
    }
    :host(.jic-lateral.push) .contenido {
      inline-size: 100%;
    }
    :host(.jic-lateral) .interior {
      background: var(--jic-fondo);
      box-shadow: 0 0 24px color-mix(in srgb, #000 10%, transparent);
    }
    .marca {
      flex: none;
      display: flex;
      align-items: center;
      min-block-size: calc(var(--jic-alto) + 24px);
      margin-inline: 12px;
      border-block-end: 1px solid var(--jic-borde);
      overflow: hidden;
      white-space: nowrap;
    }
    :host(.en-riel) .marca {
      margin-inline: 0;
      justify-content: center;
    }
    :host(.jic-riel) .interior {
      background: var(--jic-fondo-pagina);
      border-inline-end: 1px solid var(--jic-borde);
    }
    :host(.jic-riel.despues) .interior {
      border-inline: 1px solid var(--jic-borde) 0;
    }
    @media (prefers-reduced-motion: reduce) {
      .panel,
      .interior {
        transition: none;
      }
    }
  `,
  template: `
    <div class="panel" (pointerdown)="empezarDeslizar($event)">
      <div class="interior jic-desplazable">
        @if (lateral() && plantillaMarca(); as t) {
          <div class="marca"><ng-container *ngTemplateOutlet="t; context: { $implicit: { opened: opened() } }" /></div>
        }
        @if (plantillaPanel(); as t) {
          @if (lateral()) {
            <div class="menu"><ng-container *ngTemplateOutlet="t; context: { $implicit: {} }" /></div>
          } @else {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: {} }" />
          }
        }
      </div>
    </div>
    @if (opened() && shading() && openedStateMode() !== 'shrink') {
      <div class="velo"></div>
    }
    <div class="contenido jic-desplazable"><ng-content /></div>
  `,
})
export class JicDrawer {
  readonly opened = model(false);
  readonly openedStateMode = input<DrawerOpenedStateMode>('shrink');
  readonly revealMode = input<DrawerRevealMode>('slide');
  readonly position = input<'before' | 'after' | 'left' | 'right' | (string & {})>('before');
  readonly minSize = input(0, { transform: numberAttribute });
  readonly maxSize = input(250, { transform: numberAttribute });
  readonly shading = input(false, { transform: booleanAttribute });
  readonly closeOnOutsideClick = input<boolean | ((e: Event) => boolean)>(false);
  readonly animationEnabled = input(true);
  readonly animationDuration = input(250);
  readonly height = input<string | undefined>();
  readonly template = input<string>('panel');
  readonly apariencia = input<JicAparienciaNombre | undefined>();
  readonly onInitialized = output<{ component: JicDrawer; element: HTMLElement }>();
  readonly onOptionChanged = output<{ name: string; value: unknown }>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaPanel = computed(() => plantillaPorNombre(this.plantillas(), this.template()));
  /** Sólo en `lateral`: lo que va arriba del menú (logo y nombre de la app); recibe `opened` para achicarse en el riel. */
  protected readonly plantillaMarca = computed(() => plantillaPorNombre(this.plantillas(), 'marca'));
  readonly aparienciaActual = aparienciaEfectiva(this.apariencia);
  private readonly extra = computed(() => (this.aparienciaActual() === 'flotante' ? MARGEN_FLOTANTE : 0));
  protected readonly anchoAbierto = computed(() => this.maxSize() + this.extra());
  protected readonly anchoCerrado = computed(() => (this.minSize() ? this.minSize() + this.extra() : 0));
  protected readonly anchoActual = computed(() => (this.opened() ? this.anchoAbierto() : this.anchoCerrado()));
  /** El menú de adentro va en riel: el panel está cerrado pero se ve. */
  readonly enRiel = computed(() => !this.opened() && this.minSize() > 0);
  private readonly despues = computed(() => ['after', 'right'].includes(this.position()));
  protected readonly lateral = computed(() => this.aparienciaActual() === 'lateral');
  protected readonly clases = computed(
    () =>
      `${this.openedStateMode()} ${this.revealMode()} jic-${this.aparienciaActual()}` +
      `${this.despues() ? ' despues' : ''}${this.anchoActual() ? '' : ' oculto'}${this.enRiel() ? ' en-riel' : ''}`,
  );

  constructor() {
    // Tocar fuera del panel lo cierra, si closeOnOutsideClick lo pide (con o sin velo).
    const fuera = (e: PointerEvent) => {
      if (!this.opened() || this.elemento.querySelector('.panel')?.contains(e.target as Node)) return;
      this.tocarAfuera(e);
    };
    document.addEventListener('pointerdown', fuera, true);
    inject(DestroyRef).onDestroy(() => document.removeEventListener('pointerdown', fuera, true));
    queueMicrotask(() => this.onInitialized.emit({ component: this, element: this.elemento }));
    // En lateral la barra principal se corre lo que el menú ocupa; en overlap el menú abierto la tapa, como al contenido.
    const apariencia = inject(JicApariencia);
    effect(() => {
      const px = this.lateral() ? (this.openedStateMode() === 'overlap' ? this.anchoCerrado() : this.anchoActual()) : 0;
      apariencia.reservaDelMenu.set(this.despues() ? { inicio: 0, fin: px } : { inicio: px, fin: 0 });
    });
    inject(DestroyRef).onDestroy(() => apariencia.reservaDelMenu.set({ inicio: 0, fin: 0 }));
  }

  get instance(): this {
    return this;
  }

  /** Como DevExtreme: `option('opened', true)`. Lo demás no se puede fijar desde afuera (son inputs). */
  option(nombre: string, valor?: unknown): unknown {
    if (nombre === 'opened' && valor !== undefined) this.opened.set(Boolean(valor));
    return nombre === 'opened' ? this.opened() : undefined;
  }

  show(): Promise<void> {
    this.opened.set(true);
    return Promise.resolve();
  }

  hide(): Promise<void> {
    this.opened.set(false);
    return Promise.resolve();
  }

  toggle(): Promise<void> {
    this.opened.update((v) => !v);
    return Promise.resolve();
  }

  content(): HTMLElement {
    return this.elemento.querySelector('.panel') as HTMLElement;
  }

  protected tocarAfuera(e: Event): void {
    const c = this.closeOnOutsideClick();
    if (typeof c === 'function' ? c(e) : c) this.opened.set(false);
  }

  protected escape(): void {
    if (this.opened() && this.openedStateMode() === 'overlap') this.opened.set(false);
  }

  /** En overlap, deslizar el panel hacia su borde lo cierra (teléfono). */
  protected empezarDeslizar(inicio: PointerEvent): void {
    if (!this.opened() || this.openedStateMode() !== 'overlap' || inicio.pointerType === 'mouse') return;
    const signo = this.despues() ? 1 : -1;
    const mover = (e: PointerEvent) => {
      if ((e.clientX - inicio.clientX) * signo > 60 && Math.abs(e.clientY - inicio.clientY) < 50) {
        this.opened.set(false);
        terminar();
      }
    };
    const terminar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', terminar);
      document.removeEventListener('pointercancel', terminar);
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', terminar);
    document.addEventListener('pointercancel', terminar);
  }
}

export const JicDrawerModule = [JicDrawer, JicTemplate] as const;
