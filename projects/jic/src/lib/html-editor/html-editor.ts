import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  SecurityContext,
  afterNextRender,
  computed,
  contentChild,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { JicIcono } from '../nucleo/icono';
import { JicEditor } from '../nucleo/editor';
import { JicItem } from '../nucleo/item';
import { Medida, aCss } from '../nucleo/medida';

/** Los formatos de la barra que usa HSCloud, con su ícono, su nombre y el comando del navegador que los aplica. */
const FORMATOS: Record<string, { icono: string; texto: string; comando: string }> = {
  bold: { icono: 'bold', texto: 'Negrita', comando: 'bold' },
  italic: { icono: 'italic', texto: 'Cursiva', comando: 'italic' },
  underline: { icono: 'underline', texto: 'Subrayado', comando: 'underline' },
  strike: { icono: 'strikethrough', texto: 'Tachado', comando: 'strikeThrough' },
  orderedList: { icono: 'sort-numeric-down', texto: 'Lista numerada', comando: 'insertOrderedList' },
  bulletList: { icono: 'list', texto: 'Lista con viñetas', comando: 'insertUnorderedList' },
  undo: { icono: 'undo', texto: 'Deshacer', comando: 'undo' },
  redo: { icono: 'redo', texto: 'Rehacer', comando: 'redo' },
  clear: { icono: 'eraser', texto: 'Quitar formato', comando: 'removeFormat' },
};

/** `<dxo-toolbar>` dentro de `<jic-html-editor>`: sus `jici-item name="bold"`… son los botones. */
@Directive({ selector: 'jico-toolbar' })
export class JicHtmlEditorToolbar {
  readonly items = contentChildren(JicItem);
}

/**
 * `<dx-html-editor>` sin dependencias: un área editable con la barra que HSCloud usa (negrita, cursiva, subrayado,
 * listas). El HTML que entra pasa por el sanitizador de Angular. El área lleva corrector ortográfico en español y la
 * clase `ql-editor` de DevExtreme, para que el código que ya la busca siga funcionando.
 */
@Component({
  selector: 'jic-html-editor',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicHtmlEditor) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  host: { '[style.block-size]': 'altoCss()', '[class.invalido]': 'invalido()' },
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: calc(var(--jic-alto) * 3);
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-fondo-control);
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.5 var(--jic-fuente);
    }
    :host(:focus-within) {
      border-color: var(--jic-acento);
      box-shadow: 0 0 0 3px var(--jic-foco);
    }
    :host(.invalido) {
      border-color: var(--jic-peligro);
    }
    :host(.jic-solo-lectura) {
      border-style: dashed;
    }
    .barra {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 2px;
      padding: 4px;
      border-block-end: 1px solid var(--jic-borde);
    }
    .barra button {
      display: inline-grid;
      place-items: center;
      inline-size: calc(var(--jic-alto) - 4px);
      block-size: calc(var(--jic-alto) - 4px);
      border: 0;
      border-radius: var(--jic-radio);
      background: none;
      color: var(--jic-texto-secundario);
      cursor: pointer;
    }
    .barra button:hover {
      background: var(--jic-hover);
      color: var(--jic-texto);
    }
    .barra button[aria-pressed='true'] {
      background: var(--jic-seleccion);
      color: var(--jic-acento);
    }
    .barra button:focus-visible {
      outline: 2px solid var(--jic-foco);
    }
    .separador {
      align-self: stretch;
      inline-size: 1px;
      margin: 4px;
      background: var(--jic-borde);
    }
    .ql-editor {
      position: relative;
      flex: 1;
      min-block-size: 0;
      padding: 8px var(--jic-relleno-x);
      overflow: auto;
      outline: none;
    }
    .ql-editor:empty::before {
      content: attr(data-placeholder);
      color: var(--jic-texto-secundario);
      pointer-events: none;
    }
    .ql-editor :is(p, ul, ol) {
      margin: 0 0 4px;
    }
    .ql-editor :is(ul, ol) {
      padding-inline-start: 1.5em;
    }
    .mensaje-error {
      padding: 2px var(--jic-relleno-x) 4px;
      color: var(--jic-peligro);
      font-size: var(--jic-tam-chico);
    }
  `,
  template: `
    @if (botones().length) {
      <div class="barra" role="toolbar" aria-label="Formato" (pointerdown)="$event.preventDefault()">
        @for (b of botones(); track $index) {
          @if (b === 'separator') {
            <span class="separador" role="separator"></span>
          } @else if (formato(b); as f) {
            <button
              type="button"
              [title]="f.texto"
              [attr.aria-label]="f.texto"
              [attr.aria-pressed]="activos().has(b)"
              [disabled]="readOnly() || disabled()"
              (click)="aplicar(b)"
            >
              <jic-icono [nombre]="f.icono" />
            </button>
          }
        }
      </div>
    }
    <div
      #area
      class="ql-editor"
      role="textbox"
      aria-multiline="true"
      spellcheck="true"
      lang="es"
      [attr.contenteditable]="readOnly() || disabled() ? 'false' : 'true'"
      [attr.aria-readonly]="readOnly() || null"
      [attr.data-placeholder]="placeholder()"
      (input)="alEscribir($event)"
      (focus)="entrar($event)"
      (blur)="salir($event)"
      (keyup)="revisarActivos()"
      (mouseup)="revisarActivos()"
    ></div>
    @if (mensajeError(); as m) {
      <div class="mensaje-error">{{ m }}</div>
    }
  `,
})
export class JicHtmlEditor extends JicEditor<string> {
  readonly height = input<Medida>();
  /** Como en `editorOptions`: `{ items: ['bold', 'italic', …] }`. Un `<jico-toolbar>` adentro gana. */
  readonly toolbar = input<{ items?: (string | { name: string })[] } | undefined>();
  readonly onContentReady = output<{ component: JicHtmlEditor; element: HTMLElement }>();

  private readonly barraHija = contentChild(JicHtmlEditorToolbar);
  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>('area');
  private readonly limpio = inject(DomSanitizer);
  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly activos = signal<ReadonlySet<string>>(new Set());
  protected readonly botones = computed<string[]>(() => {
    const hijos = this.barraHija()?.items();
    if (hijos) return hijos.map((i) => i.name() ?? '').filter(Boolean);
    return (this.toolbar()?.items ?? []).map((i) => (typeof i === 'string' ? i : i.name));
  });

  constructor() {
    super();
    // El valor de afuera se pinta sólo si difiere de lo que hay: así no salta el cursor mientras se escribe.
    effect(() => {
      const html = this.limpio.sanitize(SecurityContext.HTML, this.valor() ?? '') ?? '';
      const el = this.area().nativeElement;
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    afterNextRender(() => this.onContentReady.emit({ component: this, element: this.elemento }));
  }

  protected campo(): HTMLElement {
    return this.area().nativeElement;
  }

  protected formato(nombre: string) {
    return FORMATOS[nombre];
  }

  protected alEscribir(event: Event): void {
    const el = this.area().nativeElement;
    // Un área que quedó sólo con un salto vale vacío, como en DevExtreme.
    const html = el.textContent?.trim() || el.querySelector('li, img') ? el.innerHTML : '';
    if (!html && el.innerHTML) el.innerHTML = '';
    this.fijarValor(html, event);
    this.revisarActivos();
  }

  protected aplicar(nombre: string): void {
    this.area().nativeElement.focus();
    document.execCommand(FORMATOS[nombre].comando);
    this.alEscribir(new Event('input'));
  }

  protected revisarActivos(): void {
    const activos = new Set<string>();
    for (const b of this.botones()) {
      const f = FORMATOS[b];
      if (f && typeof document.queryCommandState === 'function' && document.queryCommandState(f.comando)) activos.add(b);
    }
    this.activos.set(activos);
  }
}

export const JicHtmlEditorModule = [JicHtmlEditor, JicHtmlEditorToolbar, JicItem] as const;
