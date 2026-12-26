import { ChangeDetectionStrategy, Component, TemplateRef, booleanAttribute, contentChild, input, viewChild } from '@angular/core';
import { JicTemplate } from './plantilla';

/**
 * `<jici-item>` / `<jici-toolbar-item>`: la entrada de una barra. Lo que lleva adentro (o su `*jicTemplate`) no se pinta
 * aquí: lo pinta la barra donde toque, en la fila o en el menú ⋮. Sin contenido, la barra arma `widget` con `options`.
 */
@Component({
  selector: 'jici-item, jici-toolbar-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-template #contenido><ng-content /></ng-template>`,
})
export class JicItem {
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
}
