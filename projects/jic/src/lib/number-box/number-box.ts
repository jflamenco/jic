import { ChangeDetectionStrategy, Component, ElementRef, computed, input, viewChild, forwardRef } from '@angular/core';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { FormatoNumero, decimalesDelFormato, formatearNumero, interpretarNumero } from '../nucleo/formato';
import { JicIcono } from '../nucleo/icono';

/**
 * Número con el `format` de DevExtreme («#,##0.00», «#0.##%»…): formateado mientras no tiene el foco y crudo al editar,
 * para que borrar o corregir una cifra no pelee con los separadores. min/max se aplican al confirmar; flechas y botones
 * suben y bajan por `step`.
 */
@Component({
  selector: 'jic-number-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicNumberBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  styles: [
    ESTILOS_CAMPO,
    `
      input {
        text-align: end;
        font-variant-numeric: tabular-nums;
      }
      .giro {
        display: flex;
        flex-direction: column;
        block-size: calc(var(--jic-alto) - 6px);
      }
      .giro .boton-campo {
        block-size: 50%;
        inline-size: 22px;
        font-size: var(--jic-tam-chico);
      }
    `,
  ],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div class="caja" [attr.data-modo]="stylingMode()" [class.foco]="enfocado()" [class.invalido]="invalido()">
        <input
          #campo
          [id]="idCampo()"
          inputmode="decimal"
          role="spinbutton"
          [value]="texto()"
          [placeholder]="placeholderVisible()"
          [readOnly]="readOnly()"
          [disabled]="disabled()"
          [attr.aria-valuenow]="valor()"
          [attr.aria-valuemin]="min() ?? null"
          [attr.aria-valuemax]="max() ?? null"
          [attr.aria-invalid]="invalido() || null"
          (beforeinput)="filtrar($event)"
          (input)="alEscribir($event)"
          (change)="confirmar($event)"
          (focus)="entrar($event)"
          (blur)="confirmar($event); salir($event)"
          (keydown.arrowup)="paso(1, $event)"
          (keydown.arrowdown)="paso(-1, $event)"
          (keydown.enter)="confirmar($event); onEnterKey.emit({ component: this, element: elemento, event: $event })"
        />
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
        @if (borrable()) {
          <button type="button" class="boton-campo" tabindex="-1" aria-label="Borrar" (click)="fijarValor(null, $event)">
            <jic-icono nombre="close" />
          </button>
        }
        @if (showSpinButtons() && !readOnly()) {
          <span class="giro">
            <button type="button" class="boton-campo" tabindex="-1" aria-label="Subir" (click)="paso(1, $event)">
              <jic-icono nombre="angle-small-up" />
            </button>
            <button type="button" class="boton-campo" tabindex="-1" aria-label="Bajar" (click)="paso(-1, $event)">
              <jic-icono nombre="angle-small-down" />
            </button>
          </span>
        }
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>
  `,
})
export class JicNumberBox extends JicEditor<number> {
  readonly format = input<FormatoNumero>();
  readonly min = input<number | null | undefined>();
  readonly max = input<number | null | undefined>();
  readonly step = input<number>(1);
  readonly showSpinButtons = input(false);
  /** 'input' confirma con cada tecla; por defecto al salir o con Enter, como DevExtreme. */
  readonly valueChangeEvent = input<string>('change');

  protected readonly texto = computed(() => {
    const v = this.valor();
    if (v == null) return '';
    return this.enfocado() ? String(v) : formatearNumero(v, this.format());
  });
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  /** Sólo dígitos, un punto, un signo al inicio y los decimales que permite el formato. */
  protected filtrar(event: InputEvent): void {
    if (!event.data || event.inputType.startsWith('delete')) return;
    const el = event.target as HTMLInputElement;
    const propuesto = el.value.slice(0, el.selectionStart ?? 0) + event.data + el.value.slice(el.selectionEnd ?? 0);
    const decimales = decimalesDelFormato(this.format());
    const patron = decimales === 0 ? /^-?\d*$/ : new RegExp(`^-?\\d*(\\.\\d${decimales == null ? '*' : `{0,${decimales}}`})?$`);
    if (!patron.test(propuesto.replace(/,/g, ''))) event.preventDefault();
  }

  protected alEscribir(event: Event): void {
    if (!this.valueChangeEvent().includes('input')) return;
    const n = interpretarNumero((event.target as HTMLInputElement).value);
    if (n !== null || (event.target as HTMLInputElement).value === '') this.fijarValor(n, event);
  }

  protected confirmar(event: Event): void {
    const el = event.target as HTMLInputElement;
    const n = this.acotar(interpretarNumero(el.value));
    this.fijarValor(n, event);
    // Si el valor no cambió (p. ej. escribió por encima del máximo y quedó igual) el campo vuelve a mostrarlo bien.
    el.value = this.enfocado() && event.type !== 'blur' ? (n == null ? '' : String(n)) : this.texto();
  }

  protected paso(direccion: 1 | -1, event: Event): void {
    if (this.readOnly() || this.disabled()) return;
    event.preventDefault();
    const base = this.valor() ?? 0;
    const decimales = (String(this.step()).split('.')[1] ?? '').length;
    const siguiente = Number((base + direccion * this.step()).toFixed(Math.max(decimales, 0)));
    this.fijarValor(this.acotar(siguiente), event);
  }

  private acotar(n: number | null): number | null {
    if (n == null) return null;
    const min = this.min();
    const max = this.max();
    if (min != null && n < min) return min;
    if (max != null && n > max) return max;
    return n;
  }
}

export const JicNumberBoxModule = [JicNumberBox] as const;
