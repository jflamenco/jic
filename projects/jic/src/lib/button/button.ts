import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss, aplicarAtributos } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export type ButtonType = 'normal' | 'default' | 'success' | 'danger' | 'back';
export type ButtonStylingMode = 'contained' | 'outlined' | 'text';

export interface ButtonClickEvent {
  component: JicButton;
  element: HTMLElement;
  event: Event;
}

@Component({
  selector: 'jic-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono, NgTemplateOutlet],
  host: {
    '[style.display]': 'visible() ? null : "none"',
    '[style.inline-size]': 'anchoCss()',
  },
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
      max-inline-size: 100%;
    }
    button {
      --color: var(--jic-texto);
      --fondo: var(--jic-fondo-control);
      --borde: var(--jic-borde);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      inline-size: 100%;
      min-block-size: var(--jic-alto);
      min-inline-size: var(--jic-alto);
      padding: 0 var(--jic-relleno-x);
      border: 1px solid var(--borde);
      border-radius: var(--jic-radio);
      background: var(--fondo);
      color: var(--color);
      font: 600 var(--jic-tam) / 1 var(--jic-fuente);
      white-space: nowrap;
      cursor: pointer;
      transition:
        background var(--jic-transicion),
        border-color var(--jic-transicion),
        box-shadow var(--jic-transicion),
        transform 60ms;
    }
    button.solo-icono {
      padding: 0;
      inline-size: var(--jic-alto);
    }
    button:disabled {
      opacity: 0.45;
      cursor: default;
    }
    button:focus-visible {
      outline: none;
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    button:not(:disabled):active {
      transform: translateY(1px);
    }
    jic-icono {
      font-size: calc(var(--jic-tam) + 3px);
    }
    .texto {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* contained */
    .contained.default,
    .contained.back {
      --fondo: var(--jic-acento);
      --borde: transparent;
      --color: var(--jic-texto-sobre-acento);
    }
    .contained.success {
      --fondo: var(--jic-exito);
      --borde: transparent;
      --color: #fff;
    }
    .contained.danger {
      --fondo: var(--jic-peligro);
      --borde: transparent;
      --color: #fff;
    }
    .contained:not(:disabled):hover {
      --fondo: color-mix(in srgb, var(--jic-texto) 6%, var(--jic-fondo-control));
    }
    .contained.default:not(:disabled):hover,
    .contained.back:not(:disabled):hover {
      --fondo: color-mix(in srgb, var(--jic-acento) 86%, #000);
    }
    .contained.success:not(:disabled):hover {
      --fondo: color-mix(in srgb, var(--jic-exito) 86%, #000);
    }
    .contained.danger:not(:disabled):hover {
      --fondo: color-mix(in srgb, var(--jic-peligro) 86%, #000);
    }

    /* outlined y text */
    .outlined,
    .text {
      --fondo: transparent;
    }
    .text {
      --borde: transparent;
    }
    .outlined.default,
    .text.default,
    .outlined.back,
    .text.back {
      --color: var(--jic-acento);
    }
    .outlined.default,
    .outlined.back {
      --borde: var(--jic-acento);
    }
    .outlined.success,
    .text.success {
      --color: var(--jic-exito);
    }
    .outlined.success {
      --borde: var(--jic-exito);
    }
    .outlined.danger,
    .text.danger {
      --color: var(--jic-peligro);
    }
    .outlined.danger {
      --borde: var(--jic-peligro);
    }
    .outlined:not(:disabled):hover,
    .text:not(:disabled):hover {
      --fondo: color-mix(in srgb, var(--color) 9%, transparent);
    }
    .outlined:not(:disabled):active,
    .text:not(:disabled):active {
      --fondo: color-mix(in srgb, var(--color) 16%, transparent);
    }
    .text.normal jic-icono {
      color: var(--jic-texto-secundario);
    }
    .text.normal:hover jic-icono {
      color: var(--jic-texto);
    }
  `,
  template: `
    <button
      #boton
      [type]="useSubmitBehavior() ? 'submit' : 'button'"
      [class]="clases()"
      [disabled]="disabled()"
      [attr.title]="hint() || null"
      [attr.aria-label]="text() || hint() || icon() || null"
      [style.block-size]="altoCss()"
      [attr.tabindex]="tabIndex()"
      (click)="pulsar($event)"
    >
      @if (plantilla(); as t) {
        <ng-container *ngTemplateOutlet="t; context: { $implicit: { text: text(), icon: icon() } }" />
      } @else {
        @if (icon() || type() === 'back') {
          <jic-icono [nombre]="icon() || 'back'" />
        }
        @if (text()) {
          <span class="texto">{{ text() }}</span>
        }
        <ng-content />
      }
    </button>
  `,
})
export class JicButton {
  readonly text = input<string>('');
  readonly icon = input<string>('');
  readonly type = input<ButtonType>('normal');
  readonly stylingMode = input<ButtonStylingMode>('contained');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly visible = input(true);
  readonly hint = input<string | undefined>();
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  readonly tabIndex = input<number | undefined>();
  readonly useSubmitBehavior = input(false, { transform: booleanAttribute });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: atributos sueltos para el elemento raíz.
  readonly elementAttr = input<any>();
  /** Aceptados por compatibilidad: el aspecto lo da el tema. */
  readonly focusStateEnabled = input(true);
  readonly hoverStateEnabled = input(true);
  readonly activeStateEnabled = input(true);
  readonly template = input<string | undefined>('content');

  readonly onClick = output<ButtonClickEvent>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('boton');
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantilla = computed(() => plantillaPorNombre(this.plantillas(), this.template()));
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly clases = computed(() => {
    const soloIcono = !this.text() && !this.plantilla() && (!!this.icon() || this.type() === 'back');
    return `${this.stylingMode()} ${this.type()}${soloIcono ? ' solo-icono' : ''}`;
  });

  constructor() {
    effect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
  }

  get instance(): this {
    return this;
  }

  element(): HTMLElement {
    return this.elemento;
  }

  focus(): void {
    this.boton().nativeElement.focus();
  }

  protected pulsar(event: Event): void {
    if (this.disabled()) return;
    this.onClick.emit({ component: this, element: this.elemento, event });
  }
}

export const JicButtonModule = [JicButton, JicTemplate] as const;
