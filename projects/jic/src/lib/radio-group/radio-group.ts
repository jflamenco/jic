import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  contentChildren,
  forwardRef,
  input,
  viewChildren,
} from '@angular/core';
import { leerCampo } from '../datos/consulta';
import { JicEditor } from '../nucleo/editor';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: los ítems no tienen tipo. */

/** Lee `valueExpr`/`displayExpr` de un ítem: sin expresión, el ítem mismo. */
export function leerExpr(item: any, expr: string | ((item: any) => any) | undefined): any {
  if (typeof expr === 'function') return expr(item);
  return expr && item && typeof item === 'object' ? leerCampo(item, expr) : item;
}

/** `<dx-radio-group>`: opciones excluyentes en fila o columna, con flechas para moverse como un grupo nativo. */
@Component({
  selector: 'jic-radio-group',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicRadioGroup) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet],
  styles: `
    :host {
      display: block;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    :host(.jic-deshabilitado) {
      opacity: 0.55;
      pointer-events: none;
    }
    .grupo {
      display: flex;
      flex-direction: column;
      gap: calc(var(--jic-espacio) / 2);
    }
    .grupo.horizontal {
      flex-direction: row;
      flex-wrap: wrap;
      column-gap: calc(var(--jic-espacio) * 2);
    }
    label {
      display: inline-flex;
      align-items: center;
      gap: var(--jic-espacio);
      min-block-size: var(--jic-alto);
      cursor: pointer;
      user-select: none;
    }
    :host(.jic-solo-lectura) label {
      cursor: default;
    }
    input {
      position: absolute;
      opacity: 0;
      inline-size: 1px;
      block-size: 1px;
    }
    .punto {
      display: inline-grid;
      place-items: center;
      flex: none;
      inline-size: calc(var(--jic-tam) + 4px);
      block-size: calc(var(--jic-tam) + 4px);
      border: 1.5px solid color-mix(in srgb, var(--jic-texto) 45%, var(--jic-borde));
      border-radius: 50%;
      background: var(--jic-fondo-control);
      transition: border-color var(--jic-transicion);
    }
    .punto::after {
      content: '';
      inline-size: 50%;
      block-size: 50%;
      border-radius: 50%;
      background: var(--jic-acento);
      transform: scale(0);
      transition: transform var(--jic-transicion);
    }
    label:hover .punto,
    .si .punto {
      border-color: var(--jic-acento);
    }
    .si .punto::after {
      transform: scale(1);
    }
    input:focus-visible + .punto {
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    .invalido .punto {
      border-color: var(--jic-peligro);
    }
    .mensaje-error {
      font-size: var(--jic-tam-chico);
      color: var(--jic-peligro);
    }
  `,
  template: `
    <div
      class="grupo"
      role="radiogroup"
      [class.horizontal]="layout() === 'horizontal'"
      [class.invalido]="invalido()"
      [attr.aria-label]="label() || null"
    >
      @for (item of items() ?? dataSource() ?? []; track $index) {
        @let v = valorDe(item);
        <label [class.si]="iguales(v, valor())" [class.deshabilitada]="item?.disabled">
          <input
            #opcion
            type="radio"
            [name]="idCampo()"
            [checked]="iguales(v, valor())"
            [disabled]="disabled() || !!item?.disabled"
            (click)="elegir(v, $event)"
            (focus)="entrar($event)"
            (blur)="salir($event)"
          />
          <span class="punto"></span>
          @if (plantilla(); as t) {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: item, index: $index }" />
          } @else {
            <span>{{ textoDe(item) }}</span>
          }
        </label>
      }
    </div>
    @if (mensajeError(); as error) {
      <span class="mensaje-error">{{ error }}</span>
    }
  `,
})
export class JicRadioGroup extends JicEditor<any> {
  readonly items = input<any[] | null | undefined>();
  readonly dataSource = input<any[] | null | undefined>();
  readonly valueExpr = input<string | ((item: any) => any) | undefined>();
  readonly displayExpr = input<string | ((item: any) => string) | undefined>();
  readonly layout = input<'horizontal' | 'vertical'>('vertical');
  readonly itemTemplate = input<string | TemplateRef<unknown> | undefined>('item');
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly opciones = viewChildren<ElementRef<HTMLInputElement>>('opcion');

  protected plantilla() {
    return plantillaPorNombre(this.plantillas(), this.itemTemplate());
  }

  protected valorDe(item: any): any {
    return leerExpr(item, this.valueExpr());
  }

  protected textoDe(item: any): string {
    return String(leerExpr(item, this.displayExpr() ?? (item && typeof item === 'object' ? 'text' : undefined)) ?? '');
  }

  protected elegir(v: any, event: Event): void {
    if (this.readOnly()) {
      event.preventDefault();
      return;
    }
    this.fijarValor(v, event);
  }

  protected override iguales(a: any, b: any): boolean {
    return a === b || (a instanceof Date && b instanceof Date && a.getTime() === b.getTime());
  }

  protected campo(): HTMLElement | undefined {
    const lista = this.opciones();
    return (lista.find((o) => o.nativeElement.checked) ?? lista[0])?.nativeElement;
  }
}

export const JicRadioGroupModule = [JicRadioGroup, JicTemplate] as const;
