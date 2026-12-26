import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Medida, aCss } from '../nucleo/medida';

@Component({
  selector: 'jic-load-indicator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'progressbar',
    'aria-label': 'Cargando',
    '[style.display]': 'visible() ? null : "none"',
    '[style.inline-size]': 'ancho()',
    '[style.block-size]': 'alto()',
  },
  styles: `
    :host {
      display: inline-block;
      inline-size: 32px;
      block-size: 32px;
      color: var(--jic-acento);
      vertical-align: middle;
    }
    svg {
      inline-size: 100%;
      block-size: 100%;
      animation: girar 0.9s linear infinite;
    }
    circle {
      fill: none;
      stroke: currentColor;
      stroke-width: 3;
      stroke-linecap: round;
      stroke-dasharray: 44 100;
    }
    .pista {
      stroke: color-mix(in srgb, currentColor 18%, transparent);
      stroke-dasharray: none;
    }
    @keyframes girar {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      svg {
        animation-duration: 2.4s;
      }
    }
  `,
  template: `<svg viewBox="0 0 24 24">
    <circle class="pista" cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="12" r="9.5" />
  </svg>`,
})
export class JicLoadIndicator {
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  readonly visible = input(true);
  protected readonly ancho = computed(() => aCss(this.width()));
  protected readonly alto = computed(() => aCss(this.height() ?? this.width()));
}

export const JicLoadIndicatorModule = [JicLoadIndicator] as const;
