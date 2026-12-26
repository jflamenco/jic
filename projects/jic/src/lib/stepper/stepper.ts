import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  output,
} from '@angular/core';
import { JicIcono } from '../nucleo/icono';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los pasos no tienen tipo. */

export interface StepperItemClickEvent {
  component: JicStepper;
  element: HTMLElement;
  itemData: any;
  itemIndex: number;
  event: Event;
}

/**
 * `<dx-stepper>`: los pasos de un asistente, con su ícono (o su número), su nombre y la línea que los une. Los pasos
 * hechos quedan con el color de acento. Con `linear` (por defecto) un clic sólo lleva hacia atrás; adelante lo decide la
 * pantalla en `onItemClick`, después de validar, como en la admisión de HSCloud.
 */
@Component({
  selector: 'jic-stepper',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  styles: `
    :host {
      display: block;
      font: var(--jic-tam) / 1.3 var(--jic-fuente);
      color: var(--jic-texto);
    }
    ol {
      display: flex;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    :host(.vertical) ol {
      flex-direction: column;
      gap: var(--jic-espacio);
    }
    li {
      position: relative;
      flex: 1 1 0;
      min-inline-size: 0;
    }
    /* La línea que une un paso con el siguiente. */
    li + li::before {
      content: '';
      position: absolute;
      inset-block-start: calc(var(--jic-alto) / 2);
      inset-inline: calc(-50% + var(--jic-alto) / 2 + 6px) calc(50% + var(--jic-alto) / 2 + 6px);
      block-size: 2px;
      border-radius: 1px;
      background: var(--jic-borde);
    }
    li.hecho + li::before {
      background: var(--jic-acento);
    }
    :host(.vertical) li + li::before {
      display: none;
    }
    button {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      inline-size: 100%;
      padding: 0 4px;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }
    :host(.vertical) button {
      flex-direction: row;
      justify-content: flex-start;
    }
    button:disabled {
      cursor: default;
    }
    .marca {
      display: grid;
      place-items: center;
      inline-size: var(--jic-alto);
      block-size: var(--jic-alto);
      border: 2px solid var(--jic-borde);
      border-radius: 50%;
      background: var(--jic-fondo);
      color: var(--jic-texto-secundario);
      font-weight: 600;
      transition:
        background var(--jic-transicion),
        border-color var(--jic-transicion);
    }
    .hecho .marca {
      border-color: var(--jic-acento);
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
    }
    .actual .marca {
      border-color: var(--jic-acento);
      color: var(--jic-acento);
      box-shadow: 0 0 0 4px var(--jic-foco);
    }
    .invalido .marca {
      border-color: var(--jic-peligro);
      color: var(--jic-peligro);
    }
    button:focus-visible .marca {
      outline: 2px solid var(--jic-foco);
      outline-offset: 2px;
    }
    .nombre {
      max-inline-size: 100%;
      overflow: hidden;
      color: var(--jic-texto-secundario);
      text-align: center;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .actual .nombre {
      color: var(--jic-texto);
      font-weight: 600;
    }
    .opcional {
      display: block;
      font-size: var(--jic-tam-chico);
      font-weight: 400;
    }
  `,
  host: { '[class.vertical]': 'orientation() === "vertical"' },
  template: `
    <ol>
      @for (p of lista(); track $index; let i = $index) {
        <li [class.hecho]="i < elegido()" [class.actual]="i === elegido()" [class.invalido]="p?.isValid === false">
          <button
            type="button"
            [attr.aria-current]="i === elegido() ? 'step' : null"
            [disabled]="!!p?.disabled"
            [title]="p?.hint ?? p?.label ?? ''"
            (click)="tocar(p, i, $event)"
          >
            <span class="marca">
              @if (i < elegido() && !p?.icon) {
                <jic-icono nombre="check" />
              } @else if (p?.icon) {
                <jic-icono [nombre]="p.icon" />
              } @else {
                {{ p?.text ?? i + 1 }}
              }
            </span>
            <span class="nombre">
              {{ p?.label }}
              @if (p?.optional) {
                <span class="opcional">Opcional</span>
              }
            </span>
          </button>
        </li>
      }
    </ol>
  `,
})
export class JicStepper {
  readonly items = input<any[]>([]);
  readonly dataSource = input<any[] | undefined>();
  readonly selectedIndex = input(0);
  readonly selectedIndexChange = output<number>();
  readonly linear = input(true, { transform: booleanAttribute });
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');
  readonly onItemClick = output<StepperItemClickEvent>();
  readonly onSelectionChanged = output<{ component: JicStepper; element: HTMLElement; addedItems: any[]; removedItems: any[] }>();
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly elegido = linkedSignal(() => this.selectedIndex());
  protected readonly lista = computed(() => this.dataSource() ?? this.items());

  get instance(): this {
    return this;
  }

  protected tocar(p: any, i: number, event: Event): void {
    this.onItemClick.emit({ component: this, element: this.elemento, itemData: p, itemIndex: i, event });
    if (i === this.elegido() || (this.linear() && i > this.elegido())) return;
    const antes = this.lista()[this.elegido()];
    this.elegido.set(i);
    this.selectedIndexChange.emit(i);
    this.onSelectionChanged.emit({ component: this, element: this.elemento, addedItems: [p], removedItems: antes ? [antes] : [] });
  }
}

export const JicStepperModule = [JicStepper] as const;
