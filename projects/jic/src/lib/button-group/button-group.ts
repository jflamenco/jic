import { NgTemplateOutlet } from '@angular/common';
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
import { JicIcono } from '../nucleo/icono';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { leerExpr } from '../radio-group/radio-group';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los ítems no tienen tipo. */

export interface ButtonGroupItemClickEvent {
  component: any;
  element: HTMLElement;
  itemData: any;
  itemIndex: number;
  event: Event;
}

export interface ButtonGroupSelectionChangedEvent {
  component: any;
  element: HTMLElement;
  addedItems: any[];
  removedItems: any[];
}

/** `<dx-button-group>`: botones unidos en una tira; con `selectionMode` marca el elegido, como un control segmentado. */
@Component({
  selector: 'jic-button-group',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono, NgTemplateOutlet],
  host: { '[style.inline-size]': 'anchoCss()', '[class.jic-deshabilitado]': 'disabled()' },
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
      max-inline-size: 100%;
    }
    :host(.jic-deshabilitado) {
      opacity: 0.55;
      pointer-events: none;
    }
    .tira {
      display: inline-flex;
      inline-size: 100%;
    }
    button {
      display: inline-flex;
      flex: 1 1 auto;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-block-size: var(--jic-alto);
      min-inline-size: var(--jic-alto);
      padding: 0 var(--jic-relleno-x);
      margin-inline-start: -1px;
      border: 1px solid var(--jic-borde);
      background: var(--jic-fondo-control);
      color: var(--jic-texto);
      font: 600 var(--jic-tam) / 1 var(--jic-fuente);
      white-space: nowrap;
      cursor: pointer;
      transition:
        background var(--jic-transicion),
        color var(--jic-transicion),
        border-color var(--jic-transicion);
    }
    button:first-child {
      margin-inline-start: 0;
      border-start-start-radius: var(--jic-radio);
      border-end-start-radius: var(--jic-radio);
    }
    button:last-child {
      border-start-end-radius: var(--jic-radio);
      border-end-end-radius: var(--jic-radio);
    }
    button:hover {
      background: color-mix(in srgb, var(--jic-texto) 6%, var(--jic-fondo-control));
    }
    button:focus-visible {
      position: relative;
      z-index: 2;
      outline: none;
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    button:disabled {
      opacity: 0.55;
      cursor: default;
    }
    button.elegido {
      position: relative;
      z-index: 1;
      border-color: var(--jic-acento);
      background: var(--jic-seleccion);
      color: var(--jic-acento);
    }
    .tira[data-modo='contained'] button.elegido {
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
    }
    .tira[data-modo='text'] button {
      border-color: transparent;
      background: transparent;
      border-radius: var(--jic-radio);
      margin-inline-start: 2px;
    }
    .tira[data-modo='text'] button.elegido {
      background: var(--jic-seleccion);
    }
  `,
  template: `
    <div class="tira" role="group" [attr.data-modo]="stylingMode()">
      @for (item of items() ?? []; track $index) {
        @let elegido = esElegido(item);
        <button
          type="button"
          [class.elegido]="elegido"
          [attr.aria-pressed]="selectionMode() === 'none' ? null : elegido"
          [attr.title]="item?.hint ?? null"
          [disabled]="!!item?.disabled"
          (click)="tocar(item, $index, $event)"
        >
          @if (plantilla(); as t) {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: $index }" />
          } @else {
            @if (item?.icon) {
              <jic-icono [nombre]="item.icon" />
            }
            @if (textoDe(item); as texto) {
              <span>{{ texto }}</span>
            }
          }
        </button>
      }
    </div>
  `,
})
export class JicButtonGroup {
  readonly items = input<any[] | null | undefined>();
  readonly keyExpr = input<string | ((item: any) => any)>('text');
  readonly displayExpr = input<string | ((item: any) => string)>('text');
  readonly selectedItemKeys = input<any[] | null | undefined>();
  readonly selectedItemKeysChange = output<any[]>();
  readonly selectionMode = input<'single' | 'multiple' | 'none' | (string & {})>('single');
  readonly stylingMode = input<'contained' | 'outlined' | 'text' | (string & {})>('contained');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly width = input<Medida>();
  readonly hint = input<string | undefined>();
  readonly buttonTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  readonly onItemClick = output<ButtonGroupItemClickEvent>();
  readonly onSelectionChanged = output<ButtonGroupSelectionChangedEvent>();

  private readonly plantillas = contentChildren(JicTemplate);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** Las claves elegidas: las de la entrada, o las que tocó el usuario hasta que la entrada cambie. */
  private readonly claves = linkedSignal(() => this.selectedItemKeys() ?? []);
  protected readonly anchoCss = computed(() => aCss(this.width()));

  get instance(): this {
    return this;
  }

  protected plantilla() {
    return plantillaPorNombre(this.plantillas(), this.buttonTemplate());
  }

  protected claveDe(item: any): any {
    return leerExpr(item, this.keyExpr());
  }

  protected textoDe(item: any): string {
    return typeof item === 'string' ? item : String(leerExpr(item, this.displayExpr()) ?? '');
  }

  protected esElegido(item: any): boolean {
    return this.selectionMode() !== 'none' && this.claves().includes(this.claveDe(item));
  }

  protected tocar(item: any, i: number, event: Event): void {
    this.onItemClick.emit({ component: this, element: this.elemento, itemData: item, itemIndex: i, event });
    const modo = this.selectionMode();
    if (modo === 'none') return;
    const clave = this.claveDe(item);
    const antes = this.claves();
    const ahora = modo === 'multiple' ? (antes.includes(clave) ? antes.filter((k) => k !== clave) : [...antes, clave]) : [clave];
    if (ahora.length === antes.length && ahora.every((k, j) => k === antes[j])) return;
    this.claves.set(ahora);
    this.selectedItemKeysChange.emit(ahora);
    const lista = this.items() ?? [];
    this.onSelectionChanged.emit({
      component: this,
      element: this.elemento,
      addedItems: lista.filter((x) => ahora.includes(this.claveDe(x)) && !antes.includes(this.claveDe(x))),
      removedItems: lista.filter((x) => antes.includes(this.claveDe(x)) && !ahora.includes(this.claveDe(x))),
    });
  }
}

export const JicButtonGroupModule = [JicButtonGroup, JicTemplate] as const;
