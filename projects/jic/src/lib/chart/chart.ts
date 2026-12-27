import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  contentChild,
  contentChildren,
  inject,
  input,
  signal,
} from '@angular/core';
import { aFecha, formatearFecha, formatearNumero } from '../nucleo/formato';
import {
  JicAdaptiveLayout,
  JicArgumentAxis,
  JicChartGrid,
  JicChartLabel,
  JicChartSize,
  JicChartTooltip,
  JicCommonSeriesSettings,
  JicLegend,
  JicSeries,
  JicValueAxis,
  PuntoDeGrafico,
  TipoDeSerie,
} from './opciones';

/* eslint-disable @typescript-eslint/no-explicit-any -- como DevExtreme: las filas no tienen tipo. */

interface Serie {
  nombre: string;
  color: string;
  tipo: TipoDeSerie;
  campoArg: string;
  campoValor: string;
  radio: number;
  relleno: number;
  etiqueta?: JicChartLabel;
  filas: any[];
}

interface Barra {
  serie: Serie;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  camino: string;
  punto: PuntoDeGrafico;
  etiqueta?: { x: number; y: number; texto: string; ancla: 'start' | 'middle' };
}

interface Linea {
  serie: Serie;
  camino: string;
  puntos: { x: number; y: number; punto: PuntoDeGrafico }[];
}

const MARGEN = 8;
const ALTO_TEXTO = 16;
/** Ancho aproximado de un carácter de la letra chica: alcanza para reservar espacio sin medir en el navegador. */
const ANCHO_LETRA = 6.6;

/**
 * `<dx-chart>` en SVG, para las barras, líneas y curvas que usa HSCloud. Barras con la punta redondeada y 2px de aire
 * entre segmentos apilados, líneas de 2px, marcadores con anillo del color del fondo, una sola escala de valores, cuadrícula
 * tenue, leyenda con muestra de color y tooltip al pasar el mouse (en las líneas, una guía vertical con todas las series).
 * Con `rotated` las barras van acostadas y el primer argumento queda abajo, como en DevExtreme.
 */
@Component({
  selector: 'jic-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: var(--jic-espacio);
      min-inline-size: 0;
      font: var(--jic-tam-chico) / 1.3 var(--jic-fuente);
      color: var(--jic-texto);
    }
    svg {
      display: block;
      overflow: visible;
    }
    .eje {
      fill: var(--jic-texto-secundario);
    }
    .etiqueta {
      fill: var(--jic-texto);
    }
    .cuadricula {
      stroke: var(--jic-borde);
      stroke-width: 1;
    }
    .base {
      stroke: color-mix(in srgb, var(--jic-texto) 25%, transparent);
      stroke-width: 1;
    }
    .barra {
      stroke: var(--jic-fondo);
      stroke-width: 2;
      paint-order: stroke;
    }
    .barra.tenue {
      opacity: 0.45;
    }
    .linea {
      fill: none;
      stroke-width: 2;
      stroke-linejoin: round;
      stroke-linecap: round;
    }
    .marcador {
      stroke: var(--jic-fondo);
      stroke-width: 2;
    }
    .guia {
      stroke: var(--jic-texto-secundario);
      stroke-width: 1;
      stroke-dasharray: 3 3;
    }
    .leyenda {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .leyenda.arriba {
      order: -1;
    }
    .leyenda.centro {
      justify-content: center;
    }
    .leyenda.derecha {
      justify-content: flex-end;
    }
    .leyenda li {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .muestra {
      inline-size: 12px;
      block-size: 12px;
      border-radius: 3px;
    }
    .muestra.de-linea {
      block-size: 3px;
      border-radius: 2px;
    }
    .tooltip {
      position: absolute;
      z-index: 1;
      max-inline-size: 260px;
      padding: 6px 10px;
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-fondo);
      box-shadow: var(--jic-sombra-flotante);
      white-space: pre-line;
      pointer-events: none;
      transform: translate(-50%, calc(-100% - 10px));
    }
    .tooltip .fila {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .tooltip .valor {
      margin-inline-start: auto;
      padding-inline-start: 12px;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
  `,
  template: `
    <svg
      role="img"
      [attr.aria-label]="descripcion()"
      [attr.width]="ancho()"
      [attr.height]="alto()"
      [attr.viewBox]="'0 0 ' + ancho() + ' ' + alto()"
      (pointermove)="mover($event)"
      (pointerleave)="salir()"
    >
      @let g = geometria();
      @if (g) {
        @for (t of g.marcas; track $index) {
          @if (g.cuadricula) {
            <line class="cuadricula" [attr.x1]="t.x1" [attr.y1]="t.y1" [attr.x2]="t.x2" [attr.y2]="t.y2" />
          }
          @if (g.etiquetasValor) {
            <text class="eje" [attr.x]="t.tx" [attr.y]="t.ty" [attr.text-anchor]="t.ancla" dominant-baseline="middle">{{ t.texto }}</text>
          }
        }
        <line class="base" [attr.x1]="g.base.x1" [attr.y1]="g.base.y1" [attr.x2]="g.base.x2" [attr.y2]="g.base.y2" />
        @for (a of g.argumentos; track $index) {
          <text class="eje" [attr.x]="a.x" [attr.y]="a.y" [attr.text-anchor]="a.ancla" dominant-baseline="middle">
            @if (a.texto !== a.completo) {
              <title>{{ a.completo }}</title>
            }
            {{ a.texto }}
          </text>
        }
        @for (b of g.barras; track $index) {
          <path
            class="barra"
            [class.tenue]="activa() !== null && activa() !== b"
            [attr.d]="b.camino"
            [attr.fill]="b.serie.color"
            (pointerenter)="enBarra(b, $event)"
          />
          @if (b.etiqueta) {
            <text
              class="etiqueta"
              [attr.x]="b.etiqueta.x"
              [attr.y]="b.etiqueta.y"
              [attr.text-anchor]="b.etiqueta.ancla"
              dominant-baseline="middle"
            >
              {{ b.etiqueta.texto }}
            </text>
          }
        }
        @if (guia(); as x) {
          <line class="guia" [attr.x1]="x" [attr.y1]="g.area.y" [attr.x2]="x" [attr.y2]="g.area.y + g.area.alto" />
        }
        @for (l of g.lineas; track $index) {
          <path class="linea" [attr.d]="l.camino" [attr.stroke]="l.serie.color" />
          @for (p of l.puntos; track $index) {
            <circle
              class="marcador"
              [attr.cx]="p.x"
              [attr.cy]="p.y"
              [attr.r]="guiaIndice() === $index ? 5 : 4"
              [attr.fill]="l.serie.color"
            />
          }
        }
      }
    </svg>
    @if (leyenda()) {
      <ul
        class="leyenda"
        [class.arriba]="leyendaArriba()"
        [class.centro]="alineacionLeyenda() === 'center'"
        [class.derecha]="alineacionLeyenda() === 'right'"
      >
        @for (s of series(); track s.nombre) {
          <li><span class="muestra" [class.de-linea]="!esBarra(s)" [style.background]="s.color"></span>{{ s.nombre }}</li>
        }
      </ul>
    }
    @if (tooltip(); as t) {
      <div class="tooltip" role="tooltip" [style.left.px]="t.x" [style.top.px]="t.y">
        @if (t.html) {
          <div [innerHTML]="t.html"></div>
        } @else if (t.filas) {
          <div>{{ t.titulo }}</div>
          @for (f of t.filas; track $index) {
            <div class="fila">
              <span class="muestra" [style.background]="f.color"></span>{{ f.nombre }}<span class="valor">{{ f.valor }}</span>
            </div>
          }
        } @else {
          {{ t.texto }}
        }
      </div>
    }
  `,
})
export class JicChart {
  readonly dataSource = input<any[] | null | undefined>();
  readonly rotated = input(false);
  readonly size = input<{ height?: number; width?: number } | undefined>();
  readonly seriesTemplate = input<{ nameField: string } | undefined>();
  /** Aceptados por compatibilidad. */
  readonly animation = input<unknown>();
  readonly palette = input<string | string[] | undefined>();
  readonly title = input<string | undefined>();
  /** Como DevExtreme: el espacio entre grupos de barras, en fracción de la banda. `barPadding` de la serie achica cada barra dentro de su grupo. */
  readonly barGroupPadding = input(0.3);

  private readonly hijos = contentChildren(JicSeries);
  private readonly comunes = contentChild(JicCommonSeriesSettings);
  private readonly ejeArg = contentChild(JicArgumentAxis);
  private readonly ejeValor = contentChild(JicValueAxis);
  private readonly leyendaOpc = contentChild(JicLegend);
  private readonly tooltipOpc = contentChild(JicChartTooltip);
  private readonly tamano = contentChild(JicChartSize);
  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly ancho = signal(0);
  protected readonly alto = computed(() => this.size()?.height ?? this.tamano()?.height() ?? 400);
  protected readonly activa = signal<Barra | null>(null);
  protected readonly guiaIndice = signal<number | null>(null);
  protected readonly tooltip = signal<{
    x: number;
    y: number;
    texto?: string;
    html?: string;
    titulo?: string;
    filas?: { color: string; nombre: string; valor: string }[];
  } | null>(null);

  constructor() {
    const medir = () => this.ancho.set((this.size()?.width ?? this.tamano()?.width() ?? Math.round(this.elemento.clientWidth)) || 300);
    const obs = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(medir);
    obs?.observe(this.elemento);
    queueMicrotask(medir);
    inject(DestroyRef).onDestroy(() => obs?.disconnect());
  }

  get instance(): this {
    return this;
  }

  protected readonly series = computed<Serie[]>(() => {
    const datos = this.dataSource() ?? [];
    const c = this.comunes();
    const base = (s?: JicSeries) => ({
      tipo: (s?.type() ?? c?.type() ?? 'bar') as TipoDeSerie,
      campoArg: s?.argumentField() ?? c?.argumentField() ?? 'arg',
      campoValor: s?.valueField() ?? c?.valueField() ?? 'val',
      radio: s?.cornerRadius() ?? c?.cornerRadius() ?? 4,
      relleno: s?.barPadding() ?? c?.barPadding() ?? 0,
      etiqueta: s?.etiqueta() ?? c?.etiqueta(),
    });
    const plantilla = this.seriesTemplate();
    const lista = plantilla
      ? [...new Set(datos.map((d) => d?.[plantilla.nameField]))].map((nombre) => ({
          ...base(),
          nombre: String(nombre ?? ''),
          color: undefined as string | undefined,
          filas: datos.filter((d) => d?.[plantilla.nameField] === nombre),
        }))
      : this.hijos()
          .filter((s) => s.visible())
          .map((s, i) => ({ ...base(s), nombre: s.name() ?? `Serie ${i + 1}`, color: s.color(), filas: datos }));
    return lista.map((s, i) => ({ ...s, color: s.color ?? `var(--jic-serie-${(i % 8) + 1})` }));
  });

  protected readonly leyenda = computed(() => {
    const o = this.leyendaOpc();
    return o ? o.visible() && this.series().length > 0 : this.series().length > 1;
  });
  protected readonly leyendaArriba = computed(() => this.leyendaOpc()?.verticalAlignment() === 'top');
  protected readonly alineacionLeyenda = computed(() => this.leyendaOpc()?.horizontalAlignment() ?? 'center');
  protected readonly descripcion = computed(
    () =>
      this.title() ??
      `Gráfico de ${this.series()
        .map((s) => s.nombre)
        .join(', ')}`,
  );

  protected esBarra(s: Serie): boolean {
    return s.tipo === 'bar' || s.tipo === 'stackedBar';
  }

  /** Los argumentos en el orden de los datos (sin repetir) y si el eje es continuo (fechas o números con líneas). */
  private readonly argumentos = computed(() => {
    const series = this.series();
    const valores: unknown[] = [];
    const vistos = new Set<unknown>();
    for (const s of series)
      for (const f of s.filas) {
        const a = f?.[s.campoArg];
        const k = a instanceof Date ? a.getTime() : a;
        if (!vistos.has(k)) {
          vistos.add(k);
          valores.push(a);
        }
      }
    const tipo = this.ejeArg()?.argumentType();
    const continuo =
      !series.some((s) => this.esBarra(s)) &&
      (tipo === 'datetime' || tipo === 'numeric' || (tipo === undefined && valores.length > 0 && valores.every((v) => v instanceof Date)));
    const fecha = continuo && (tipo === 'datetime' || valores[0] instanceof Date || typeof valores[0] === 'string');
    const numero = (v: unknown) => (fecha ? (aFecha(v as string)?.getTime() ?? NaN) : Number(v));
    if (continuo) valores.sort((a, b) => numero(a) - numero(b));
    return { valores, continuo, fecha, numero };
  });

  protected textoArgumento(v: unknown): string {
    const a = this.argumentos();
    if (a.fecha) {
      const f = aFecha(v as string);
      if (!f) return '';
      const nums = a.valores.map(a.numero);
      const lapso = Math.max(...nums) - Math.min(...nums);
      return formatearFecha(f, lapso < 864e5 ? 'HH:mm' : lapso <= 3 * 864e5 ? 'dd/MM HH:mm' : 'dd/MM');
    }
    if (typeof v === 'number') return formatearNumero(v);
    return v == null ? '' : String(v);
  }

  private textoValor(v: number, formato?: string): string {
    return formatearNumero(v, formato ?? (Number.isInteger(v) ? '#,##0' : '#,##0.##'));
  }

  private punto(s: Serie, fila: any, valor: number): PuntoDeGrafico {
    const argument = fila?.[s.campoArg];
    return {
      argument,
      argumentText: this.textoArgumento(argument),
      value: valor,
      valueText: this.textoValor(valor, this.tooltipOpc()?.format()),
      seriesName: s.nombre,
      point: { data: fila },
    };
  }

  protected readonly geometria = computed(() => {
    const ancho = this.ancho();
    const alto = this.alto();
    const series = this.series();
    const args = this.argumentos();
    if (!ancho || !series.length || !args.valores.length) return null;
    const rot = this.rotated();
    const eje = this.ejeValor();
    const verValores = (eje?.visible() ?? true) && (eje?.etiqueta()?.visible() ?? true);
    const cuadricula = (eje?.visible() ?? true) ? (eje?.grilla()?.visible() ?? true) : (eje?.grilla()?.visible() ?? false);
    const clave = (a: unknown) => (a instanceof Date ? a.getTime() : a);
    const indiceDe = new Map(args.valores.map((a, i) => [clave(a), i]));

    // Dominio de valores: con barras parte de cero; apiladas, suma por argumento.
    const hayBarras = series.some((s) => this.esBarra(s));
    const apiladas = series.some((s) => s.tipo === 'stackedBar');
    const valores: number[] = [];
    const pilas = new Map<unknown, number>();
    for (const s of series)
      for (const f of s.filas) {
        const v = Number(f?.[s.campoValor]);
        if (!Number.isFinite(v)) continue;
        if (s.tipo === 'stackedBar') pilas.set(clave(f[s.campoArg]), (pilas.get(clave(f[s.campoArg])) ?? 0) + v);
        else valores.push(v);
      }
    valores.push(...pilas.values());
    let min = Math.min(...valores, hayBarras ? 0 : Infinity);
    let max = Math.max(...valores, hayBarras ? 0 : -Infinity);
    if (min === max) [min, max] = [min - 1, max + 1];
    if (eje?.maxValueMargin() != null && (eje?.valueMarginsEnabled() ?? true)) max += (max - min) * eje.maxValueMargin()!;
    const marcas = marcasBonitas(min, max, Math.max(2, Math.floor((rot ? ancho : alto) / 70)));
    if (!hayBarras || min < 0) min = Math.min(min, marcas[0]);
    max = Math.max(max, marcas[marcas.length - 1]);
    const textoMarca = (v: number) => this.textoValor(v, eje?.etiqueta()?.format());

    // Márgenes: etiquetas de argumentos y de valores, y el texto de las barras que va al final.
    const textosArg = args.valores.map((a) => this.textoArgumento(a));
    const largoArg = Math.max(...textosArg.map((t) => t.length));
    const conEtiquetas = series.some((s) => this.esBarra(s) && s.etiqueta?.visible());
    const anchoEtiquetaBarra = conEtiquetas ? 64 : 0;
    const anchoValores = verValores && !rot ? Math.max(...marcas.map((m) => textoMarca(m).length)) * ANCHO_LETRA + MARGEN : 0;
    const maxCaracteresArg = rot ? Math.max(4, Math.floor(Math.min(ancho * 0.4, 180) / ANCHO_LETRA)) : Infinity;
    const izquierda = rot ? Math.min(largoArg, maxCaracteresArg) * ANCHO_LETRA + MARGEN : anchoValores;
    const abajo = rot ? (verValores ? ALTO_TEXTO + 4 : 0) : ALTO_TEXTO + 6;
    const area = {
      x: izquierda + 2,
      y: MARGEN,
      ancho: Math.max(10, ancho - izquierda - 2 - MARGEN - (rot ? anchoEtiquetaBarra : 0)),
      alto: Math.max(10, alto - MARGEN - abajo - (!rot && conEtiquetas ? ALTO_TEXTO : 0)),
    };
    if (!rot && conEtiquetas) area.y += ALTO_TEXTO;

    // Escalas: la de valores, y la de argumentos (bandas para barras; continua o por índice para líneas).
    const largoValor = rot ? area.ancho : area.alto;
    const aValor = (v: number) => ((v - min) / (max - min)) * largoValor;
    const n = args.valores.length;
    const invertido = this.ejeArg()?.inverted() ?? false;
    const nums = args.continuo ? args.valores.map(args.numero) : [];
    const [desde, hasta] = args.continuo ? [Math.min(...nums), Math.max(...nums)] : [0, 0];
    const largoArgEje = rot ? area.alto : area.ancho;
    const banda = largoArgEje / n;
    /** Centro del argumento i a lo largo de su eje, desde el origen del área. */
    const centro = (i: number) => {
      if (args.continuo) return hasta === desde ? largoArgEje / 2 : ((nums[i] - desde) / (hasta - desde)) * largoArgEje;
      const j = rot !== invertido ? n - 1 - i : i; // acostadas: el primero abajo, como DevExtreme
      return hayBarras ? banda * (j + 0.5) : n === 1 ? largoArgEje / 2 : (j / (n - 1)) * largoArgEje;
    };
    /** De (posición en el eje de argumentos, valor) a coordenadas del SVG. */
    const xy = (pa: number, pv: number) => (rot ? { x: area.x + pv, y: area.y + pa } : { x: area.x + pa, y: area.y + area.alto - pv });

    const cero = aValor(Math.max(min, Math.min(0, max)));
    const salida = {
      area,
      cuadricula,
      etiquetasValor: verValores,
      base: rot
        ? { x1: area.x + cero, y1: area.y, x2: area.x + cero, y2: area.y + area.alto }
        : { x1: area.x, y1: area.y + area.alto - cero, x2: area.x + area.ancho, y2: area.y + area.alto - cero },
      marcas: marcas
        .filter((m) => m >= min && m <= max)
        .map((m) => {
          const p = aValor(m);
          return rot
            ? {
                x1: area.x + p,
                y1: area.y,
                x2: area.x + p,
                y2: area.y + area.alto,
                tx: area.x + p,
                ty: area.y + area.alto + 12,
                ancla: 'middle',
                texto: textoMarca(m),
              }
            : {
                x1: area.x,
                y1: area.y + area.alto - p,
                x2: area.x + area.ancho,
                y2: area.y + area.alto - p,
                tx: area.x - MARGEN,
                ty: area.y + area.alto - p,
                ancla: 'end',
                texto: textoMarca(m),
              };
        }),
      argumentos: [] as { x: number; y: number; ancla: string; texto: string; completo: string }[],
      barras: [] as Barra[],
      lineas: [] as Linea[],
      centros: args.valores.map((_, i) => xy(centro(i), 0)),
    };

    // Etiquetas de argumentos: acostadas, una por banda; paradas, las que quepan sin pisarse.
    if (this.ejeArg()?.visible() ?? true) {
      const paso = rot ? 1 : Math.max(1, Math.ceil(n / Math.max(1, Math.floor(area.ancho / Math.max(48, largoArg * ANCHO_LETRA + 12)))));
      textosArg.forEach((t, i) => {
        if (i % paso) return;
        const p = xy(centro(i), 0);
        const corto = t.length > maxCaracteresArg ? `${t.slice(0, maxCaracteresArg - 1)}…` : t;
        salida.argumentos.push(
          rot
            ? { x: area.x - MARGEN, y: p.y, ancla: 'end', texto: corto, completo: t }
            : {
                x: p.x,
                y: area.y + area.alto + 12,
                ancla: args.continuo && i === 0 ? 'start' : args.continuo && i === n - 1 ? 'end' : 'middle',
                texto: corto,
                completo: t,
              },
        );
      });
    }

    // Barras: las agrupadas se reparten la banda; las apiladas comparten una columna.
    const deBarras = series.filter((s) => this.esBarra(s));
    const columnas = apiladas ? 1 : deBarras.length;
    const acumulado = new Map<unknown, number>();
    deBarras.forEach((s, k) => {
      const fraccion = (v: number) => 1 - Math.min(0.9, Math.max(0, v));
      const grosorGrupo = banda * fraccion(this.barGroupPadding());
      const columna = grosorGrupo / columnas;
      const grosor = columna * fraccion(s.relleno);
      const ultimaDeLaPila = (a: unknown) => deBarras.slice(k + 1).every((o) => !o.filas.some((f) => clave(f[o.campoArg]) === clave(a)));
      for (const f of s.filas) {
        const v = Number(f?.[s.campoValor]);
        const i = indiceDe.get(clave(f?.[s.campoArg]));
        if (!Number.isFinite(v) || i === undefined) continue;
        const previo = s.tipo === 'stackedBar' ? (acumulado.get(clave(f[s.campoArg])) ?? 0) : 0;
        if (s.tipo === 'stackedBar') acumulado.set(clave(f[s.campoArg]), previo + v);
        const p0 = aValor(previo),
          p1 = aValor(previo + v);
        const desdeV = Math.min(p0, p1),
          hastaV = Math.max(p0, p1);
        const inicioBanda = centro(i) - grosorGrupo / 2 + (apiladas ? 0 : k * columna) + (columna - grosor) / 2;
        const radio = s.tipo === 'stackedBar' && !ultimaDeLaPila(f[s.campoArg]) ? 0 : Math.min(s.radio, grosor / 2, hastaV - desdeV);
        const b: Barra = {
          serie: s,
          ...(rot
            ? { x: area.x + desdeV, y: area.y + inicioBanda, ancho: hastaV - desdeV, alto: grosor }
            : { x: area.x + inicioBanda, y: area.y + area.alto - hastaV, ancho: grosor, alto: hastaV - desdeV }),
          camino: '',
          punto: this.punto(s, f, v),
        };
        b.camino = caminoDeBarra(b.x, b.y, b.ancho, b.alto, radio, rot ? (v < 0 ? 'izq' : 'der') : v < 0 ? 'abajo' : 'arriba');
        const et = s.etiqueta;
        if (et?.visible()) {
          const texto = et.customizeText()?.(b.punto) ?? b.punto.valueText;
          b.etiqueta = rot
            ? { x: b.x + b.ancho + 6, y: b.y + b.alto / 2, texto, ancla: 'start' }
            : { x: b.x + b.ancho / 2, y: b.y - 8, texto, ancla: 'middle' };
        }
        salida.barras.push(b);
      }
    });

    // Líneas y curvas.
    for (const s of series.filter((x) => !this.esBarra(x))) {
      const puntos = s.filas
        .map((f) => ({ f, v: Number(f?.[s.campoValor]), i: indiceDe.get(clave(f?.[s.campoArg])) }))
        .filter((p): p is { f: any; v: number; i: number } => Number.isFinite(p.v) && p.i !== undefined)
        .sort((a, b) => a.i - b.i)
        .map((p) => ({ ...xy(centro(p.i), aValor(p.v)), punto: this.punto(s, p.f, p.v), i: p.i }));
      salida.lineas.push({ serie: s, camino: s.tipo === 'spline' ? curva(puntos) : recta(puntos), puntos });
    }
    return salida;
  });

  // ---------- Tooltip ----------
  private readonly conTooltip = computed(() => this.tooltipOpc()?.enabled() ?? false);
  protected readonly guia = computed(() => {
    const i = this.guiaIndice();
    const g = this.geometria();
    return i === null || !g || this.rotated() ? null : g.centros[i]?.x;
  });

  private texto(p: PuntoDeGrafico): { texto?: string; html?: string } {
    const r = this.tooltipOpc()?.customizeTooltip()?.(p);
    if (r?.html) return { html: r.html };
    return { texto: r?.text ?? `${p.argumentText}\n${p.seriesName ? p.seriesName + ': ' : ''}${p.valueText}` };
  }

  protected enBarra(b: Barra, e: PointerEvent): void {
    this.activa.set(b);
    if (!this.conTooltip()) return;
    const caja = this.elemento.getBoundingClientRect();
    this.tooltip.set({ x: e.clientX - caja.left, y: e.clientY - caja.top, ...this.texto(b.punto) });
  }

  protected mover(e: PointerEvent): void {
    const g = this.geometria();
    if (!g) return;
    const caja = this.elemento.getBoundingClientRect();
    const x = e.clientX - caja.left,
      y = e.clientY - caja.top;
    if (!g.lineas.length) {
      if (!(e.target instanceof SVGPathElement && e.target.classList.contains('barra'))) this.salir();
      else if (this.tooltip()) this.tooltip.update((t) => (t ? { ...t, x, y } : t));
      return;
    }
    // Líneas: el argumento más cercano al puntero, con todas las series en ese punto.
    const svg = (e.currentTarget as SVGElement).getBoundingClientRect();
    const px = e.clientX - svg.left;
    let i = 0;
    g.centros.forEach((c, k) => Math.abs(c.x - px) < Math.abs(g.centros[i].x - px) && (i = k));
    this.guiaIndice.set(i);
    if (!this.conTooltip()) return;
    const enI = g.lineas.flatMap((l) => l.puntos.filter((p) => (p as any).i === i).map((p) => ({ l, p })));
    if (!enI.length) return this.tooltip.set(null);
    const yMin = Math.min(...enI.map((q) => q.p.y)) + (svg.top - caja.top);
    if (this.tooltipOpc()?.customizeTooltip())
      return this.tooltip.set({ x: g.centros[i].x + (svg.left - caja.left), y: yMin, ...this.texto(enI[0].p.punto) });
    this.tooltip.set({
      x: g.centros[i].x + (svg.left - caja.left),
      y: Math.min(yMin, y),
      titulo: enI[0].p.punto.argumentText,
      filas: enI.map((q) => ({ color: q.l.serie.color, nombre: q.l.serie.nombre, valor: q.p.punto.valueText })),
    });
  }

  protected salir(): void {
    this.activa.set(null);
    this.guiaIndice.set(null);
    this.tooltip.set(null);
  }

  render(): void {
    this.ancho.set(Math.round(this.elemento.clientWidth) || this.ancho());
  }

  option(nombre: string): unknown {
    return (this as unknown as Record<string, () => unknown>)[nombre]?.();
  }
}

/** Entre 2 y `cuantas` marcas redondas (1, 2, 2.5 o 5 por potencia de 10) que cubren [min, max]. */
export function marcasBonitas(min: number, max: number, cuantas: number): number[] {
  const crudo = (max - min) / cuantas;
  const pot = 10 ** Math.floor(Math.log10(crudo));
  const paso = [1, 2, 2.5, 5, 10].map((m) => m * pot).find((p) => p >= crudo) ?? 10 * pot;
  const salida: number[] = [];
  for (let v = Math.floor(min / paso) * paso; v <= max + paso * 1e-9; v += paso) salida.push(Number(v.toFixed(10)));
  if (salida[salida.length - 1] < max) salida.push(salida[salida.length - 1] + paso);
  return salida;
}

/** Barra con sólo la punta redondeada (la que se aleja de la base). */
function caminoDeBarra(x: number, y: number, w: number, h: number, r: number, punta: 'arriba' | 'abajo' | 'izq' | 'der'): string {
  if (w <= 0 || h <= 0) return '';
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (!r) return `M${x},${y}h${w}v${h}h${-w}Z`;
  const a = (cx: number, cy: number) => `A${r},${r} 0 0 1 ${cx},${cy}`;
  switch (punta) {
    case 'arriba':
      return `M${x},${y + h}V${y + r}${a(x + r, y)}H${x + w - r}${a(x + w, y + r)}V${y + h}Z`;
    case 'abajo':
      return `M${x},${y}H${x + w}V${y + h - r}${a(x + w - r, y + h)}H${x + r}${a(x, y + h - r)}Z`;
    case 'der':
      return `M${x},${y}H${x + w - r}${a(x + w, y + r)}V${y + h - r}${a(x + w - r, y + h)}H${x}Z`;
    case 'izq':
      return `M${x + w},${y}V${y + h}H${x + r}${a(x, y + h - r)}V${y + r}${a(x + r, y)}Z`;
  }
}

function recta(p: { x: number; y: number }[]): string {
  return p.map((q, i) => `${i ? 'L' : 'M'}${q.x},${q.y}`).join('');
}

/** Curva suave que pasa por cada punto (Catmull-Rom a Bézier), como la `spline` de DevExtreme. */
function curva(p: { x: number; y: number }[]): string {
  if (p.length < 3) return recta(p);
  let d = `M${p[0].x},${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i],
      b = p[i],
      c = p[i + 1],
      e = p[i + 2] ?? c;
    d += `C${b.x + (c.x - a.x) / 6},${b.y + (c.y - a.y) / 6} ${c.x - (e.x - b.x) / 6},${c.y - (e.y - b.y) / 6} ${c.x},${c.y}`;
  }
  return d;
}

export const JicChartModule = [
  JicChart,
  JicSeries,
  JicCommonSeriesSettings,
  JicArgumentAxis,
  JicValueAxis,
  JicChartGrid,
  JicChartLabel,
  JicLegend,
  JicChartTooltip,
  JicChartSize,
  JicAdaptiveLayout,
] as const;
/** Los módulos sueltos de devextreme-angular/ui/nested que importan las pantallas (DxoLegendModule…). */
export const JicSeriesModule = [JicSeries, JicChartLabel] as const;
export const JicLegendModule = [JicLegend] as const;
export const JicArgumentAxisModule = [JicArgumentAxis, JicChartLabel] as const;
export const JicValueAxisModule = [JicValueAxis, JicChartGrid, JicChartLabel] as const;
