import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  input,
  output,
  viewChild,
  forwardRef,
} from '@angular/core';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { Medida, aCss } from '../nucleo/medida';

@Component({
  selector: 'jic-text-area',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicTextArea) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    ESTILOS_CAMPO,
    `
      .caja {
        align-items: stretch;
      }
      textarea {
        block-size: 100%;
        min-block-size: calc(var(--jic-alto) * 2);
        padding-block: 6px;
        /* Sin el tirador para cambiar el tamaño, como DevExtreme en Fluent. */
        resize: none;
        line-height: 1.43;
      }
      .auto textarea {
        overflow: hidden;
      }
      .etiqueta:not(.arriba) {
        inset-block-start: calc(var(--jic-alto) / 2);
      }
    `,
  ],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div
        class="caja"
        [class.auto]="autoResizeEnabled()"
        [attr.data-modo]="stylingMode()"
        [class.foco]="enfocado()"
        [class.invalido]="invalido()"
        [style.block-size]="altoCss()"
        [style.min-block-size]="minCss()"
        [style.max-block-size]="maxCss()"
      >
        <textarea
          #campo
          class="jic-desplazable"
          [id]="idCampo()"
          [value]="valor() ?? ''"
          [placeholder]="placeholderVisible()"
          [readOnly]="readOnly()"
          [disabled]="disabled()"
          [attr.maxlength]="maxLength() ?? null"
          [attr.aria-invalid]="invalido() || null"
          (input)="alEscribir($event); ajustar()"
          (change)="alEscribir($event)"
          (keyup)="alEscribir($event)"
          (keydown)="onKeyDown.emit({ component: this, element: elemento, event: $event })"
          (focus)="entrar($event)"
          (blur)="alEscribir($event); salir($event)"
        ></textarea>
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>
  `,
})
export class JicTextArea extends JicEditor<string> {
  readonly height = input<Medida>();
  readonly minHeight = input<Medida>();
  readonly maxHeight = input<Medida>();
  readonly maxLength = input<number | string | null | undefined>();
  readonly autoResizeEnabled = input(false, { transform: booleanAttribute });
  readonly valueChangeEvent = input<string>('change');
  readonly onKeyDown = output<{ component: unknown; element: HTMLElement; event: KeyboardEvent }>();

  protected readonly altoCss = computed(() => (this.autoResizeEnabled() ? null : aCss(this.height())));
  protected readonly minCss = computed(() => aCss(this.minHeight()));
  protected readonly maxCss = computed(() => aCss(this.maxHeight()));
  private readonly eventos = computed(() => new Set(this.valueChangeEvent().split(/\s+/)));
  private readonly entrada = viewChild<ElementRef<HTMLTextAreaElement>>('campo');

  constructor() {
    super();
    effect(() => {
      this.valor();
      if (this.autoResizeEnabled()) queueMicrotask(() => this.ajustar());
    });
  }

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  protected alEscribir(event: Event): void {
    if (!this.eventos().has(event.type) && !(event.type === 'blur' && this.eventos().has('change'))) return;
    this.fijarValor((event.target as HTMLTextAreaElement).value, event);
  }

  /** Crece con el texto, entre minHeight y maxHeight. */
  protected ajustar(): void {
    const t = this.entrada()?.nativeElement;
    if (!t || !this.autoResizeEnabled()) return;
    t.style.blockSize = 'auto';
    t.style.blockSize = `${t.scrollHeight}px`;
    t.style.overflowY = this.maxHeight() && t.scrollHeight > t.clientHeight ? 'auto' : 'hidden';
  }
}

export const JicTextAreaModule = [JicTextArea] as const;
