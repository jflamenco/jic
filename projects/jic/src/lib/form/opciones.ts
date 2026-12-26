import { Directive, booleanAttribute, input } from '@angular/core';
import { Medida } from '../nucleo/medida';

export type Pantalla = 'xs' | 'sm' | 'md' | 'lg';

export interface EtiquetaDeItem {
  text?: string;
  visible?: boolean;
  location?: 'left' | 'top' | 'right';
  showColon?: boolean;
  alignment?: 'left' | 'center' | 'right';
}

/** `<dxo-label>` de un ítem de formulario. */
@Directive({ selector: 'jico-label, jico-form-label' })
export class JicFormLabel {
  readonly text = input<string>();
  readonly visible = input<boolean>();
  readonly location = input<EtiquetaDeItem['location']>();
  readonly showColon = input<boolean>();
  readonly alignment = input<EtiquetaDeItem['alignment']>();

  valor(): EtiquetaDeItem {
    return quitarVacios({
      text: this.text(),
      visible: this.visible(),
      location: this.location(),
      showColon: this.showColon(),
      alignment: this.alignment(),
    });
  }
}

/** `<dxo-col-count-by-screen>`: columnas según el ancho de la ventana. */
@Directive({ selector: 'jico-col-count-by-screen, jico-form-col-count-by-screen' })
export class JicColCountByScreen {
  readonly xs = input<number>();
  readonly sm = input<number>();
  readonly md = input<number>();
  readonly lg = input<number>();

  valor(): Partial<Record<Pantalla, number>> {
    return quitarVacios({ xs: this.xs(), sm: this.sm(), md: this.md(), lg: this.lg() });
  }
}

/** `<dxo-button-options>` de un ítem `itemType="button"`: las opciones de `jic-button`. */
@Directive({ selector: 'jico-button-options, jico-form-button-options' })
export class JicButtonOptions {
  readonly text = input<string>();
  readonly type = input<string>();
  readonly stylingMode = input<string>();
  readonly icon = input<string>();
  readonly hint = input<string>();
  readonly width = input<Medida>();
  readonly height = input<Medida>();
  readonly disabled = input(undefined, { transform: (v: unknown) => (v === undefined ? undefined : booleanAttribute(v)) });
  readonly useSubmitBehavior = input<boolean>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- como en devextreme-angular, `[onClick]` es una opción.
  readonly onClick = input<(e: any) => void>();

  valor(): Record<string, unknown> {
    const o: Record<string, unknown> = {};
    for (const k of ['text', 'type', 'stylingMode', 'icon', 'hint', 'width', 'height', 'disabled', 'useSubmitBehavior', 'onClick'] as const)
      o[k] = this[k]();
    return quitarVacios(o);
  }
}

function quitarVacios<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}
