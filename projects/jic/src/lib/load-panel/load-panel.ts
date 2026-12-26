import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Capa, resolverObjetivo } from '../nucleo/capa';
import { JicLoadIndicator } from '../load-indicator/load-indicator';

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/**
 * Panel de carga sobre la pantalla entera o sobre el elemento de `position.of` (o `container`), como en DevExtreme.
 * Sigue al elemento si la pantalla se desplaza o cambia de tamaño mientras está visible.
 */
@Component({
  selector: 'jic-load-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicLoadIndicator],
  host: { style: 'display: none' },
  styles: `
    .velo {
      position: fixed;
      z-index: calc(var(--jic-capa) + 5);
      display: grid;
      place-items: center;
      animation: aparecer var(--jic-transicion);
    }
    .velo.sombra {
      background: color-mix(in srgb, var(--jic-fondo) 55%, transparent);
    }
    .panel {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      padding: 18px 22px;
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      text-align: center;
    }
    .panel.con-fondo {
      background: var(--jic-fondo);
      border-radius: calc(var(--jic-radio) * 2);
      box-shadow: var(--jic-sombra-flotante);
    }
    @keyframes aparecer {
      from {
        opacity: 0;
      }
    }
  `,
  template: `
    <ng-template #capa>
      @if (visible()) {
        <div
          class="velo"
          [class.sombra]="shading()"
          [style.background]="shading() && shadingColor() ? shadingColor() : null"
          [style.top.px]="rect().top"
          [style.left.px]="rect().left"
          [style.width.px]="rect().width"
          [style.height.px]="rect().height"
          role="status"
          aria-live="polite"
        >
          <div class="panel" [class.con-fondo]="showPane()">
            @if (showIndicator()) {
              <jic-load-indicator />
            }
            @if (message()) {
              <span>{{ message() }}</span>
            }
          </div>
        </div>
      }
    </ng-template>
  `,
})
export class JicLoadPanel {
  readonly visible = input(false);
  readonly message = input<string>('Cargando...');
  readonly showIndicator = input(true);
  readonly showPane = input(true);
  readonly shading = input(false);
  readonly shadingColor = input<string | undefined>();
  readonly position = input<{ of?: unknown } | string | undefined>();
  readonly container = input<unknown>();
  readonly indicatorSrc = input<string | undefined>();
  /** Aceptados por compatibilidad. */
  readonly width = input<unknown>();
  readonly height = input<unknown>();
  readonly hideOnOutsideClick = input(false);

  protected readonly rect = signal<Rect>({ top: 0, left: 0, width: 0, height: 0 });
  private readonly plantilla = viewChild.required<TemplateRef<unknown>>('capa');
  private readonly capa = new Capa(inject(ViewContainerRef), () => this.plantilla());
  private cuadro = 0;

  constructor() {
    const seguir = () => {
      cancelAnimationFrame(this.cuadro);
      this.cuadro = requestAnimationFrame(() => this.medir());
    };
    effect(() => {
      if (!this.visible()) return;
      this.medir();
      this.capa.mostrar();
    });
    window.addEventListener('resize', seguir);
    window.addEventListener('scroll', seguir, true);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('resize', seguir);
      window.removeEventListener('scroll', seguir, true);
      cancelAnimationFrame(this.cuadro);
      this.capa.destruir();
    });
  }

  private medir(): void {
    if (!this.visible()) return;
    const pos = this.position();
    const objetivo = resolverObjetivo(typeof pos === 'string' ? pos : (pos?.of ?? this.container()));
    const r = objetivo?.getBoundingClientRect();
    if (!r) return this.rect.set({ top: 0, left: 0, width: window.innerWidth, height: window.innerHeight });
    // Sólo la parte del elemento que se ve: sobre uno más alto que la pantalla, el aviso quedaba centrado fuera de la
    // vista y sólo se notaba el velo.
    const top = Math.max(r.top, 0);
    const left = Math.max(r.left, 0);
    this.rect.set({
      top,
      left,
      width: Math.max(0, Math.min(r.right, window.innerWidth) - left),
      height: Math.max(0, Math.min(r.bottom, window.innerHeight) - top),
    });
  }
}

export const JicLoadPanelModule = [JicLoadPanel] as const;
