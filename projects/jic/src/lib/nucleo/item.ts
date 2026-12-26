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
  location(): string;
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
  template(): string | TemplateRef<unknown> | undefined;
  contenido(): TemplateRef<unknown> | null;
  plantilla(): JicTemplate | undefined;
}

export type TipoDeItem = 'simple' | 'group' | 'tabbed' | 'empty' | 'button';

/**
 * `<jici-item>` / `<jici-toolbar-item>`: la entrada de una barra o, dentro de `jic-form`, un ítem del formulario (las dos
 * cosas usan la misma etiqueta en DevExtreme). Lo que lleva adentro (o su `*jicTemplate`) no se pinta
 * aquí: lo pinta la barra donde toque, en la fila o en el menú ⋮. Sin contenido, la barra arma `widget` con `options`.
 */
@Component({
  selector: 'jici-item, jici-toolbar-item, jici-data-grid-item, jici-data-grid-toolbar-item, jici-form-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template #contenido><ng-content /></ng-template>`,
})
export class JicItem implements ItemDeBarra {
  readonly location = input<'before' | 'center' | 'after' | (string & {})>('center');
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
export class JicFormTab {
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
