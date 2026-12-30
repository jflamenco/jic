import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  TemplateRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { JicEditor, LabelMode, ValueChangedEvent } from '../nucleo/editor';
import { ItemDeForm, JicFormTab, JicItem, PestanaDeForm, itemDeObjeto } from '../nucleo/item';
import { Medida, aCss, aplicarAtributos } from '../nucleo/medida';
import { JicTemplate } from '../nucleo/plantilla';
import { JicTabs } from '../tabs/tabs';
import { JicWidget } from '../toolbar/widget';
import { ResultadoDeValidacion, validarValor } from '../validacion/reglas';
import { JicValidationGroup, JicValidationRule, ResultadoDeGrupo, Validable, validarEditor, validarTodos } from '../validacion/validator';
import { JicButtonOptions, JicColCountByScreen, JicFormLabel, Pantalla } from './opciones';

export interface FieldDataChangedEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
  element: HTMLElement;
  dataField: string;
  value: unknown;
}

export interface FormEditorEnterKeyEvent {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: any;
  element: HTMLElement;
  dataField: string;
}

type Columnas = number | 'auto';

/** Los cortes de DevExtreme: menos de 768 px es xs, de 992 sm, de 1200 md; desde ahí lg. */
function pantallaPorAncho(ancho: number): Pantalla {
  return ancho < 768 ? 'xs' : ancho < 992 ? 'sm' : ancho < 1200 ? 'md' : 'lg';
}

/** «fechaDeIngreso» → «Fecha De Ingreso», como pone DevExtreme la etiqueta cuando el ítem no trae texto. */
function aEtiqueta(campo: string): string {
  const ultimo = campo.split('.').pop() ?? campo;
  return ultimo
    .replace(/([a-z\d])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/^./, (c) => c.toUpperCase());
}

function leer(datos: Record<string, unknown>, ruta: string): unknown {
  return ruta.split('.').reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), datos);
}

function escribir(datos: Record<string, unknown>, ruta: string, valor: unknown): void {
  const partes = ruta.split('.');
  const ultimo = partes.pop()!;
  let o = datos;
  for (const p of partes) o = (o[p] ??= {}) as Record<string, unknown>;
  o[ultimo] = valor;
}

/** El editor que DevExtreme elige cuando el ítem no dice `editorType`: según el valor que trae el campo. */
function editorPorValor(v: unknown): string {
  return typeof v === 'number' ? 'dxNumberBox' : typeof v === 'boolean' ? 'dxCheckBox' : v instanceof Date ? 'dxDateBox' : 'dxTextBox';
}

const SIN_ETIQUETA_DENTRO = new Set(['dxCheckBox', 'dxSwitch']);

/** Un ítem simple: su etiqueta y su editor (o su contenido). Valida el campo con las reglas del ítem. */
@Component({
  selector: 'jic-campo-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicWidget, NgTemplateOutlet],
  host: {
    class: 'campo',
    '[class]': 'item().cssClass() ?? ""',
    '[class.izquierda]': 'etiquetaFuera() && ubicacion() === "left"',
    '[class.derecha]': 'etiquetaFuera() && ubicacion() === "right"',
    '[class.arriba]': 'etiquetaFuera() && ubicacion() === "top" && !enLinea()',
    '[class.en-linea]': 'etiquetaFuera() && enLinea()',
    '[class.sin-etiqueta]': '!etiquetaFuera()',
  },
  styles: `
    :host {
      display: grid;
      gap: calc(var(--jic-espacio) / 2);
      min-inline-size: 0;
    }
    :host(.izquierda),
    :host(.derecha) {
      grid-template-columns: var(--ancho-etiqueta, max-content) minmax(0, 1fr);
      align-items: center;
      column-gap: calc(var(--jic-espacio) * 2);
    }
    :host(.derecha) .etiqueta {
      order: 2;
    }
    :host(.en-linea) {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
      min-block-size: var(--jic-alto);
    }
    :host(.en-linea) .etiqueta {
      order: 2;
      color: var(--jic-texto);
    }
    :host(.en-linea) .control {
      flex: none;
    }
    :host(.arriba) .etiqueta {
      font-size: var(--jic-tam-chico);
    }
    .etiqueta {
      color: var(--jic-texto-secundario);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .requerido {
      color: var(--jic-peligro);
      margin-inline-start: 2px;
    }
    .control {
      min-inline-size: 0;
    }
    .ayuda {
      margin-block-start: 2px;
      font-size: var(--jic-tam-chico);
      color: var(--jic-texto-secundario);
    }
  `,
  template: `
    @if (etiquetaFuera()) {
      <label class="etiqueta" [style.text-align]="item().etiquetaDeItem().alignment">
        {{ textoEtiqueta() }}
        @if (requerido()) {
          <span class="requerido" aria-hidden="true">{{ form.requiredMark() }}</span>
        }
        @if (dosPuntos()) {
          :
        }
      </label>
    }
    <div class="control">
      @if (item().conContenido()) {
        <ng-container *ngTemplateOutlet="item().plantilla()?.plantilla ?? item().contenido(); context: { $implicit: contexto() }" />
      } @else {
        <ng-container [jicWidget]="tipo()" [jicWidgetOptions]="opciones()" />
      }
      @if (item().helpText()) {
        <div class="ayuda">{{ item().helpText() }}</div>
      }
    </div>
  `,
})
export class JicCampoDeForm implements Validable {
  readonly item = input.required<ItemDeForm>();
  protected readonly form = inject(JicForm);
  private readonly widget = viewChild(JicWidget);
  private validado = false;
  private reiniciando = false;
  private vuelta = 0;

  protected readonly campo = computed(() => this.item().dataField() ?? '');
  protected readonly tipo = computed(() => {
    const t = this.item().editorType();
    return t ?? editorPorValor(untracked(() => leer(this.form.datos(), this.campo())));
  });
  protected readonly textoEtiqueta = computed(() => this.item().etiquetaDeItem().text ?? (this.campo() ? aEtiqueta(this.campo()) : ''));
  protected readonly requerido = computed(
    () =>
      this.form.showRequiredMark() &&
      this.item()
        .reglasDeItem()
        .some((r) => r.type === 'required'),
  );
  /** La etiqueta va dentro del editor en los modos floating y static (no en casillas ni en ítems con contenido). */
  private readonly etiquetaDentro = computed(
    () => ['floating', 'static'].includes(this.form.labelMode()) && !this.item().conContenido() && !SIN_ETIQUETA_DENTRO.has(this.tipo()),
  );
  protected readonly etiquetaFuera = computed(
    () =>
      this.form.labelMode() !== 'hidden' &&
      this.item().etiquetaDeItem().visible !== false &&
      !!this.textoEtiqueta() &&
      !this.etiquetaDentro(),
  );
  /** Con etiquetas dentro de los editores (floating/static), las que quedan fuera (casillas, contenido) van arriba, como las demás. */
  /**
   * Interruptor o casilla con las demás etiquetas dentro de sus editores: la etiqueta va al lado, en la misma altura de un
   * editor, para que la fila no crezca ni se desalinee con las columnas vecinas.
   */
  protected readonly enLinea = computed(
    () => ['floating', 'static'].includes(this.form.labelMode()) && !this.item().conContenido() && SIN_ETIQUETA_DENTRO.has(this.tipo()),
  );
  protected readonly ubicacion = computed(
    () =>
      this.item().etiquetaDeItem().location ?? (['floating', 'static'].includes(this.form.labelMode()) ? 'top' : this.form.labelLocation()),
  );
  protected readonly dosPuntos = computed(
    () => this.ubicacion() !== 'top' && this.form.showColonAfterLabel() && this.item().etiquetaDeItem().showColon !== false,
  );
  protected readonly contexto = computed(() => ({
    component: this.form,
    dataField: this.item().dataField(),
    editorType: this.item().editorType(),
    editorOptions: this.item().editorOptions(),
    name: this.item().name(),
  }));

  protected readonly opciones = computed(() => {
    const f = this.form;
    f.version();
    const it = this.item();
    const eo = it.editorOptions() ?? {};
    const campo = this.campo();
    const o: Record<string, unknown> = {
      ...(SIN_ETIQUETA_DENTRO.has(this.tipo()) ? {} : { width: '100%' }),
      ...eo,
      value: leer(f.datos(), campo) ?? null,
      readOnly: f.readOnly() || eo.readOnly,
      disabled: f.disabled() || it.disabled() || eo.disabled,
      onValueChanged: (e: ValueChangedEvent<unknown>) => {
        eo.onValueChanged?.(e);
        this.alCambiar(e);
      },
      onEnterKey: (e: unknown) => {
        eo.onEnterKey?.(e);
        f.onEditorEnterKey.emit({ component: f, element: f.element(), dataField: campo });
      },
    };
    if (this.etiquetaDentro()) {
      o['label'] = this.textoEtiqueta() + (this.requerido() ? ` ${f.requiredMark()}` : '');
      o['labelMode'] = f.labelMode();
    }
    return o;
  });

  constructor() {
    const quitar = this.form.registrar(this);
    inject(DestroyRef).onDestroy(quitar);
    effect(() => {
      this.item().reglasDeItem();
      untracked(() => this.validado && this.validate());
    });
  }

  editor(): JicEditor<unknown> | undefined {
    return this.widget()?.instancia() as JicEditor<unknown> | undefined;
  }

  /** Como DevExtreme: valida cada cambio de valor, del usuario o del código, menos el vaciado de `reset()`. */
  private alCambiar(e: ValueChangedEvent<unknown>): void {
    const campo = this.campo();
    if (!Object.is(leer(this.form.datos(), campo), e.value)) this.form.cambiar(campo, e.value);
    const delReinicio = this.reiniciando && e.value == null;
    this.reiniciando = false;
    if (!delReinicio) this.validate();
  }

  validate(): ResultadoDeValidacion {
    const it = this.item();
    if (it.conContenido() || !this.campo()) return validarValor([], undefined);
    this.validado = true;
    const datos = this.form.datos();
    const r = validarEditor(
      this.editor(),
      it.reglasDeItem(),
      leer(datos, this.campo()),
      { data: datos, formItem: it },
      this.textoEtiqueta(),
    );
    const vuelta = ++this.vuelta;
    this.mostrar(r);
    r.complete?.then((final) => vuelta === this.vuelta && this.mostrar(final));
    return r;
  }

  reset(): void {
    this.olvidar();
    if (this.campo() && !this.item().conContenido()) this.form.cambiar(this.campo(), null, false);
  }

  /** Quita el mensaje y no valida el vaciado que viene: lo usan `reset()` y un `formData` vacío. */
  olvidar(): void {
    this.vuelta++;
    this.validado = false;
    this.reiniciando = true;
    this.editor()?.errorPropio?.set(null);
  }

  focus(): void {
    this.editor()?.focus?.();
  }

  private mostrar(r: ResultadoDeValidacion): void {
    if (r.status !== 'pending') this.editor()?.errorPropio?.set(r.brokenRule?.message ?? null);
  }
}

/** Un ítem `tabbed`: las pestañas y, debajo, el contenido de la elegida o sus ítems en rejilla. */
@Component({
  selector: 'jic-pestanas-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicTabs, NgTemplateOutlet],
  styles: `
    :host {
      display: grid;
      gap: calc(var(--jic-espacio) * 2);
      min-inline-size: 0;
    }
  `,
  template: `
    <jic-tabs [items]="titulos()" [selectedIndex]="elegida()" (selectedIndexChange)="elegida.set($event)" />
    @if (item().tabs()[elegida()]; as tab) {
      <div class="cuerpo-pestana">
        @if (tab.items().length) {
          <ng-container
            *ngTemplateOutlet="
              rejilla();
              context: { $implicit: tab.items(), cols: form.columnas(tab.colCount() ?? 1, tab.colCountByScreen()) }
            "
          />
        } @else {
          <ng-container *ngTemplateOutlet="tab.plantilla()?.plantilla ?? tab.contenido()" />
        }
      </div>
    }
  `,
})
export class JicPestanasDeForm {
  readonly item = input.required<ItemDeForm>();
  readonly rejilla = input.required<TemplateRef<unknown>>();
  protected readonly form = inject(JicForm);
  protected readonly elegida = signal(0);
  protected readonly titulos = computed(() =>
    this.item()
      .tabs()
      .map((t: PestanaDeForm) => ({ text: t.title(), icon: t.icon(), disabled: t.disabled(), badge: t.badge() })),
  );
}

/**
 * `<dx-form>`: arma los editores de `formData` según sus ítems (o pinta el contenido de cada ítem), en rejilla de
 * `colCount` columnas que se vuelve una sola en pantallas chicas. Escribe en el mismo objeto `formData`, como
 * DevExtreme, y valida sus campos y los validadores que tenga adentro.
 */
@Component({
  selector: 'jic-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicCampoDeForm, JicPestanasDeForm, JicWidget],
  providers: [{ provide: JicValidationGroup, useExisting: forwardRef(() => JicForm) }],
  host: {
    '[class.jic-form]': 'true',
    '[style.inline-size]': 'anchoCss()',
    '[style.display]': 'visible() ? null : "none"',
  },
  styles: `
    :host {
      display: block;
      font: var(--jic-tam) / 1.43 var(--jic-fuente);
      color: var(--jic-texto);
    }
    .rejilla {
      display: grid;
      grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      gap: calc(var(--jic-espacio) * 2) calc(var(--jic-espacio) * 3);
      align-items: start;
    }
    .rejilla.auto {
      grid-template-columns: repeat(auto-fill, minmax(var(--min-col), 1fr));
    }
    .grupo {
      display: grid;
      gap: calc(var(--jic-espacio) * 2);
      min-inline-size: 0;
    }
    .titulo-grupo {
      padding-block-end: var(--jic-espacio);
      border-block-end: 1px solid var(--jic-borde);
      font-size: var(--jic-tam-titulo);
      font-weight: 600;
      color: var(--jic-texto);
    }
    /* Un botón no lleva etiqueta: sólo con etiquetas arriba guarda su alto, para quedar en la línea de los editores vecinos. */
    .boton {
      display: grid;
      gap: calc(var(--jic-espacio) / 2);
      align-content: start;
    }
    .boton.con-espacio::before {
      content: '\\00a0';
      line-height: 1.43;
    }
  `,
  template: `
    <ng-template #rejilla let-items let-cols="cols">
      <div class="rejilla" [class.auto]="cols === 'auto'" [style.--cols]="cols" [style.--min-col.px]="minColWidth()">
        @for (it of items; track it) {
          @if (it.visible()) {
            @switch (it.itemType()) {
              @case ('group') {
                <div class="grupo" [class]="it.cssClass() ?? ''" [style.grid-column]="ocupa(it, cols)">
                  @if (it.caption()) {
                    <div class="titulo-grupo">{{ it.caption() }}</div>
                  }
                  @if (it.items().length) {
                    <ng-container
                      *ngTemplateOutlet="rejilla; context: { $implicit: it.items(), cols: columnas(it.colCount() ?? 1, colCountDe(it)) }"
                    />
                  } @else {
                    <ng-container *ngTemplateOutlet="it.plantilla()?.plantilla ?? it.contenido()" />
                  }
                </div>
              }
              @case ('tabbed') {
                <jic-pestanas-form [item]="it" [rejilla]="rejilla" [class]="it.cssClass() ?? ''" [style.grid-column]="ocupa(it, cols)" />
              }
              @case ('empty') {
                <div [style.grid-column]="ocupa(it, cols)"></div>
              }
              @case ('button') {
                <div
                  class="boton"
                  [class]="it.cssClass() ?? ''"
                  [class.con-espacio]="labelLocation() === 'top' && labelMode() === 'outside'"
                  [style.grid-column]="ocupa(it, cols)"
                  [style.justify-items]="alineacion(it)"
                >
                  <ng-container [jicWidget]="'dxButton'" [jicWidgetOptions]="opcionesDeBoton(it)" />
                </div>
              }
              @default {
                <jic-campo-form [item]="it" [style.grid-column]="ocupa(it, cols)" />
              }
            }
          }
        }
      </div>
    </ng-template>
    <ng-container *ngTemplateOutlet="rejilla; context: { $implicit: elementos(), cols: columnas(colCount(), colCountDeForm()) }" />
  `,
})
export class JicForm {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- el modelo de la pantalla, de cualquier forma.
  readonly formData = model<any>();
  readonly colCount = input<Columnas>(1);
  readonly colCountByScreen = input<Partial<Record<Pantalla, number>>>();
  readonly labelLocation = input<'left' | 'top' | 'right'>('left');
  readonly labelMode = input<LabelMode>('outside');
  readonly showColonAfterLabel = input(true, { transform: booleanAttribute });
  readonly showRequiredMark = input(true, { transform: booleanAttribute });
  readonly requiredMark = input('*');
  readonly readOnly = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly minColWidth = input(200);
  readonly screenByWidth = input<(ancho: number) => Pantalla | string>();
  readonly width = input<Medida>();
  readonly visible = input(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly elementAttr = input<any>();
  /** Aceptados por compatibilidad. */
  readonly validationGroup = input<string>();
  readonly scrollingEnabled = input(false);
  readonly alignItemLabels = input(true);
  readonly alignItemLabelsInAllGroups = input(true);
  readonly showValidationSummary = input(false);

  readonly onFieldDataChanged = output<FieldDataChangedEvent>();
  readonly onEditorEnterKey = output<FormEditorEnterKeyEvent>();
  readonly onInitialized = output<{ component: JicForm; element: HTMLElement }>();
  readonly onContentReady = output<{ component: JicForm; element: HTMLElement }>();

  /** Los ítems como objetos, como el `items` de DevExtreme; sin ellos, los `<jici-item>` de adentro. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly items = input<readonly (string | ItemDeForm | Record<string, any>)[]>();
  private readonly itemsHijos = contentChildren(JicItem);
  /** Los que pone `option('items', […])` desde el código: ganan a `items` y a los hijos. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private readonly itemsDeCodigo = signal<readonly (string | ItemDeForm | Record<string, any>)[] | undefined>(undefined);
  protected readonly elementos = computed<readonly ItemDeForm[]>(
    () => (this.itemsDeCodigo() ?? this.items())?.map(itemDeObjeto) ?? this.itemsHijos(),
  );
  private readonly porPantalla = contentChildren(JicColCountByScreen);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly miembros = new Set<Validable>();
  private readonly anchoVentana = signal(typeof window === 'undefined' ? 1280 : window.innerWidth);

  /** El objeto que se edita; `option('formData', x)` lo cambia sin pasar por la plantilla. */
  readonly datos = linkedSignal<Record<string, unknown>>(() => this.formData() ?? {});
  /** Sube cada vez que un valor cambia dentro del mismo objeto, para que los editores lo vuelvan a leer. */
  readonly version = signal(0);
  protected readonly anchoCss = computed(() => aCss(this.width()));
  protected readonly pantalla = computed<Pantalla>(() => {
    const f = this.screenByWidth();
    const p = f ? f(this.anchoVentana()) : pantallaPorAncho(this.anchoVentana());
    return (['xs', 'sm', 'md', 'lg'].includes(p) ? p : 'lg') as Pantalla;
  });
  /** `<jico-col-count-by-screen>` directo del formulario (no el de un grupo). */
  protected readonly colCountDeForm = computed(() => this.colCountByScreen() ?? this.porPantalla()[0]?.valor());

  get instance(): this {
    return this;
  }

  constructor() {
    const quitar = inject(JicValidationGroup, { optional: true, skipSelf: true })?.registrar({
      validate: () => {
        const r = this.validate();
        return { ...r, value: undefined, validationRules: [], brokenRule: r.brokenRules[0], status: r.status } as ResultadoDeValidacion;
      },
      reset: () => this.resetValues(),
      focus: () => undefined,
    });
    const alCambiarVentana = () => this.anchoVentana.set(window.innerWidth);
    if (typeof window !== 'undefined') window.addEventListener('resize', alCambiarVentana);
    inject(DestroyRef).onDestroy(() => {
      quitar?.();
      if (typeof window !== 'undefined') window.removeEventListener('resize', alCambiarVentana);
    });
    // Alinea las etiquetas de la izquierda de cada rejilla al ancho de la más larga, como DevExtreme.
    afterRenderEffect(() => {
      this.version();
      this.pantalla();
      for (const r of this.elemento.querySelectorAll<HTMLElement>('.rejilla')) {
        const etiquetas = [
          ...r.querySelectorAll<HTMLElement>(':scope > .campo.izquierda > .etiqueta, :scope > .campo.derecha > .etiqueta'),
        ];
        r.style.removeProperty('--ancho-etiqueta');
        if (!etiquetas.length) continue;
        const ancho = Math.max(...etiquetas.map((e) => e.scrollWidth));
        r.style.setProperty('--ancho-etiqueta', `${Math.ceil(ancho)}px`);
      }
    });
    queueMicrotask(() => {
      this.onInitialized.emit({ component: this, element: this.elemento });
      this.onContentReady.emit({ component: this, element: this.elemento });
    });
    afterRenderEffect((limpiar) => limpiar(aplicarAtributos(this.elemento, this.elementAttr())));
    // Como DevExtreme: un formData vacío quita los mensajes, y los editores se vacían sin marcarse.
    effect(() => {
      if (Object.keys(this.datos()).length) return;
      untracked(() => this.miembros.forEach((m) => m instanceof JicCampoDeForm && m.olvidar()));
    });
  }

  columnas(colCount: Columnas, porPantalla?: Partial<Record<Pantalla, number>>): Columnas {
    const p = this.pantalla();
    return porPantalla?.[p] ?? (p === 'xs' ? 1 : colCount);
  }

  protected colCountDe(it: ItemDeForm): Partial<Record<Pantalla, number>> | undefined {
    return it.colCountByScreen() ?? it.porPantalla()?.valor();
  }

  protected ocupa(it: ItemDeForm, cols: Columnas): string {
    const n = it.colSpan() ?? 1;
    return `span ${cols === 'auto' ? n : Math.min(n, cols)}`;
  }

  protected alineacion(it: ItemDeForm): string {
    const a = it.horizontalAlignment() ?? 'right';
    return a === 'left' ? 'start' : a === 'center' ? 'center' : 'end';
  }

  protected opcionesDeBoton(it: ItemDeForm): Record<string, unknown> {
    return it.opcionesDeBotonDeForm();
  }

  /** Lo usa el validador de un campo y los `jic-validator` de adentro (el formulario hace de grupo). */
  registrar(v: Validable): () => void {
    this.miembros.add(v);
    return () => this.miembros.delete(v);
  }

  cambiar(campo: string, valor: unknown, avisar = true): void {
    escribir(this.datos(), campo, valor);
    this.version.update((n) => n + 1);
    if (avisar) this.onFieldDataChanged.emit({ component: this, element: this.elemento, dataField: campo, value: valor });
  }

  validate(): ResultadoDeGrupo {
    return validarTodos([...this.miembros]);
  }

  /** Vacía los campos y quita los mensajes. */
  resetValues(): void {
    for (const v of this.miembros) v.reset();
  }

  reset(): void {
    this.resetValues();
  }

  /** `updateData('campo', valor)` o `updateData({ campo: valor, … })`. */
  updateData(campo: string | object, valor?: unknown): void {
    const cambios = typeof campo === 'string' ? { [campo]: valor } : campo;
    for (const [k, v] of Object.entries(cambios)) this.cambiar(k, v);
  }

  getEditor(campo: string): JicEditor<unknown> | undefined {
    return [...this.miembros].find((m): m is JicCampoDeForm => m instanceof JicCampoDeForm && m.item().dataField() === campo)?.editor();
  }

  option(nombre: string, valor?: unknown): unknown {
    if (nombre === 'formData') {
      if (arguments.length < 2) return this.datos();
      this.formData.set(valor ?? {});
      this.version.update((n) => n + 1);
      return undefined;
    }
    if (nombre.startsWith('formData.')) {
      if (arguments.length < 2) return leer(this.datos(), nombre.slice(9));
      this.cambiar(nombre.slice(9), valor);
      return undefined;
    }
    if (nombre === 'items' && arguments.length > 1) {
      this.itemsDeCodigo.set(valor as readonly Record<string, unknown>[]);
      return undefined;
    }
    const s = (this as unknown as Record<string, unknown>)[nombre];
    return typeof s === 'function' ? (s as () => unknown)() : undefined;
  }

  repaint(): void {}

  updateDimensions(): void {}

  element(): HTMLElement {
    return this.elemento;
  }
}

export const JicFormModule = [
  JicForm,
  JicItem,
  JicFormTab,
  JicFormLabel,
  JicColCountByScreen,
  JicButtonOptions,
  JicValidationRule,
  JicTemplate,
] as const;
