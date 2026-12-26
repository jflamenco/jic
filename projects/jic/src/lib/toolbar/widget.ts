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
  untracked,
} from '@angular/core';
import { JicButton } from '../button/button';
import { JicCheckBox } from '../check-box/check-box';
import { JicDateBox } from '../date-box/date-box';
import { JicNumberBox } from '../number-box/number-box';
import { JicSelectBox } from '../select-box/select-box';
import { JicTabs } from '../tabs/tabs';
import { JicTextBox } from '../text-box/text-box';

/** Los `widget="dx…"` que una barra sabe armar. migrar.mjs lee esta lista para avisar de los que faltan. */
export const WIDGETS: Record<string, Type<unknown>> = {
  dxButton: JicButton,
  dxCheckBox: JicCheckBox,
  dxDateBox: JicDateBox,
  dxNumberBox: JicNumberBox,
  dxSelectBox: JicSelectBox,
  dxTabs: JicTabs,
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
      });
      limpiar(() => {
        suscripciones.forEach((s) => s.unsubscribe());
        ref?.destroy();
        ref = undefined;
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
