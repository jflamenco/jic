import { ChangeDetectionStrategy, Component, ElementRef, computed, input, signal, viewChild, forwardRef } from '@angular/core';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { JicIcono } from '../nucleo/icono';

export type TextBoxMode = 'text' | 'search' | 'password' | 'email' | 'tel' | 'url';

@Component({
  selector: 'jic-text-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicTextBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  styles: [ESTILOS_CAMPO],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div class="caja" [attr.data-modo]="stylingMode()" [class.foco]="enfocado()" [class.invalido]="invalido()">
        @if (mode() === 'search') {
          <span class="prefijo"><jic-icono nombre="search" /></span>
        }
        <input
          #campo
          [id]="idCampo()"
          [type]="tipo()"
          [value]="valor() ?? ''"
          [placeholder]="placeholderVisible()"
          [readOnly]="readOnly()"
          [disabled]="disabled()"
          [attr.maxlength]="maxLength() ?? null"
          [attr.aria-label]="labelMode() === 'hidden' ? label() || null : null"
          [attr.aria-invalid]="invalido() || null"
          [attr.autocomplete]="mode() === 'password' ? 'current-password' : null"
          (input)="alEscribir($event)"
          (change)="alEscribir($event)"
          (keyup)="alEscribir($event)"
          (blur)="alEscribir($event); salir($event)"
          (focus)="entrar($event)"
          (keydown.enter)="alEnter($event)"
        />
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
        @if (borrable()) {
          <button type="button" class="boton-campo" tabindex="-1" aria-label="Borrar" (click)="borrar($event)">
            <jic-icono nombre="close" />
          </button>
        }
        @if (mode() === 'password') {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            [attr.aria-label]="verClave() ? 'Ocultar' : 'Mostrar'"
            (click)="verClave.set(!verClave())"
          >
            <jic-icono [nombre]="verClave() ? 'eye-crossed' : 'eye'" />
          </button>
        }
        <ng-content />
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>
  `,
})
export class JicTextBox extends JicEditor<string> {
  readonly mode = input<TextBoxMode>('text');
  readonly maxLength = input<number | string | null | undefined>();
  /** Como en DevExtreme: eventos separados por espacio que confirman el valor ('change' por defecto). */
  readonly valueChangeEvent = input<string>('change');
  /** Aceptado por compatibilidad: la máscara llega en una fase posterior. */
  readonly mask = input<string | undefined>();

  protected readonly verClave = signal(false);
  protected readonly tipo = computed(() => {
    const m = this.mode();
    if (m === 'password') return this.verClave() ? 'text' : 'password';
    return m === 'search' ? 'search' : m;
  });
  private readonly eventos = computed(() => new Set(this.valueChangeEvent().split(/\s+/)));
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  protected alEscribir(event: Event): void {
    if (!this.eventos().has(event.type) && !(event.type === 'blur' && this.eventos().has('change'))) return;
    this.fijarValor((event.target as HTMLInputElement).value, event);
  }

  protected alEnter(event: Event): void {
    this.fijarValor((event.target as HTMLInputElement).value, event);
    this.onEnterKey.emit({ component: this, element: this.elemento, event });
  }

  protected borrar(event: Event): void {
    this.fijarValor('', event);
    this.focus();
  }
}

export const JicTextBoxModule = [JicTextBox] as const;
