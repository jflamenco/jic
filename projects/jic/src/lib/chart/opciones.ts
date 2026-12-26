import { Directive, contentChild, input } from '@angular/core';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: las funciones de personalización reciben el punto sin tipo. */

export type TipoDeSerie = 'bar' | 'stackedBar' | 'line' | 'spline';

/** Lo que recibe `customizeText` de una etiqueta y `customizeTooltip`. */
export interface PuntoDeGrafico {
  argument: unknown;
  argumentText: string;
  value: number;
  valueText: string;
  seriesName: string;
  point: { data: any };
}

/** `<dxo-label>` de una serie o de un eje. */
@Directive({ selector: 'jico-label' })
export class JicChartLabel {
  readonly visible = input<boolean | undefined>();
  readonly customizeText = input<((p: PuntoDeGrafico) => string) | undefined>();
  readonly format = input<string | undefined>();
  /** Aceptados: JIC no esconde ni gira las etiquetas largas, las acorta con «…». */
  readonly overlappingBehavior = input<string | undefined>();
  readonly wordWrap = input<string | undefined>();
  readonly textOverflow = input<string | undefined>();
}

/** `<dxi-series>`. Lo que no trae, lo toma de `<dxo-common-series-settings>`. */
@Directive({ selector: 'jici-series' })
export class JicSeries {
  readonly argumentField = input<string | undefined>();
  readonly valueField = input<string | undefined>();
  readonly type = input<TipoDeSerie | (string & {}) | undefined>();
  readonly name = input<string | undefined>();
  readonly color = input<string | undefined>();
  readonly cornerRadius = input<number | undefined>();
  readonly barPadding = input<number | undefined>();
  readonly visible = input(true);
  readonly etiqueta = contentChild(JicChartLabel);
}

@Directive({ selector: 'jico-common-series-settings' })
export class JicCommonSeriesSettings {
  readonly argumentField = input<string | undefined>();
  readonly valueField = input<string | undefined>();
  readonly type = input<TipoDeSerie | (string & {}) | undefined>();
  readonly cornerRadius = input<number | undefined>();
  readonly barPadding = input<number | undefined>();
  readonly etiqueta = contentChild(JicChartLabel);
}

@Directive({ selector: 'jico-argument-axis' })
export class JicArgumentAxis {
  readonly argumentType = input<'datetime' | 'numeric' | 'string' | (string & {}) | undefined>();
  readonly inverted = input(false);
  readonly visible = input(true);
  readonly etiqueta = contentChild(JicChartLabel);
}

/** `<dxo-grid>` de un eje. */
@Directive({ selector: 'jico-grid' })
export class JicChartGrid {
  readonly visible = input(true);
}

@Directive({ selector: 'jico-value-axis, jici-value-axis' })
export class JicValueAxis {
  readonly visible = input(true);
  readonly valueType = input<string | undefined>();
  readonly valueMarginsEnabled = input(true);
  readonly maxValueMargin = input<number | undefined>();
  readonly etiqueta = contentChild(JicChartLabel);
  readonly grilla = contentChild(JicChartGrid);
}

@Directive({ selector: 'jico-legend' })
export class JicLegend {
  readonly visible = input(true);
  readonly verticalAlignment = input<'top' | 'bottom'>('bottom');
  readonly horizontalAlignment = input<'left' | 'center' | 'right'>('center');
}

@Directive({ selector: 'jico-tooltip' })
export class JicChartTooltip {
  readonly enabled = input(false);
  readonly format = input<string | undefined>();
  readonly customizeTooltip = input<((p: PuntoDeGrafico) => { text?: string; html?: string } | undefined) | undefined>();
}

@Directive({ selector: 'jico-size' })
export class JicChartSize {
  readonly height = input<number | undefined>();
  readonly width = input<number | undefined>();
}

/** Aceptado: JIC nunca esconde los ejes ni la leyenda por falta de espacio. */
@Directive({ selector: 'jico-adaptive-layout' })
export class JicAdaptiveLayout {
  readonly width = input<number | undefined>();
  readonly height = input<number | undefined>();
}
