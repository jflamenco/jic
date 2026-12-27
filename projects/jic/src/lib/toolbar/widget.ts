import {
  ComponentRef,
  Directive,
  OutputRefSubscription,
  Type,
  ViewContainerRef,
  effect,
  inject,
  input,
  reflectComponentType,
  signal,
  untracked,
} from '@angular/core';
import { JicButton } from '../button/button';
import { JicButtonGroup } from '../button-group/button-group';
import { JicRadioGroup } from '../radio-group/radio-group';
import { JicCheckBox } from '../check-box/check-box';
import { JicDateBox } from '../date-box/date-box';
import { JicNumberBox } from '../number-box/number-box';
import { JicSelectBox } from '../select-box/select-box';
import { JicSwitch } from '../switch/switch';
import { JicTabs } from '../tabs/tabs';
import { JicTagBox } from '../tag-box/tag-box';
import { JicTextArea } from '../text-area/text-area';
import { JicTextBox } from '../text-box/text-box';
import { JicDateRangeBox } from '../date-range-box/date-range-box';
import { JicHtmlEditor } from '../html-editor/html-editor';

/** Los `widget="dx…"` que una barra sabe armar, y los `editorType` de un formulario. migrar.mjs lee esta lista para avisar de los que faltan. */
export const WIDGETS: Record<string, Type<unknown>> = {
  dxButton: JicButton,
  dxButtonGroup: JicButtonGroup,
  dxCheckBox: JicCheckBox,
  dxDateBox: JicDateBox,
  dxDateRangeBox: JicDateRangeBox,
  dxHtmlEditor: JicHtmlEditor,
  dxLookup: JicSelectBox,
  dxNumberBox: JicNumberBox,
  dxRadioGroup: JicRadioGroup,
  dxSelectBox: JicSelectBox,
  dxSwitch: JicSwitch,
  dxTabs: JicTabs,
  dxTagBox: JicTagBox,
  dxTextArea: JicTextArea,
  dxTextBox: JicTextBox,
};

/**
 * `<ng-container [jicWidget]="'dxButton'" [jicWidgetOptions]="{ icon, onClick }" />`: crea el control y le pasa cada opción
 * como input, o como suscripción si es un evento (`onClick`, `onValueChanged`…). Lo que el control no declara se ignora.
 */
@Directive({ selector: '[jicWidget]' })
export class JicWidget {
  readonly jicWidget = input.required<string>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- las opciones de DevExtreme, de cualquier control.
  readonly jicWidgetOptions = input<Record<string, any> | null | undefined>();
  /** Enfoca el control al crearlo (el editor de una celda que se empieza a editar). */
  readonly jicWidgetEnfocar = input(false);
  /** El control creado, para `getEditor()` y para marcarle errores. */
  readonly instancia = signal<unknown>(undefined);

  constructor() {
    const vcr = inject(ViewContainerRef);
    let ref: ComponentRef<Record<string, { subscribe(fn: unknown): OutputRefSubscription }>> | undefined;
    let entradas = new Set<string>();
    let salidas = new Set<string>();
    let suscripciones: OutputRefSubscription[] = [];
    effect((limpiar) => {
      const tipo = WIDGETS[this.jicWidget().replace(/^jic/, 'dx')];
      untracked(() => {
        if (!tipo) return;
        const meta = reflectComponentType(tipo)!;
        entradas = new Set(meta.inputs.map((i) => i.templateName));
        salidas = new Set(meta.outputs.map((o) => o.templateName));
        ref = vcr.createComponent(tipo) as typeof ref;
        // dx-lookup es el combo con búsqueda; creado aquí no lleva la etiqueta jic-lookup que lo activa.
        if (this.jicWidget().endsWith('Lookup') && this.jicWidgetOptions()?.['searchEnabled'] === undefined) {
          ref!.setInput('searchEnabled', true);
        }
        this.instancia.set(ref!.instance);
        const r = ref!;
        (r.instance as unknown as { ajustarEntrada?: (n: string, v: unknown) => boolean }).ajustarEntrada = (n, v) => {
          if (!entradas.has(n)) return false;
          r.setInput(n, v);
          return true;
        };
        const creado = ref!.instance as unknown as { focus?: () => void };
        if (this.jicWidgetEnfocar()) setTimeout(() => creado.focus?.());
      });
      limpiar(() => {
        suscripciones.forEach((s) => s.unsubscribe());
        ref?.destroy();
        ref = undefined;
        this.instancia.set(undefined);
      });
    });
    effect(() => {
      this.jicWidget();
      const opciones = this.jicWidgetOptions() ?? {};
      untracked(() => {
        if (!ref) return;
        suscripciones.forEach((s) => s.unsubscribe());
        suscripciones = [];
        for (const [nombre, valor] of Object.entries(opciones)) {
          if (salidas.has(nombre) && typeof valor === 'function') suscripciones.push(ref.instance[nombre].subscribe(valor));
          else if (entradas.has(nombre)) ref.setInput(nombre, valor);
        }
      });
    });
  }
}
