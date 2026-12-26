import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild, forwardRef } from '@angular/core';
import { JicEditor } from '../nucleo/editor';

@Component({
  selector: 'jic-check-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicCheckBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    :host(.jic-deshabilitado) {
      opacity: 0.55;
      pointer-events: none;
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
    .marca {
      display: inline-grid;
      place-items: center;
      flex: none;
      inline-size: calc(var(--jic-tam) + 4px);
      block-size: calc(var(--jic-tam) + 4px);
      border: 1.5px solid color-mix(in srgb, var(--jic-texto) 45%, var(--jic-borde));
      border-radius: var(--jic-radio);
      background: var(--jic-fondo-control);
      color: var(--jic-texto-sobre-acento);
      transition:
        background var(--jic-transicion),
        border-color var(--jic-transicion),
        box-shadow var(--jic-transicion);
    }
    label:hover .marca {
      border-color: var(--jic-acento);
    }
    input:focus-visible + .marca {
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    .marca.si,
    .marca.medio {
      background: var(--jic-acento);
      border-color: var(--jic-acento);
    }
    svg {
      inline-size: 75%;
      block-size: 75%;
    }
    :host:has(.mensaje-error) {
      flex-direction: column;
    }
    .mensaje-error {
      font-size: var(--jic-tam-chico);
      color: var(--jic-peligro);
    }
    .invalido .marca {
      border-color: var(--jic-peligro);
    }
  `,
  template: `
    <label [class.invalido]="invalido()">
      <input
        #campo
        type="checkbox"
        [id]="idCampo()"
        [checked]="valor() === true"
        [indeterminate]="valor() == null && enableThreeStateBehavior()"
        [disabled]="disabled()"
        [attr.aria-readonly]="readOnly() || null"
        (click)="alternar($event)"
        (focus)="entrar($event)"
        (blur)="salir($event)"
      />
      <span class="marca" [class.si]="valor() === true" [class.medio]="valor() == null && enableThreeStateBehavior()">
        @if (valor() === true) {
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3.5 8.5l3 3 6-7" />
          </svg>
        } @else if (valor() == null && enableThreeStateBehavior()) {
          <svg viewBox="0 0 16 16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 8h8" /></svg>
        }
      </span>
      @if (text()) {
        <span>{{ text() }}</span>
      }
      <ng-content />
    </label>
    @if (mensajeError(); as error) {
      <span class="mensaje-error">{{ error }}</span>
    }
  `,
})
export class JicCheckBox extends JicEditor<boolean> {
  readonly text = input<string>('');
  readonly enableThreeStateBehavior = input(false);
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  protected alternar(event: MouseEvent): void {
    if (this.readOnly()) {
      event.preventDefault();
      return;
    }
    const v = this.valor();
    const siguiente = this.enableThreeStateBehavior() ? (v === true ? false : v === false ? null : true) : v !== true;
    this.fijarValor(siguiente, event);
    // El tercer estado no existe en el checkbox nativo: se iguala a mano para que lectores de pantalla digan lo mismo.
    (event.target as HTMLInputElement).checked = siguiente === true;
  }

  protected override estaVacio(): boolean {
    return false;
  }
}

export const JicCheckBoxModule = [JicCheckBox] as const;
