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
  contentChild,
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
import { NgTemplateOutlet } from '@angular/common';
import { JicWidget } from '../toolbar/widget';
import { JicItem } from '../nucleo/item';
import { JicButton, ButtonStylingMode, ButtonType } from '../button/button';
import { Capa, enfocables } from '../nucleo/capa';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

/** Tipos abiertos a string: en HSCloud estas opciones se escriben como objetos sueltos, igual que con DevExtreme. */
export interface ToolbarButtonOptions {
  text?: string;
  icon?: string;
  type?: ButtonType | (string & {});
  stylingMode?: ButtonStylingMode | (string & {});
  disabled?: boolean;
  visible?: boolean;
  hint?: string;
  width?: Medida;
  onClick?: (e: unknown) => void;
}

/**
 * `<jici-popup-toolbar-item>` / `<jici-toolbar-item>`: un control por `widget` (botón si no se dice) + `[options]`, o lo
 * que traiga su `<div *jicTemplate>`.
 */
@Directive({ selector: 'jici-popup-toolbar-item, jici-toolbar-item' })
export class JicPopupToolbarItem {
  readonly toolbar = input<'top' | 'bottom'>('top');
  readonly location = input<'before' | 'center' | 'after'>('center');
  readonly widget = input<string | undefined>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: las opciones de cualquier control.
  readonly options = input<any>();
  readonly text = input<string | undefined>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly visible = input(true);
  /** Aceptado: en un popup siempre hay espacio; el menú ⋮ es del jic-toolbar. */
  readonly locateInMenu = input<string | undefined>();
  readonly plantilla = contentChild(JicTemplate);
  /** Lo que lleva adentro sin plantilla (un `<jic-button>`, como en DevExtreme): lo guarda el jici-item del mismo elemento. */
  private readonly comoItem = inject(JicItem, { self: true, optional: true });
  contenidoPropio(): TemplateRef<unknown> | null {
    return this.comoItem?.contenido() ?? null;
  }
}

export interface PopupEvent {
  component: JicPopup;
  element: HTMLElement;
}
export interface PopupHidingEvent extends PopupEvent {
  cancel: boolean | Promise<boolean>;
}

let capaSiguiente = 0;

@Component({
  selector: 'jic-popup',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicButton, JicWidget],
  host: { style: 'display: none' },
  styles: `
    .velo {
      position: fixed;
      inset: 0;
      display: grid;
      place-items: center;
      padding: 16px;
      background: var(--jic-velo);
      animation: aparecer var(--jic-transicion);
    }
    .velo.transparente {
      background: transparent;
      pointer-events: none;
    }
    .velo.transparente .ventana {
      pointer-events: auto;
    }
    .velo.oculto {
      display: none;
    }
    .ventana {
      position: relative;
      display: flex;
      flex-direction: column;
      min-inline-size: 0;
      max-inline-size: 100%;
      max-block-size: 100%;
      background: var(--jic-fondo);
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      border-radius: calc(var(--jic-radio) * 2);
      box-shadow: var(--jic-sombra-flotante);
      outline: none;
      animation: crecer var(--jic-transicion);
    }
    .ventana.completa {
      inline-size: 100vw !important;
      block-size: 100dvh !important;
      max-inline-size: none !important;
      max-block-size: none !important;
      border-radius: 0;
    }
    .velo:has(.completa) {
      padding: 0;
    }
    .titulo {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      flex: none;
      min-block-size: calc(var(--jic-alto) + 16px);
      padding: 8px 8px 8px var(--jic-relleno-x-popup, 20px);
      border-block-end: 1px solid var(--jic-borde);
    }
    .arrastrable {
      cursor: move;
      user-select: none;
    }
    h2 {
      flex: 1;
      margin: 0;
      min-inline-size: 0;
      font-size: var(--jic-tam-titulo);
      font-weight: 600;
      line-height: 1.3;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .contenido {
      flex: 1 1 auto;
      min-block-size: 0;
      overflow: auto;
      padding: var(--jic-relleno-popup, 20px);
    }
    .barra {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      flex: none;
      flex-wrap: wrap;
    }
    .barra .lado {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      flex-wrap: wrap;
    }
    .barra .centro {
      flex: 1;
      justify-content: center;
    }
    .barra .despues {
      margin-inline-start: auto;
    }
    .pie {
      padding: 12px 20px;
      border-block-start: 1px solid var(--jic-borde);
    }
    @keyframes aparecer {
      from {
        opacity: 0;
      }
    }
    @keyframes crecer {
      from {
        opacity: 0;
        transform: translateY(6px) scale(0.98);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .velo,
      .ventana {
        animation: none;
      }
    }
    @media (max-width: 599px) {
      .velo {
        padding: 8px;
      }
      .contenido {
        padding: 14px;
      }
      .pie {
        padding: 10px 14px;
      }
    }
  `,
  template: `
    <ng-template #capa>
      <div
        class="velo"
        [class.oculto]="!abierto()"
        [class.transparente]="!shading()"
        [style.z-index]="zIndex()"
        [class]="wrapperAttr()?.['class'] ?? ''"
        (pointerdown)="tocarVelo($event)"
      >
        <div
          #ventana
          class="ventana"
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          [attr.aria-label]="title() || null"
          [class.completa]="fullScreen()"
          [style.inline-size]="css(width())"
          [style.block-size]="css(height())"
          [style.max-inline-size]="css(maxWidth())"
          [style.max-block-size]="css(maxHeight())"
          [style.min-inline-size]="css(minWidth())"
          [style.min-block-size]="css(minHeight())"
          [style.translate]="desplazamiento()"
          (keydown)="teclado($event)"
        >
          @if (showTitle() || hayArriba()) {
            <header class="titulo barra" [class.arrastrable]="dragEnabled() && !fullScreen()" (pointerdown)="empezarArrastre($event)">
              @if (plantillaTitulo(); as t) {
                <ng-container *ngTemplateOutlet="t" />
              } @else if (showTitle()) {
                <h2>{{ title() }}</h2>
              }
              <ng-container *ngTemplateOutlet="barra; context: { $implicit: 'top' }" />
              @if (showCloseButton() && showTitle()) {
                <jic-button icon="close" stylingMode="text" hint="Cerrar" (onClick)="pedirCierre()" />
              }
            </header>
          }
          <div class="contenido jic-desplazable">
            @if (plantillaContenido(); as t) {
              <ng-container *ngTemplateOutlet="t" />
            } @else {
              <ng-content />
            }
          </div>
          @if (hayAbajo()) {
            <footer class="pie barra"><ng-container *ngTemplateOutlet="barra; context: { $implicit: 'bottom' }" /></footer>
          }
        </div>
      </div>
    </ng-template>

    <ng-template #barra let-lado>
      @for (ubicacion of ubicaciones; track ubicacion) {
        @if (itemsEn(lado, ubicacion); as lista) {
          @if (lista.length) {
            <div class="lado" [class.centro]="ubicacion === 'center'" [class.despues]="ubicacion === 'after'">
              @for (item of lista; track item) {
                @if (item.plantilla(); as p) {
                  <ng-container *ngTemplateOutlet="p.plantilla" />
                } @else if (item.options(); as o) {
                  <ng-container
                    [jicWidget]="item.widget() ?? 'dxButton'"
                    [jicWidgetOptions]="item.disabled() ? { ...o, disabled: true } : o"
                  />
                } @else if (item.text()) {
                  <span>{{ item.text() }}</span>
                } @else if (item.contenidoPropio(); as c) {
                  <ng-container *ngTemplateOutlet="c" />
                }
              }
            </div>
          }
        }
      }
    </ng-template>
  `,
})
export class JicPopup {
  readonly visible = model(false);
  readonly title = input<string>('');
  readonly showTitle = input(true);
  readonly showCloseButton = input(true);
  readonly hideOnOutsideClick = input<boolean | ((e: Event) => boolean)>(false);
  readonly shading = input(true);
  readonly dragEnabled = input(false);
  readonly fullScreen = input(false);
  readonly width = input<Medida>('auto');
  readonly height = input<Medida>('auto');
  readonly maxWidth = input<Medida>();
  readonly maxHeight = input<Medida>();
  readonly minWidth = input<Medida>();
  readonly minHeight = input<Medida>();
  readonly wrapperAttr = input<Record<string, string> | undefined>();
  readonly titleTemplate = input<string | undefined>('title');
  readonly contentTemplate = input<string | undefined>('content');
  /** Aceptados por compatibilidad: el popup se centra en la ventana y se crea al primer uso. */
  readonly position = input<unknown>();
  readonly deferRendering = input(true);
  readonly resizeEnabled = input(false);
  readonly container = input<unknown>();
  readonly animation = input<unknown>();

  readonly onShowing = output<PopupEvent>();
  readonly onShown = output<PopupEvent>();
  readonly onHiding = output<PopupHidingEvent>();
  readonly onHidden = output<PopupEvent>();
  readonly onInitialized = output<PopupEvent>();

  protected readonly ubicaciones = ['before', 'center', 'after'] as const;
  protected readonly abierto = signal(false);
  protected readonly zIndex = signal(1500);
  protected readonly desplazamiento = signal<string | null>(null);
  protected readonly css = aCss;

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly items = contentChildren(JicPopupToolbarItem);
  protected readonly plantillaContenido = computed(() => plantillaPorNombre(this.plantillas(), this.contentTemplate()));
  protected readonly plantillaTitulo = computed(() => plantillaPorNombre(this.plantillas(), this.titleTemplate()));
  protected readonly hayArriba = computed(() => this.items().some((i) => i.toolbar() === 'top' && i.visible()));
  protected readonly hayAbajo = computed(() => this.items().some((i) => i.toolbar() === 'bottom' && i.visible()));

  private readonly plantilla = viewChild.required<TemplateRef<unknown>>('capa');
  private readonly ventana = viewChild<ElementRef<HTMLElement>>('ventana');
  private readonly capa = new Capa(inject(ViewContainerRef), () => this.plantilla());
  private focoPrevio: HTMLElement | null = null;
  private cerrandoDesdeAdentro = false;

  get instance(): this {
    return this;
  }

  constructor() {
    effect(() => {
      const visible = this.visible();
      untracked(() => (visible ? this.abrir() : this.cerrarYa()));
    });
    queueMicrotask(() => this.onInitialized.emit(this.evento()));
    inject(DestroyRef).onDestroy(() => this.capa.destruir());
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

  content(): HTMLElement | undefined {
    return this.ventana()?.nativeElement.querySelector<HTMLElement>('.contenido') ?? undefined;
  }

  element(): HTMLElement {
    return this.elemento;
  }

  /** Lo que DevExtreme llama al cambiar el contenido; aquí el navegador ya acomoda solo. */
  repaint(): void {}

  protected itemsEn(lado: 'top' | 'bottom', ubicacion: string): JicPopupToolbarItem[] {
    return this.items().filter((i) => i.toolbar() === lado && (i.location() ?? 'center') === ubicacion && i.visible());
  }

  /** Cerrar desde la X, Escape o un clic afuera: `onHiding` puede cancelarlo con `e.cancel = true`. */
  protected async pedirCierre(): Promise<void> {
    if (!this.abierto()) return;
    const e: PopupHidingEvent = { ...this.evento(), cancel: false };
    this.onHiding.emit(e);
    if (await e.cancel) return;
    this.cerrandoDesdeAdentro = true;
    this.visible.set(false);
  }

  protected tocarVelo(event: PointerEvent): void {
    if (event.target !== event.currentTarget) return;
    const regla = this.hideOnOutsideClick();
    if (typeof regla === 'function' ? regla(event) : regla) void this.pedirCierre();
  }

  protected teclado(event: KeyboardEvent): void {
    if (event.key === 'Escape' && (this.showCloseButton() || this.hideOnOutsideClick())) {
      event.stopPropagation();
      void this.pedirCierre();
    } else if (event.key === 'Tab') {
      // El foco no sale del popup mientras está abierto.
      const lista = enfocables(event.currentTarget as HTMLElement);
      if (!lista.length) return;
      const [primero, ultimo] = [lista[0], lista[lista.length - 1]];
      if (event.shiftKey && document.activeElement === primero) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primero.focus();
      }
    }
  }

  protected empezarArrastre(event: PointerEvent): void {
    if (!this.dragEnabled() || this.fullScreen() || (event.target as HTMLElement).closest('button, input, jic-button')) return;
    const [x0, y0] = (this.desplazamiento() ?? '0px 0px').split(' ').map((v) => parseFloat(v));
    const { clientX, clientY } = event;
    const mover = (e: PointerEvent) => this.desplazamiento.set(`${x0 + e.clientX - clientX}px ${y0 + e.clientY - clientY}px`);
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
    };
    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }

  private abrir(): void {
    if (this.abierto()) return;
    this.onShowing.emit(this.evento());
    this.focoPrevio = document.activeElement as HTMLElement | null;
    this.zIndex.set(1500 + ++capaSiguiente);
    this.desplazamiento.set(null);
    this.capa.mostrar();
    this.abierto.set(true);
    requestAnimationFrame(() => {
      const ventana = this.ventana()?.nativeElement;
      if (ventana && !ventana.contains(document.activeElement)) {
        const campo = ventana.querySelector<HTMLElement>('.contenido input:not([readonly]), .contenido textarea:not([readonly])');
        (campo ?? ventana).focus({ preventScroll: true });
      }
      this.onShown.emit(this.evento());
    });
  }

  private cerrarYa(): void {
    if (!this.abierto()) return;
    if (!this.cerrandoDesdeAdentro) this.onHiding.emit({ ...this.evento(), cancel: false });
    this.cerrandoDesdeAdentro = false;
    this.abierto.set(false);
    this.focoPrevio?.focus?.({ preventScroll: true });
    this.focoPrevio = null;
    this.onHidden.emit(this.evento());
  }

  private evento(): PopupEvent {
    return { component: this, element: this.elemento };
  }
}

export const JicPopupModule = [JicPopup, JicPopupToolbarItem, JicItem, JicTemplate] as const;
export const JicPopupToolbarItemModule = [JicPopupToolbarItem, JicTemplate] as const;
