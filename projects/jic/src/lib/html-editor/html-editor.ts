import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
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
import { JicIcono } from '../nucleo/icono';
import { JicEditor } from '../nucleo/editor';
import { JicItem } from '../nucleo/item';
import { Medida, aCss } from '../nucleo/medida';
import { limpiarHtml } from './limpiar';

type Boton = { icono: string; texto: string; comando?: string; bloque?: string; espejo?: boolean };
type Valor = string | number | boolean;
type Entrada = { nombre: string; valores?: readonly Valor[] };

/** Los botones de la barra con los nombres de DevExtreme. Los que no traen `comando` los resuelve `aplicar`. */
const BOTONES: Record<string, Boton> = {
  undo: { icono: 'undo', texto: 'Deshacer', comando: 'undo' },
  redo: { icono: 'redo', texto: 'Rehacer', comando: 'redo' },
  bold: { icono: 'bold', texto: 'Negrita', comando: 'bold' },
  italic: { icono: 'italic', texto: 'Cursiva', comando: 'italic' },
  underline: { icono: 'underline', texto: 'Subrayado', comando: 'underline' },
  strike: { icono: 'strikethrough', texto: 'Tachado', comando: 'strikeThrough' },
  alignLeft: { icono: 'align-left', texto: 'Alinear a la izquierda', comando: 'justifyLeft' },
  alignCenter: { icono: 'align-center', texto: 'Centrar', comando: 'justifyCenter' },
  alignRight: { icono: 'align-left', texto: 'Alinear a la derecha', comando: 'justifyRight', espejo: true },
  alignJustify: { icono: 'align-justify', texto: 'Justificar', comando: 'justifyFull' },
  orderedList: { icono: 'sort-numeric-down', texto: 'Lista numerada', comando: 'insertOrderedList' },
  bulletList: { icono: 'list', texto: 'Lista con viñetas', comando: 'insertUnorderedList' },
  blockquote: { icono: 'quote-right', texto: 'Cita', bloque: 'blockquote' },
  codeBlock: { icono: 'code-simple', texto: 'Bloque de código', bloque: 'pre' },
  clear: { icono: 'eraser', texto: 'Quitar formato', comando: 'removeFormat' },
  color: { icono: 'palette', texto: 'Color del texto' },
  background: { icono: 'fill', texto: 'Color de fondo' },
  link: { icono: 'link', texto: 'Enlace' },
  image: { icono: 'picture', texto: 'Imagen' },
  insertTable: { icono: 'table-layout', texto: 'Insertar tabla' },
  deleteTable: { icono: 'trash', texto: 'Borrar tabla' },
  insertRowAbove: { icono: 'arrow-to-top', texto: 'Fila arriba' },
  insertRowBelow: { icono: 'arrow-to-bottom', texto: 'Fila abajo' },
  deleteRow: { icono: 'table-rows', texto: 'Borrar fila' },
  insertColumnLeft: { icono: 'arrow-to-left', texto: 'Columna a la izquierda' },
  insertColumnRight: { icono: 'arrow-to-right', texto: 'Columna a la derecha' },
  deleteColumn: { icono: 'table-columns', texto: 'Borrar columna' },
  codeView: { icono: 'square-code', texto: 'Ver el HTML' },
};
const PANELES = new Set(['color', 'background', 'link', 'image', 'insertTable']);
const DE_TABLA = new Set([
  'deleteTable',
  'insertRowAbove',
  'insertRowBelow',
  'deleteRow',
  'insertColumnLeft',
  'insertColumnRight',
  'deleteColumn',
]);
const SIN_ESTADO = new Set(['undo', 'redo', 'removeFormat']);

/** Las listas de la barra y sus valores cuando el ítem no trae `acceptedValues` (los de DevExtreme). */
const LISTAS: Record<string, { texto: string; propiedad?: string; valores: readonly Valor[] }> = {
  size: { texto: 'Tamaño', propiedad: 'font-size', valores: ['8pt', '10pt', '12pt', '14pt', '18pt', '24pt', '36pt'] },
  font: {
    texto: 'Fuente',
    propiedad: 'font-family',
    valores: ['Arial', 'Courier New', 'Georgia', 'Impact', 'Lucida Console', 'Tahoma', 'Times New Roman', 'Verdana'],
  },
  header: { texto: 'Encabezado', valores: [false, 1, 2, 3, 4, 5] },
};

/** Colores del contenido, no del tema: el texto guardado debe verse igual impreso y en cualquier pantalla. */
// prettier-ignore
const COLORES = [
  '#000000', '#434343', '#666666', '#999999', '#cccccc', '#ffffff',
  '#c0392b', '#e67e22', '#f1c40f', '#27ae60', '#2980b9', '#8e44ad',
  '#f5b7b1', '#fad7a0', '#f9e79f', '#abebc6', '#aed6f1', '#d7bde2',
];
const IMAGEN_MAXIMA = 2 * 1024 * 1024;
const IMAGEN_VALIDA = /^(https?:|data:image\/(png|jpe?g|gif|webp);base64,|\/)/i;

/** `<dxo-toolbar>` dentro de `<jic-html-editor>`: sus `jici-item name="bold"`… son los botones. */
@Directive({ selector: 'jico-toolbar' })
export class JicHtmlEditorToolbar {
  readonly items = contentChildren(JicItem);
}

/**
 * `<dx-html-editor>` sin dependencias: un área editable con la barra completa de DevExtreme (formatos, listas, tamaño,
 * fuente, encabezados, colores, enlace, imagen, tablas) sobre los comandos de edición del navegador. Las tablas se
 * editan sobre el DOM, así que esos cambios no entran a Deshacer. El HTML que entra pasa por `limpiarHtml`.
 * El área lleva corrector ortográfico en español y la clase `ql-editor` de DevExtreme.
 */
@Component({
  selector: 'jic-html-editor',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicHtmlEditor) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono],
  host: { '[style.block-size]': 'altoCss()', '[class.invalido]': 'invalido()' },
  styles: `
    :host {
      position: relative;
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
    .barra :is(button, select) {
      block-size: calc(var(--jic-alto) - 4px);
      border: 0;
      border-radius: var(--jic-radio);
      background: none;
      color: var(--jic-texto-secundario);
      font: inherit;
      cursor: pointer;
    }
    .barra button {
      display: inline-grid;
      place-items: center;
      inline-size: calc(var(--jic-alto) - 4px);
    }
    .barra select {
      max-inline-size: 9em;
      padding-inline: 4px;
    }
    .barra :is(button, select):hover:not(:disabled) {
      background: var(--jic-hover);
      color: var(--jic-texto);
    }
    .barra :is(button, select):disabled {
      opacity: 0.4;
      cursor: default;
    }
    .barra button[aria-pressed='true'] {
      background: var(--jic-seleccion);
      color: var(--jic-acento);
    }
    .barra :is(button, select):focus-visible {
      outline: 2px solid var(--jic-foco);
    }
    .espejo {
      transform: scaleX(-1);
    }
    .separador {
      align-self: stretch;
      inline-size: 1px;
      margin: 4px;
      background: var(--jic-borde);
    }
    .panel {
      position: absolute;
      inset-block-start: calc(var(--jic-alto) + 8px);
      inset-inline-start: 4px;
      z-index: 1;
      display: grid;
      gap: var(--jic-espacio);
      min-inline-size: 16em;
      padding: var(--jic-espacio);
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-capa);
      box-shadow: var(--jic-sombra-flotante);
    }
    .panel label {
      display: grid;
      gap: 2px;
      color: var(--jic-etiqueta);
      font-size: var(--jic-tam-chico);
    }
    .panel :is(input:not([type='color']), button) {
      block-size: var(--jic-alto);
      padding-inline: var(--jic-relleno-x);
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-fondo-control);
      color: var(--jic-texto);
      font: var(--jic-tam) var(--jic-fuente);
    }
    .panel button {
      cursor: pointer;
    }
    .panel button.principal {
      border-color: var(--jic-acento);
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
    }
    .fila {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      align-items: end;
      gap: var(--jic-espacio);
    }
    .muestras {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 4px;
    }
    .panel .muestras button {
      block-size: 24px;
      padding: 0;
    }
    .aviso {
      color: var(--jic-peligro);
      font-size: var(--jic-tam-chico);
    }
    .ql-editor,
    .fuente {
      flex: 1;
      min-block-size: 0;
      padding: 8px var(--jic-relleno-x);
      overflow: auto;
      outline: none;
    }
    .ql-editor {
      position: relative;
    }
    .fuente {
      border: 0;
      background: none;
      color: inherit;
      font: var(--jic-tam) / 1.5 var(--jic-fuente-mono);
      resize: none;
    }
    .ql-editor:empty::before {
      content: attr(data-placeholder);
      color: var(--jic-texto-secundario);
      pointer-events: none;
    }
    .ql-editor :is(p, ul, ol, blockquote, pre, table) {
      margin: 0 0 4px;
    }
    .ql-editor :is(ul, ol) {
      padding-inline-start: 1.5em;
    }
    .ql-editor blockquote {
      padding-inline-start: 12px;
      border-inline-start: 4px solid var(--jic-borde);
      color: var(--jic-texto-secundario);
    }
    .ql-editor pre {
      padding: 4px 8px;
      border-radius: var(--jic-radio);
      background: var(--jic-hover);
      font-family: var(--jic-fuente-mono);
      white-space: pre-wrap;
    }
    .ql-editor img {
      max-inline-size: 100%;
    }
    .mensaje-error {
      padding: 2px var(--jic-relleno-x) 4px;
      color: var(--jic-peligro);
      font-size: var(--jic-tam-chico);
    }
  `,
  template: `
    @if (entradas().length) {
      <div class="barra" role="toolbar" aria-label="Formato" (pointerdown)="noRobarFoco($event)">
        @for (e of entradas(); track $index) {
          @if (e.nombre === 'separator') {
            <span class="separador" role="separator"></span>
          } @else if (lista(e.nombre); as l) {
            <select
              [attr.aria-label]="l.texto"
              [title]="l.texto"
              [disabled]="bloqueado()"
              [value]="estado()[e.nombre] ?? ''"
              (change)="elegir(e.nombre, $any($event.target).value)"
            >
              <option value="" disabled hidden>{{ l.texto }}</option>
              @for (v of e.valores ?? l.valores; track $index) {
                <option [value]="'' + v">{{ textoDeValor(e.nombre, v) }}</option>
              }
            </select>
          } @else if (boton(e.nombre); as b) {
            <button
              type="button"
              [title]="b.texto"
              [attr.aria-label]="b.texto"
              [attr.aria-pressed]="activos().has(e.nombre) || panel() === e.nombre"
              [attr.aria-haspopup]="esPanel(e.nombre) ? 'dialog' : null"
              [disabled]="deshabilitado(e.nombre)"
              (click)="aplicar(e.nombre)"
            >
              <jic-icono [class.espejo]="b.espejo" [nombre]="b.icono" />
            </button>
          }
        }
      </div>
    }
    @if (panel(); as p) {
      <div class="panel" role="dialog" [attr.aria-label]="boton(p)?.texto" (keydown.escape)="cerrarPanel()">
        @switch (p) {
          @case ('link') {
            <label
              >Dirección <input #url type="url" placeholder="https://" [value]="enlace()" (keydown.enter)="ponerEnlace(url.value)"
            /></label>
            @if (sinSeleccion()) {
              <label>Texto <input class="texto-enlace" (keydown.enter)="ponerEnlace(url.value)" /></label>
            }
            <div class="fila">
              @if (enlace()) {
                <button type="button" (click)="quitarEnlace()">Quitar enlace</button>
              }
              <button type="button" (click)="cerrarPanel()">Cancelar</button>
              <button type="button" class="principal" (click)="ponerEnlace(url.value)">Aplicar</button>
            </div>
          }
          @case ('image') {
            <label>Dirección de la imagen <input #src type="url" placeholder="https://" (keydown.enter)="ponerImagen(src.value)" /></label>
            <input #archivo type="file" accept="image/png,image/jpeg,image/gif,image/webp" hidden (change)="leerImagen(archivo)" />
            @if (aviso(); as a) {
              <span class="aviso" role="alert">{{ a }}</span>
            }
            <div class="fila">
              <button type="button" (click)="archivo.click()">Desde un archivo</button>
              <button type="button" (click)="cerrarPanel()">Cancelar</button>
              <button type="button" class="principal" (click)="ponerImagen(src.value)">Insertar</button>
            </div>
          }
          @case ('insertTable') {
            <div class="fila">
              <label>Filas <input #filas type="number" min="1" max="50" value="3" /></label>
              <label>Columnas <input #columnas type="number" min="1" max="20" value="3" /></label>
            </div>
            <div class="fila">
              <button type="button" (click)="cerrarPanel()">Cancelar</button>
              <button type="button" class="principal" (click)="ponerTabla(+filas.value, +columnas.value)">Insertar</button>
            </div>
          }
          @default {
            <div class="muestras">
              @for (c of colores; track c) {
                <button type="button" [style.background]="c" [title]="c" [attr.aria-label]="c" (click)="pintar(p, c)"></button>
              }
            </div>
            <div class="fila">
              <label>Otro color <input #propio type="color" (change)="pintar(p, propio.value)" /></label>
            </div>
          }
        }
      </div>
    }
    @if (codigo()) {
      <textarea
        class="fuente"
        aria-label="HTML"
        spellcheck="false"
        [value]="fuente"
        (input)="fuente = $any($event.target).value"
      ></textarea>
    }
    <div
      #area
      class="ql-editor"
      role="textbox"
      aria-multiline="true"
      spellcheck="true"
      lang="es"
      [hidden]="codigo()"
      [attr.contenteditable]="readOnly() || disabled() ? 'false' : 'true'"
      [attr.aria-readonly]="readOnly() || null"
      [attr.data-placeholder]="placeholder()"
      (input)="alEscribir($event)"
      (focus)="entrar($event)"
      (blur)="guardarRango(); salir($event)"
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
  /** Como en `editorOptions`: `{ items: ['bold', { name: 'size', acceptedValues: […] }] }`. Un `<jico-toolbar>` adentro gana. */
  readonly toolbar = input<{ items?: (string | { name: string; acceptedValues?: readonly Valor[] })[] } | undefined>();
  readonly onContentReady = output<{ component: JicHtmlEditor; element: HTMLElement }>();

  private readonly barraHija = contentChild(JicHtmlEditorToolbar);
  private readonly area = viewChild.required<ElementRef<HTMLDivElement>>('area');
  private readonly inyector = inject(Injector);
  protected readonly colores = COLORES;
  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly activos = signal<ReadonlySet<string>>(new Set());
  protected readonly estado = signal<Readonly<Record<string, string>>>({});
  protected readonly enTabla = signal(false);
  protected readonly enlace = signal('');
  protected readonly sinSeleccion = signal(true);
  protected readonly panel = signal<string | null>(null);
  protected readonly aviso = signal('');
  protected readonly codigo = signal(false);
  protected readonly bloqueado = computed(() => this.readOnly() || this.disabled() || this.codigo());
  protected readonly entradas = computed<Entrada[]>(() => {
    const hijos = this.barraHija()?.items();
    if (hijos) return hijos.filter((i) => i.name()).map((i) => ({ nombre: i.name()!, valores: i.acceptedValues() }));
    return (this.toolbar()?.items ?? []).map((i) =>
      typeof i === 'string' ? { nombre: i } : { nombre: i.name, valores: i.acceptedValues },
    );
  });
  protected fuente = '';
  private rango: Range | null = null;
  /** Tamaño, fuente o color elegido sin texto seleccionado: se aplica a lo que se escriba enseguida. */
  private pendiente: { propiedad: string; valor: string } | null = null;

  constructor() {
    super();
    // El valor de afuera se pinta sólo si difiere de lo que hay: así no salta el cursor mientras se escribe.
    effect(() => {
      const html = limpiarHtml(this.valor() ?? '');
      const el = this.area().nativeElement;
      if (el.innerHTML !== html) el.innerHTML = html;
    });
    afterNextRender(() => this.onContentReady.emit({ component: this, element: this.elemento }));
  }

  protected campo(): HTMLElement {
    return this.area().nativeElement;
  }

  protected boton(nombre: string): Boton | undefined {
    return BOTONES[nombre];
  }

  protected lista(nombre: string) {
    return LISTAS[nombre];
  }

  protected esPanel(nombre: string): boolean {
    return PANELES.has(nombre);
  }

  protected deshabilitado(nombre: string): boolean {
    if (nombre === 'codeView') return this.readOnly() || this.disabled();
    return this.bloqueado() || (DE_TABLA.has(nombre) && !this.enTabla());
  }

  protected textoDeValor(nombre: string, v: Valor): string {
    if (nombre !== 'header') return String(v);
    return v === false ? 'Texto normal' : `Título ${v}`;
  }

  /** La barra no se lleva el foco del área, salvo las listas, que lo necesitan para abrirse. */
  protected noRobarFoco(event: PointerEvent): void {
    if (!(event.target as Element).closest('select')) event.preventDefault();
  }

  protected guardarRango(): void {
    const sel = getSelection();
    const r = sel?.rangeCount ? sel.getRangeAt(0) : null;
    if (r && this.area().nativeElement.contains(r.commonAncestorContainer)) this.rango = r.cloneRange();
  }

  protected alEscribir(event: Event): void {
    const el = this.area().nativeElement;
    this.convertirMarcas();
    // Un área que quedó sólo con un salto vale vacío, como en DevExtreme.
    const html = el.textContent?.trim() || el.querySelector('li, img, table') ? el.innerHTML : '';
    if (!html && el.innerHTML) el.innerHTML = '';
    this.fijarValor(html, event);
    this.revisarActivos();
  }

  protected aplicar(nombre: string): void {
    if (nombre === 'codeView') return this.alternarCodigo();
    if (PANELES.has(nombre)) return this.abrirPanel(nombre);
    this.restaurar();
    const b = BOTONES[nombre];
    if (DE_TABLA.has(nombre)) this.editarTabla(nombre);
    else if (b.comando) document.execCommand(b.comando);
    // Cita y bloque de código se alternan: dentro de uno, el botón vuelve a párrafo.
    else document.execCommand('formatBlock', false, this.dentroDe(b.bloque!) ? 'p' : b.bloque!);
    this.alEscribir(new Event('input'));
  }

  protected elegir(nombre: string, valor: string): void {
    this.restaurar();
    if (nombre === 'header') document.execCommand('formatBlock', false, valor === 'false' ? 'p' : `h${valor}`);
    else this.estilar(LISTAS[nombre].propiedad!, valor);
    this.alEscribir(new Event('input'));
  }

  protected pintar(cual: string, color: string): void {
    this.cerrarPanel();
    this.estilar(cual === 'color' ? 'color' : 'background-color', color);
    this.alEscribir(new Event('input'));
  }

  protected ponerEnlace(url: string): void {
    const u = url.trim();
    const texto = this.elemento.querySelector<HTMLInputElement>('.texto-enlace')?.value;
    const destino = /^[a-z][a-z0-9+.-]*:|^[/#]/i.test(u) ? u : `https://${u}`;
    this.cerrarPanel();
    // Sólo direcciones web, de correo o de teléfono: un `javascript:` no llega al HTML.
    if (!u || !/^(https?:|mailto:|tel:|[/#])/i.test(destino)) return;
    if (this.rango?.collapsed !== false)
      document.execCommand('insertHTML', false, `<a href="${escapar(destino)}">${escapar(texto || destino)}</a>`);
    else document.execCommand('createLink', false, destino);
    this.alEscribir(new Event('input'));
  }

  protected quitarEnlace(): void {
    const a = this.elementoActual()?.closest('a');
    if (a) this.rango?.selectNodeContents(a);
    this.cerrarPanel();
    document.execCommand('unlink');
    this.alEscribir(new Event('input'));
  }

  protected ponerImagen(src: string): void {
    const s = src.trim();
    if (!IMAGEN_VALIDA.test(s)) return this.aviso.set('Escribe una dirección que empiece con https://');
    this.cerrarPanel();
    document.execCommand('insertImage', false, s);
    this.alEscribir(new Event('input'));
  }

  protected leerImagen(entrada: HTMLInputElement): void {
    const archivo = entrada.files?.[0];
    if (!archivo) return;
    if (archivo.size > IMAGEN_MAXIMA) return this.aviso.set('La imagen pasa de 2 MB: usa una más liviana o su dirección.');
    const lector = new FileReader();
    lector.onload = () => this.ponerImagen(String(lector.result));
    lector.readAsDataURL(archivo);
  }

  protected ponerTabla(filas: number, columnas: number): void {
    const f = Math.min(Math.max(Math.trunc(filas) || 1, 1), 50);
    const c = Math.min(Math.max(Math.trunc(columnas) || 1, 1), 20);
    this.cerrarPanel();
    // Los bordes van en línea para que la tabla se vea igual fuera del editor (impresión, correo).
    const celda = '<td style="border: 1px solid #c8c8c8; padding: 4px 8px"><br></td>';
    const fila = `<tr>${celda.repeat(c)}</tr>`;
    const tabla = `<table style="border-collapse: collapse; width: 100%"><tbody>${fila.repeat(f)}</tbody></table><p><br></p>`;
    document.execCommand('insertHTML', false, tabla);
    this.alEscribir(new Event('input'));
  }

  protected cerrarPanel(): void {
    this.panel.set(null);
    this.restaurar();
  }

  protected revisarActivos(): void {
    this.guardarRango();
    const activos = new Set<string>();
    const consultar = typeof document.queryCommandState === 'function';
    for (const { nombre } of this.entradas()) {
      const b = BOTONES[nombre];
      if (
        b?.bloque ? this.dentroDe(b.bloque) : consultar && b?.comando && !SIN_ESTADO.has(b.comando) && document.queryCommandState(b.comando)
      )
        activos.add(nombre);
    }
    this.activos.set(activos);
    const el = this.elementoActual();
    const titulo = el?.closest('h1, h2, h3, h4, h5, h6');
    const conEstilo = (p: string) =>
      el
        ?.closest<HTMLElement>(`[style*="${p}"]`)
        ?.style.getPropertyValue(p)
        .replace(/^["']|["']$/g, '') ?? '';
    this.estado.set({ header: titulo ? titulo.localName.slice(1) : 'false', size: conEstilo('font-size'), font: conEstilo('font-family') });
    this.enTabla.set(!!el?.closest('td, th'));
    this.enlace.set(el?.closest('a')?.getAttribute('href') ?? '');
    this.sinSeleccion.set(this.rango?.collapsed ?? true);
  }

  private abrirPanel(nombre: string): void {
    this.revisarActivos();
    this.aviso.set('');
    this.panel.set(this.panel() === nombre ? null : nombre);
    afterNextRender(() => this.elemento.querySelector<HTMLElement>('.panel input:not([hidden]), .panel button')?.focus(), {
      injector: this.inyector,
    });
  }

  private alternarCodigo(): void {
    this.panel.set(null);
    if (this.codigo()) this.fijarValor(limpiarHtml(this.fuente), new Event('input'));
    else this.fuente = this.valor() ?? '';
    this.codigo.update((c) => !c);
  }

  /** Devuelve el foco y la selección al área: los botones, listas y paneles se la llevan. */
  private restaurar(): void {
    this.area().nativeElement.focus();
    if (!this.rango) return;
    const sel = getSelection();
    sel?.removeAllRanges();
    sel?.addRange(this.rango);
  }

  private elementoActual(): Element | null {
    const n = this.rango?.startContainer;
    const el = n instanceof Element ? n : (n?.parentElement ?? null);
    return el && this.area().nativeElement.contains(el) ? el : null;
  }

  private dentroDe(etiqueta: string): boolean {
    return !!this.elementoActual()?.closest(etiqueta);
  }

  /**
   * Tamaño, fuente y colores en un `<span style>`. El comando `fontSize` del navegador sólo sabe de 1 a 7, así que se
   * marca con 7 y la marca se cambia por el estilo; sin selección, la marca nace al escribir y la cambia `alEscribir`.
   */
  private estilar(propiedad: string, valor: string): void {
    this.restaurar();
    document.execCommand('styleWithCSS', false, 'false');
    document.execCommand('fontSize', false, '7');
    this.pendiente = { propiedad, valor };
    this.convertirMarcas();
  }

  private convertirMarcas(): void {
    const marcas = this.area().nativeElement.querySelectorAll('font[size="7"]');
    if (!marcas.length || !this.pendiente) return;
    for (const f of Array.from(marcas)) {
      const span = document.createElement('span');
      span.style.setProperty(this.pendiente.propiedad, this.pendiente.valor);
      span.append(...Array.from(f.childNodes));
      f.replaceWith(span);
    }
    this.pendiente = null;
  }

  /** Filas y columnas sobre el DOM: el navegador no trae comandos de tabla. Una celda con `colspan` cuenta como una. */
  private editarTabla(op: string): void {
    const celda = this.elementoActual()?.closest<HTMLTableCellElement>('td, th');
    if (!celda) return;
    const fila = celda.parentElement as HTMLTableRowElement;
    const tabla = celda.closest('table')!;
    const i = celda.cellIndex;
    const vacia = (molde: Element) => {
      const n = molde.cloneNode(false) as HTMLElement;
      n.innerHTML = '<br>';
      return n;
    };
    if (op === 'deleteTable' || (op === 'deleteRow' && tabla.rows.length === 1) || (op === 'deleteColumn' && fila.cells.length === 1)) {
      const despues = tabla.nextSibling ?? tabla.parentNode;
      tabla.remove();
      return this.ponerCursor(despues);
    }
    if (op === 'deleteRow') {
      const vecina = (fila.nextElementSibling ?? fila.previousElementSibling) as HTMLTableRowElement;
      fila.remove();
      return this.ponerCursor(vecina.cells[Math.min(i, vecina.cells.length - 1)]);
    }
    if (op === 'insertRowAbove' || op === 'insertRowBelow') {
      const nueva = fila.cloneNode(false) as HTMLTableRowElement;
      nueva.append(...Array.from(fila.cells).map(vacia));
      fila.parentElement!.insertBefore(nueva, op === 'insertRowAbove' ? fila : fila.nextSibling);
      return;
    }
    const vecina = celda.nextElementSibling ?? celda.previousElementSibling;
    for (const r of Array.from(tabla.rows)) {
      const ref = r.cells[Math.min(i, r.cells.length - 1)];
      if (!ref) continue;
      if (op === 'deleteColumn') ref.remove();
      else r.insertBefore(vacia(ref), op === 'insertColumnLeft' ? ref : ref.nextSibling);
    }
    if (op === 'deleteColumn') this.ponerCursor(vecina);
  }

  /** Tras borrar una fila, columna o tabla, el cursor pasa a lo que quedó al lado. */
  private ponerCursor(nodo: Node | null | undefined): void {
    this.rango = null;
    if (!nodo || !this.area().nativeElement.contains(nodo)) return;
    this.rango = document.createRange();
    this.rango.setStart(nodo, 0);
    this.restaurar();
  }
}

function escapar(texto: string): string {
  return texto.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

export const JicHtmlEditorModule = [JicHtmlEditor, JicHtmlEditorToolbar, JicItem] as const;
