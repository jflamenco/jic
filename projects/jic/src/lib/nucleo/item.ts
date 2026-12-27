import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  computed,
  contentChild,
  contentChildren,
  forwardRef,
  input,
  numberAttribute,
  viewChild,
} from '@angular/core';
import { JicButtonOptions, JicColCountByScreen, JicFormLabel, EtiquetaDeItem, Pantalla } from '../form/opciones';
import { ValidationRule } from '../validacion/reglas';
import { JicValidationRule } from '../validacion/validator';
import { JicEditor } from './editor';
import { JicTemplate } from './plantilla';

/** Lo que una barra necesita de una entrada: un `jici-item`, o uno que arma el control dueño (p. ej. el buscador de la grilla). */
export interface ItemDeBarra {
  /** Sin valor, `center`; en la grilla, el lugar de su entrada predefinida. */
  location(): string | undefined;
  locateInMenu(): string | undefined;
  widget(): string | undefined;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- las opciones del widget, sean cuales sean.
  options(): any;
  text(): string | undefined;
  name(): string | undefined;
  showText(): string;
  visible(): boolean;
  disabled(): boolean;
  cssClass(): string | undefined;
  menuItemTemplate(): string | TemplateRef<unknown> | undefined;
  itemType?(): string;
  template(): string | TemplateRef<unknown> | undefined;
  contenido(): TemplateRef<unknown> | null;
  plantilla(): JicTemplate | undefined;
}

/** `ratio="1"` o `[ratio]="1"`: los dos valen. */
const aNumero = (v: unknown): number | undefined => (v == null || v === '' ? undefined : Number(v));

export type TipoDeItem = 'simple' | 'group' | 'tabbed' | 'empty' | 'button' | 'separator';

type PlantillaDeItem = { plantilla: TemplateRef<any> } | undefined;

/** Lo que `jic-form` lee de un ítem: un `<jici-item>` o un objeto de `[items]` (como el `items` de DevExtreme). */
export interface ItemDeForm {
  visible(): boolean;
  itemType(): TipoDeItem;
  cssClass(): string | undefined;
  caption(): string | undefined;
  name(): string | undefined;
  items(): readonly ItemDeForm[];
  tabs(): readonly PestanaDeForm[];
  colCount(): number | undefined;
  colCountByScreen(): Partial<Record<Pantalla, number>> | undefined;
  porPantalla(): { valor(): Partial<Record<Pantalla, number>> } | undefined;
  colSpan(): number | undefined;
  dataField(): string | undefined;
  editorType(): string | undefined;
  editorOptions(): any;
  disabled(): boolean;
  helpText(): string | undefined;
  horizontalAlignment(): 'left' | 'center' | 'right' | undefined;
  etiquetaDeItem(): EtiquetaDeItem;
  reglasDeItem(): ValidationRule[];
  conContenido(): boolean;
  opcionesDeBotonDeForm(): Record<string, unknown>;
  plantilla(): PlantillaDeItem;
  contenido(): TemplateRef<unknown> | null;
}

export interface PestanaDeForm {
  title(): string;
  icon(): string | undefined;
  badge(): string | undefined;
  disabled(): boolean;
  colCount(): number | undefined;
  colCountByScreen(): Partial<Record<Pantalla, number>> | undefined;
  items(): readonly ItemDeForm[];
  plantilla(): PlantillaDeItem;
  contenido(): TemplateRef<unknown> | null;
}

/** Un ítem de `[items]` (objeto de DevExtreme o el nombre de un campo) con la misma forma que `<jici-item>`. */
export function itemDeObjeto(entrada: string | ItemDeForm | Record<string, any>): ItemDeForm {
  if (entrada instanceof JicItem) return entrada;
  if (typeof entrada === 'object' && typeof (entrada as ItemDeForm).etiquetaDeItem === 'function') return entrada as ItemDeForm;
  const o: Record<string, any> = typeof entrada === 'string' ? { dataField: entrada } : entrada;
  const reglas = (): ValidationRule[] => {
    const r: ValidationRule[] = [...(o['validationRules'] ?? [])];
    return o['isRequired'] && !r.some((x) => x.type === 'required') ? [{ type: 'required' }, ...r] : r;
  };
  const plantilla = (): PlantillaDeItem => (o['template'] instanceof TemplateRef ? { plantilla: o['template'] } : undefined);
  const hijos = (o['items'] ?? []).map(itemDeObjeto);
  const tabs = (o['tabs'] ?? []).map((t: Record<string, any>): PestanaDeForm => ({
    title: () => t['title'] ?? '',
    icon: () => t['icon'],
    badge: () => t['badge'],
    disabled: () => !!t['disabled'],
    colCount: () => t['colCount'],
    colCountByScreen: () => t['colCountByScreen'],
    items: () => (t['items'] ?? []).map(itemDeObjeto),
    plantilla: () => (t['template'] instanceof TemplateRef ? { plantilla: t['template'] } : undefined),
    contenido: () => null,
  }));
  return {
    visible: () => o['visible'] !== false,
    itemType: () => o['itemType'] ?? 'simple',
    cssClass: () => o['cssClass'],
    caption: () => o['caption'],
    name: () => o['name'],
    items: () => hijos,
    tabs: () => tabs,
    colCount: () => o['colCount'],
    colCountByScreen: () => o['colCountByScreen'],
    porPantalla: () => undefined,
    colSpan: () => o['colSpan'],
    dataField: () => o['dataField'],
    editorType: () => o['editorType'],
    editorOptions: () => o['editorOptions'],
    disabled: () => !!o['disabled'],
    helpText: () => o['helpText'],
    horizontalAlignment: () => o['horizontalAlignment'],
    etiquetaDeItem: () => ({ ...o['label'] }),
    reglasDeItem: reglas,
    conContenido: () => !o['dataField'] || !!plantilla(),
    opcionesDeBotonDeForm: () => o['buttonOptions'] ?? {},
    plantilla,
    contenido: () => null,
  };
}

/**
 * `<jici-item>` / `<jici-toolbar-item>`: la entrada de una barra o, dentro de `jic-form`, un ítem del formulario (las dos
 * cosas usan la misma etiqueta en DevExtreme). Lo que lleva adentro (o su `*jicTemplate`) no se pinta
 * aquí: lo pinta la barra donde toque, en la fila o en el menú ⋮. Sin contenido, la barra arma `widget` con `options`.
 */
@Component({
  selector:
    'jici-item, jici-box-item, jici-toolbar-item, jici-popup-toolbar-item, jici-data-grid-item, jici-data-grid-toolbar-item, jici-form-item, jici-tab-panel-item, jici-accordion-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template #contenido><ng-content /></ng-template>`,
})
export class JicItem implements ItemDeBarra, ItemDeForm {
  readonly location = input<'before' | 'center' | 'after' | (string & {}) | undefined>();
  /** En el popup de edición de la grilla: barra de arriba o de abajo. */
  readonly toolbar = input<'top' | 'bottom'>('top');
  /** `never` (por defecto), `always`, o `auto`: pasa al menú ⋮ cuando no cabe. Otro valor cuenta como `never`. */
  readonly locateInMenu = input<'never' | 'always' | 'auto' | (string & {}) | undefined>('never');
  readonly widget = input<string | undefined>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: las opciones del widget, sean cuales sean.
  readonly options = input<any>();
  readonly text = input<string | undefined>();
  readonly name = input<string | undefined>();
  readonly showText = input<'always' | 'inMenu' | (string & {})>('always');
  readonly visible = input(true);
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly cssClass = input<string | undefined>();
  /** Como ítem de `jic-box`: cuánto crece, su tamaño base y si encoge. */
  readonly ratio = input(undefined, { transform: aNumero });
  readonly baseSize = input(undefined, { transform: (v: unknown) => (v === 'auto' ? ('auto' as const) : aNumero(v)) });
  readonly shrink = input(undefined, { transform: aNumero });
  /** Como pestaña de `jic-tab-panel` o sección de `jic-accordion`. */
  readonly title = input<string>('');
  readonly icon = input<string>();
  readonly badge = input<string>();
  /** En la barra de `jic-html-editor`: los valores de `size`, `font` o `header`. */
  readonly acceptedValues = input<readonly (string | number | boolean)[]>();
  readonly menuItemTemplate = input<string | TemplateRef<unknown> | undefined>();
  readonly template = input<string | TemplateRef<unknown> | undefined>();

  readonly contenido = viewChild.required<TemplateRef<unknown>>('contenido');
  readonly plantilla = contentChild(JicTemplate);

  // ---------- Como ítem de formulario ----------
  readonly itemType = input<TipoDeItem>('simple');
  readonly dataField = input<string>();
  readonly editorType = input<string>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- las opciones del editor, sean cuales sean.
  readonly editorOptions = input<any>();
  readonly colSpan = input(undefined, { transform: (v: unknown) => (v == null ? undefined : numberAttribute(v)) });
  readonly colCount = input(undefined, { transform: (v: unknown) => (v == null ? undefined : numberAttribute(v)) });
  readonly colCountByScreen = input<Partial<Record<Pantalla, number>>>();
  readonly label = input<EtiquetaDeItem>();
  readonly caption = input<string>();
  readonly helpText = input<string>();
  readonly isRequired = input<boolean>();
  readonly validationRules = input<ValidationRule[]>();
  readonly buttonOptions = input<Record<string, unknown>>();
  readonly horizontalAlignment = input<'left' | 'center' | 'right'>();

  readonly items = contentChildren(forwardRef(() => JicItem));
  readonly tabs = contentChildren(forwardRef(() => JicFormTab));
  readonly reglas = contentChildren(JicValidationRule);
  readonly etiqueta = contentChild(JicFormLabel);
  readonly porPantalla = contentChild(JicColCountByScreen);
  readonly opcionesDeBoton = contentChild(JicButtonOptions);
  /** Un editor escrito adentro: entonces el ítem pinta su contenido aunque traiga `dataField`/`editorType`. */
  readonly editorPropio = contentChild(JicEditor, { descendants: true });

  readonly opcionesDeBotonDeForm = computed(() => ({ ...this.buttonOptions(), ...this.opcionesDeBoton()?.valor() }));

  etiquetaDeItem(): EtiquetaDeItem {
    return { ...this.label(), ...this.etiqueta()?.valor() };
  }

  reglasDeItem(): ValidationRule[] {
    const r = [...(this.validationRules() ?? []), ...this.reglas().map((x) => x.regla())];
    return this.isRequired() && !r.some((x) => x.type === 'required') ? [{ type: 'required' }, ...r] : r;
  }

  /** Pinta su contenido (o su `*jicTemplate`) en vez de armar un editor. */
  conContenido(): boolean {
    return !this.dataField() || !!this.plantilla() || !!this.editorPropio();
  }
}

/** `<dxi-tab>` de un ítem `itemType="tabbed"`: su contenido, o sus propios ítems en una rejilla. */
@Component({
  selector: 'jici-tab, jici-form-tab',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template #contenido><ng-content /></ng-template>`,
})
export class JicFormTab implements PestanaDeForm {
  readonly title = input<string>('');
  readonly icon = input<string>();
  readonly badge = input<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly colCount = input(undefined, { transform: (v: unknown) => (v == null ? undefined : numberAttribute(v)) });
  readonly colCountByScreen = input<Partial<Record<Pantalla, number>>>();
  readonly items = contentChildren(JicItem);
  readonly contenido = viewChild.required<TemplateRef<unknown>>('contenido');
  readonly plantilla = contentChild(JicTemplate);
}
