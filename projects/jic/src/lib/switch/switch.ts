import { ChangeDetectionStrategy, Component, ElementRef, forwardRef, input, viewChild } from '@angular/core';
import { JicEditor } from '../nucleo/editor';

/** `<dx-switch>`: interruptor de sí/no, con los textos opcionales de DevExtreme dentro de la pista. */
@Component({
  selector: 'jic-switch',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicSwitch) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: inline-flex;
      vertical-align: middle;
      align-items: center;
      min-block-size: var(--jic-alto);
      font: var(--jic-tam-chico) / 1 var(--jic-fuente);
    }
    :host(.jic-deshabilitado) {
      opacity: 0.55;
      pointer-events: none;
    }
    button {
      position: relative;
      display: inline-flex;
      align-items: center;
      min-inline-size: calc(var(--jic-alto) * 1.25);
      block-size: calc(var(--jic-alto) * 0.6);
      padding: 0 calc(var(--jic-alto) * 0.6 + 2px) 0 8px;
      border: 1px solid color-mix(in srgb, var(--jic-texto) 35%, var(--jic-borde));
      border-radius: 999px;
      background: color-mix(in srgb, var(--jic-texto) 8%, var(--jic-fondo-control));
      color: var(--jic-texto-secundario);
      cursor: pointer;
      transition:
        background var(--jic-transicion),
        border-color var(--jic-transicion);
    }
    button:focus-visible {
      outline: none;
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    .bola {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-start: 2px;
      inline-size: calc(var(--jic-alto) * 0.6 - 6px);
      block-size: calc(var(--jic-alto) * 0.6 - 6px);
      border-radius: 50%;
      background: var(--jic-fondo-control);
      box-shadow: var(--jic-sombra);
      transition: inset-inline-start var(--jic-transicion);
    }
    button.si {
      justify-content: flex-start;
      padding: 0 8px 0 calc(var(--jic-alto) * 0.6 + 2px);
      border-color: var(--jic-acento);
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
    }
    button.si .bola {
      inset-inline-start: calc(100% - var(--jic-alto) * 0.6 + 4px);
    }
    button.invalido {
      border-color: var(--jic-peligro);
    }
    :host(.jic-solo-lectura) button {
      cursor: default;
    }
  `,
  template: `
    <button
      #campo
      type="button"
      role="switch"
      [id]="idCampo()"
      [class.si]="valor() === true"
      [class.invalido]="invalido()"
      [attr.aria-checked]="valor() === true"
      [attr.aria-label]="label() || null"
      [attr.aria-readonly]="readOnly() || null"
      [disabled]="disabled()"
      (click)="alternar($event)"
      (focus)="entrar($event)"
      (blur)="salir($event)"
    >
      <span class="texto">{{ valor() === true ? switchedOnText() : switchedOffText() }}</span>
      <span class="bola"></span>
    </button>
  `,
})
export class JicSwitch extends JicEditor<boolean> {
  /** DevExtreme pone «ON»/«OFF» en temas viejos; en Fluent van vacíos, como aquí. */
  readonly switchedOnText = input('');
  readonly switchedOffText = input('');
  private readonly boton = viewChild<ElementRef<HTMLButtonElement>>('campo');

  protected campo(): HTMLElement | undefined {
    return this.boton()?.nativeElement;
  }

  protected alternar(event: MouseEvent): void {
    if (!this.readOnly()) this.fijarValor(this.valor() !== true, event);
  }

  protected override estaVacio(): boolean {
    return false;
  }
}

export const JicSwitchModule = [JicSwitch] as const;
