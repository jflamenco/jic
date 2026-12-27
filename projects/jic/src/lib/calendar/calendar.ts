import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { JicIcono } from '../nucleo/icono';
import { NOMBRES_DIA, NOMBRES_MES, aFecha } from '../nucleo/formato';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';

export type ZoomLevel = 'month' | 'year' | 'decade' | 'century';
const NIVELES: ZoomLevel[] = ['month', 'year', 'decade', 'century'];

interface Celda {
  fecha: Date;
  texto: string;
  fuera: boolean;
  hoy: boolean;
  deshabilitada: boolean;
}

const soloDia = (f: Date) => new Date(f.getFullYear(), f.getMonth(), f.getDate());
const mismoDia = (a: Date | null, b: Date | null) =>
  !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Calendario con los cuatro niveles de DevExtreme (mes, año, década, siglo), semana desde el lunes, teclado completo
 * (flechas, Re Pág/Av Pág, Inicio/Fin, Enter) y modo rango para jic-date-range-box. Entrega fechas a medianoche local.
 */
@Component({
  selector: 'jic-calendar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicIcono],
  styles: `
    :host {
      display: inline-flex;
      flex-direction: column;
      gap: 6px;
      inline-size: 280px;
      padding: 8px;
      font: var(--jic-tam) / 1.2 var(--jic-fuente);
      color: var(--jic-texto);
      user-select: none;
    }
    .cabeza {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .titulo {
      flex: 1;
      block-size: var(--jic-alto);
      border: 0;
      border-radius: var(--jic-radio);
      background: transparent;
      color: inherit;
      font: inherit;
      font-weight: 700;
      text-transform: capitalize;
      cursor: pointer;
    }
    .titulo:hover,
    .flecha:hover {
      background: var(--jic-hover);
    }
    .flecha {
      display: grid;
      place-items: center;
      inline-size: var(--jic-alto);
      block-size: var(--jic-alto);
      border: 0;
      border-radius: var(--jic-radio);
      background: transparent;
      color: var(--jic-texto-secundario);
      cursor: pointer;
      font-size: calc(var(--jic-tam) + 4px);
    }
    .rejilla {
      display: grid;
      gap: 2px;
      outline: none;
    }
    .rejilla.dias {
      grid-template-columns: repeat(7, 1fr);
    }
    .rejilla.otros {
      grid-template-columns: repeat(4, 1fr);
      row-gap: 6px;
    }
    .dia-semana {
      padding-block: 4px;
      text-align: center;
      font-size: var(--jic-tam-chico);
      font-weight: 700;
      color: var(--jic-texto-secundario);
      text-transform: capitalize;
    }
    .celda {
      position: relative;
      display: grid;
      place-items: center;
      aspect-ratio: 1;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: inherit;
      font: inherit;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition: background var(--jic-transicion);
    }
    .otros .celda {
      aspect-ratio: auto;
      block-size: calc(var(--jic-alto) + 10px);
      border-radius: var(--jic-radio);
      text-transform: capitalize;
    }
    .celda:hover {
      background: var(--jic-hover);
    }
    .celda.fuera {
      color: color-mix(in srgb, var(--jic-texto) 38%, transparent);
    }
    .celda.hoy::after {
      content: '';
      position: absolute;
      inset-block-end: 12%;
      inline-size: 4px;
      block-size: 4px;
      border-radius: 50%;
      background: var(--jic-acento);
    }
    .celda.en-rango {
      border-radius: 0;
      background: var(--jic-seleccion);
    }
    .celda.elegida {
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
      font-weight: 700;
    }
    .celda.elegida.hoy::after {
      background: var(--jic-texto-sobre-acento);
    }
    .celda.foco {
      box-shadow: 0 0 0 2px var(--jic-foco);
    }
    .celda:disabled {
      opacity: 0.3;
      cursor: default;
      background: transparent;
    }
    .pie {
      display: flex;
      justify-content: center;
    }
    .hoy-boton {
      padding: 4px 10px;
      border: 0;
      border-radius: var(--jic-radio);
      background: transparent;
      color: var(--jic-acento);
      font: 700 var(--jic-tam-chico) var(--jic-fuente);
      cursor: pointer;
    }
    .hoy-boton:hover {
      background: var(--jic-seleccion);
    }
  `,
  template: `
    <div class="cabeza">
      <button type="button" class="flecha" aria-label="Anterior" (click)="mover(-1)"><jic-icono nombre="angle-small-left" /></button>
      <button type="button" class="titulo" [disabled]="nivelIndice() >= maximoNivel()" (click)="subir()">{{ titulo() }}</button>
      <button type="button" class="flecha" aria-label="Siguiente" (click)="mover(1)"><jic-icono nombre="angle-small-right" /></button>
    </div>
    <div
      class="rejilla"
      [class.dias]="nivel() === 'month'"
      [class.otros]="nivel() !== 'month'"
      role="grid"
      tabindex="0"
      [attr.aria-label]="titulo()"
      (keydown)="teclado($event)"
    >
      @if (nivel() === 'month') {
        @for (d of diasSemana(); track $index) {
          <span class="dia-semana" role="columnheader">{{ d }}</span>
        }
      }
      @for (c of celdas(); track c.fecha.getTime()) {
        <button
          type="button"
          class="celda"
          role="gridcell"
          tabindex="-1"
          [disabled]="c.deshabilitada"
          [class.fuera]="c.fuera"
          [class.hoy]="c.hoy"
          [class.elegida]="esElegida(c.fecha)"
          [class.en-rango]="enRango(c.fecha)"
          [class.foco]="esFoco(c.fecha)"
          [attr.aria-selected]="esElegida(c.fecha)"
          (click)="tocar(c.fecha, $event)"
          (pointerenter)="!c.fuera && cursor.set(c.fecha)"
        >
          @if (plantillaCelda(); as t) {
            <ng-container *ngTemplateOutlet="t; context: { $implicit: { date: c.fecha, text: c.texto, view: nivel() } }" />
          } @else {
            {{ c.texto }}
          }
        </button>
      }
    </div>
    @if (showTodayButton()) {
      <div class="pie"><button type="button" class="hoy-boton" (click)="tocar(hoyDia, $event, true)">Hoy</button></div>
    }
  `,
})
export class JicCalendar {
  readonly value = model<Date | string | number | null>(null);
  readonly min = input<Date | string | number | null | undefined>();
  readonly max = input<Date | string | number | null | undefined>();
  readonly firstDayOfWeek = input(1);
  readonly zoomLevel = input<ZoomLevel>('month');
  readonly maxZoomLevel = input<ZoomLevel>('month');
  readonly minZoomLevel = input<ZoomLevel>('century');
  readonly showTodayButton = input(false);
  readonly cellTemplate = input<string | TemplateRef<unknown> | undefined>('cell');
  /** Para el rango: inicio y fin que se pintan; el calendario sólo avisa el día tocado por `onDayPicked`. */
  readonly rango = input<[Date | null, Date | null] | null>(null);
  readonly disabledDates = input<((d: { date: Date; view: ZoomLevel }) => boolean) | Date[] | undefined>();
  readonly onValueChanged = output<{ value: Date | null; previousValue: Date | null; component: JicCalendar; event?: Event }>();
  readonly onDayPicked = output<Date>();

  protected readonly hoyDia = soloDia(new Date());
  private readonly plantillas = contentChildren(JicTemplate);
  protected readonly plantillaCelda = computed(() => plantillaPorNombre(this.plantillas(), this.cellTemplate()));
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly nivel = signal<ZoomLevel>('month');
  /** El día con el foco del teclado; también marca qué mes/año se ve. */
  readonly cursor = signal<Date>(this.hoyDia);
  private readonly fecha = computed(() => {
    const f = aFecha(this.value());
    return f ? soloDia(f) : null;
  });
  private readonly fmin = computed(() => (aFecha(this.min()) ? soloDia(aFecha(this.min())!) : null));
  private readonly fmax = computed(() => (aFecha(this.max()) ? soloDia(aFecha(this.max())!) : null));
  protected readonly nivelIndice = computed(() => NIVELES.indexOf(this.nivel()));
  // En DevExtreme maxZoomLevel es el más detallado (month) y minZoomLevel el más general (century).
  protected readonly maximoNivel = computed(() => NIVELES.indexOf(this.minZoomLevel()));
  private readonly minimoNivel = computed(() => NIVELES.indexOf(this.maxZoomLevel()));

  protected readonly diasSemana = computed(() => {
    const p = this.firstDayOfWeek();
    return Array.from({ length: 7 }, (_, i) => NOMBRES_DIA[(i + p) % 7].slice(0, 2));
  });

  protected readonly titulo = computed(() => {
    const c = this.cursor();
    const y = c.getFullYear();
    switch (this.nivel()) {
      case 'month':
        return `${NOMBRES_MES[c.getMonth()]} ${y}`;
      case 'year':
        return String(y);
      case 'decade':
        return `${y - (y % 10)}–${y - (y % 10) + 9}`;
      default:
        return `${y - (y % 100)}–${y - (y % 100) + 99}`;
    }
  });

  protected readonly celdas = computed<Celda[]>(() => {
    const c = this.cursor();
    const y = c.getFullYear();
    const hoy = this.hoyDia;
    switch (this.nivel()) {
      case 'month': {
        const primero = new Date(y, c.getMonth(), 1);
        const desfase = (primero.getDay() - this.firstDayOfWeek() + 7) % 7;
        return Array.from({ length: 42 }, (_, i) => {
          const f = new Date(y, c.getMonth(), 1 - desfase + i);
          return {
            fecha: f,
            texto: String(f.getDate()),
            fuera: f.getMonth() !== c.getMonth(),
            hoy: mismoDia(f, hoy),
            deshabilitada: this.fueraDeLimite(f, 'month'),
          };
        });
      }
      case 'year':
        return Array.from({ length: 12 }, (_, m) => {
          const f = new Date(y, m, 1);
          return {
            fecha: f,
            texto: NOMBRES_MES[m].slice(0, 3),
            fuera: false,
            hoy: y === hoy.getFullYear() && m === hoy.getMonth(),
            deshabilitada: this.fueraDeLimite(f, 'year'),
          };
        });
      case 'decade': {
        const base = y - (y % 10) - 1;
        return Array.from({ length: 12 }, (_, i) => {
          const f = new Date(base + i, 0, 1);
          return {
            fecha: f,
            texto: String(base + i),
            fuera: i === 0 || i === 11,
            hoy: base + i === hoy.getFullYear(),
            deshabilitada: this.fueraDeLimite(f, 'decade'),
          };
        });
      }
      default: {
        const base = y - (y % 100) - 10;
        return Array.from({ length: 12 }, (_, i) => {
          const f = new Date(base + i * 10, 0, 1);
          return {
            fecha: f,
            texto: `${base + i * 10}`,
            fuera: i === 0 || i === 11,
            hoy: false,
            deshabilitada: this.fueraDeLimite(f, 'century'),
          };
        });
      }
    }
  });

  constructor() {
    effect(() => {
      const f = this.fecha() ?? this.rango()?.[0] ?? null;
      untracked(() => {
        if (f) this.cursor.set(f);
      });
    });
    effect(() => {
      const nivel = this.zoomLevel();
      untracked(() => this.nivel.set(NIVELES.indexOf(nivel) < this.minimoNivel() ? this.maxZoomLevel() : nivel));
    });
  }

  get instance(): this {
    return this;
  }

  element(): HTMLElement {
    return this.elemento;
  }

  focus(): void {
    this.elemento.querySelector<HTMLElement>('.rejilla')?.focus();
  }

  protected esElegida(f: Date): boolean {
    const r = this.rango();
    if (this.nivel() !== 'month') return this.mismoPeriodo(f, this.fecha());
    return r ? mismoDia(f, r[0]) || mismoDia(f, r[1]) : mismoDia(f, this.fecha());
  }

  protected enRango(f: Date): boolean {
    const r = this.rango();
    if (!r?.[0] || !r[1] || this.nivel() !== 'month') return false;
    return f > r[0] && f < r[1];
  }

  protected esFoco(f: Date): boolean {
    return this.mismoPeriodo(f, this.cursor());
  }

  protected tocar(f: Date, event: Event, hoy = false): void {
    if (hoy) this.nivel.set(this.maxZoomLevel());
    if (this.nivelIndice() > this.minimoNivel() && !hoy) {
      // En año, década o siglo, tocar baja un nivel (al mes del año, al año de la década…).
      this.cursor.set(f);
      this.nivel.set(NIVELES[this.nivelIndice() - 1]);
      return;
    }
    this.cursor.set(f);
    if (this.rango()) {
      this.onDayPicked.emit(f);
      return;
    }
    const anterior = this.fecha();
    if (mismoDia(anterior, f)) return;
    this.value.set(f);
    this.onValueChanged.emit({ value: f, previousValue: anterior, component: this, event });
  }

  protected mover(direccion: 1 | -1): void {
    const c = this.cursor();
    const paso = { month: [0, 1], year: [1, 0], decade: [10, 0], century: [100, 0] }[this.nivel()];
    this.cursor.set(new Date(c.getFullYear() + paso[0] * direccion, c.getMonth() + paso[1] * direccion, Math.min(c.getDate(), 28)));
  }

  protected subir(): void {
    if (this.nivelIndice() < this.maximoNivel()) this.nivel.set(NIVELES[this.nivelIndice() + 1]);
  }

  protected teclado(event: KeyboardEvent): void {
    const c = this.cursor();
    const mes = this.nivel() === 'month';
    const salto: Record<string, [number, number, number]> = mes
      ? { ArrowLeft: [0, 0, -1], ArrowRight: [0, 0, 1], ArrowUp: [0, 0, -7], ArrowDown: [0, 0, 7], PageUp: [0, -1, 0], PageDown: [0, 1, 0] }
      : {
          ArrowLeft: [0, 0, -1],
          ArrowRight: [0, 0, 1],
          ArrowUp: [0, 0, -4],
          ArrowDown: [0, 0, 4],
          PageUp: [0, 0, -12],
          PageDown: [0, 0, 12],
        };
    const s = salto[event.key];
    if (s) {
      event.preventDefault();
      if (mes) this.cursor.set(new Date(c.getFullYear(), c.getMonth() + s[1], c.getDate() + s[2]));
      else {
        const unidad = { year: [0, 1], decade: [1, 0], century: [10, 0] }[this.nivel() as 'year'];
        this.cursor.set(new Date(c.getFullYear() + unidad[0] * s[2], c.getMonth() + unidad[1] * s[2], 1));
      }
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!this.fueraDeLimite(c, this.nivel())) this.tocar(c, event);
    } else if (event.key === 'Home' && mes) {
      event.preventDefault();
      this.cursor.set(new Date(c.getFullYear(), c.getMonth(), 1));
    } else if (event.key === 'End' && mes) {
      event.preventDefault();
      this.cursor.set(new Date(c.getFullYear(), c.getMonth() + 1, 0));
    }
  }

  private mismoPeriodo(a: Date, b: Date | null): boolean {
    if (!b) return false;
    switch (this.nivel()) {
      case 'month':
        return mismoDia(a, b);
      case 'year':
        return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
      case 'decade':
        return a.getFullYear() === b.getFullYear();
      default:
        return Math.floor(a.getFullYear() / 10) === Math.floor(b.getFullYear() / 10);
    }
  }

  private fueraDeLimite(f: Date, nivel: ZoomLevel): boolean {
    const [min, max] = [this.fmin(), this.fmax()];
    const fin = {
      month: new Date(f),
      year: new Date(f.getFullYear(), f.getMonth() + 1, 0),
      decade: new Date(f.getFullYear(), 11, 31),
      century: new Date(f.getFullYear() + 9, 11, 31),
    }[nivel];
    if ((min && fin < min) || (max && f > max)) return true;
    const regla = this.disabledDates();
    if (!regla) return false;
    return Array.isArray(regla) ? regla.some((d) => mismoDia(d, f)) : regla({ date: f, view: nivel });
  }
}

export const JicCalendarModule = [JicCalendar, JicTemplate] as const;
