import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  effect,
  input,
  model,
  signal,
  untracked,
  viewChild,
  forwardRef,
} from '@angular/core';
import { JicCalendar } from '../calendar/calendar';
import { FechaValor, formatoDeSerializacion } from '../date-box/date-box';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { aFecha, formatearFecha, interpretarFecha } from '../nucleo/formato';
import { JicIcono } from '../nucleo/icono';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: [inicio, fin] de fechas, números o textos.
type Rango = any[];

/**
 * «Desde / Hasta» en un solo control: dos campos que se teclean y un calendario de dos meses que marca el rango.
 * `value` es [inicio, fin] y también se puede usar `startDate`/`endDate`, como en DevExtreme.
 */
@Component({
  selector: 'jic-date-range-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicDateRangeBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono, JicCalendar],
  styles: [
    ESTILOS_CAMPO,
    ESTILOS_DESPLEGABLE,
    `
      .mitad {
        position: relative;
        flex: 1;
        display: flex;
        min-inline-size: 0;
      }
      .flecha {
        color: var(--jic-texto-secundario);
        flex: none;
      }
      input {
        font-variant-numeric: tabular-nums;
      }
      .meses {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
      }
      .acciones {
        display: flex;
        justify-content: flex-end;
        gap: 6px;
        padding: 0 12px 10px;
      }
      .accion {
        block-size: var(--jic-alto);
        padding: 0 12px;
        border: 0;
        border-radius: var(--jic-radio);
        background: transparent;
        color: var(--jic-texto);
        font: 700 var(--jic-tam) var(--jic-fuente);
        cursor: pointer;
      }
      .accion.principal {
        background: var(--jic-acento);
        color: var(--jic-texto-sobre-acento);
      }
      .pista {
        padding: 0 12px 6px;
        font-size: var(--jic-tam-chico);
        color: var(--jic-texto-secundario);
      }
    `,
  ],
  template: `
    <div class="campo">
      <div #caja class="caja" [attr.data-modo]="stylingMode()" [class.foco]="enfocado()" [class.invalido]="invalido()">
        @for (lado of [0, 1]; track lado) {
          @if (lado === 1) {
            <jic-icono class="flecha" nombre="arrow-right" />
          }
          <div class="mitad">
            <input
              [id]="idCampo() + '-' + lado"
              autocomplete="off"
              inputmode="numeric"
              [value]="textos()[lado]"
              [placeholder]="lado ? endDatePlaceholder() : startDatePlaceholder()"
              [readOnly]="readOnly()"
              [disabled]="disabled()"
              (change)="teclear(lado, $event)"
              (focus)="entrar($event)"
              (blur)="salir($event)"
              (keydown.alt.arrowdown)="abrir()"
            />
            @if (labelMode() !== 'hidden') {
              <label class="etiqueta arriba" [for]="idCampo() + '-' + lado">{{ lado ? endDateLabel() : startDateLabel() }}</label>
            }
          </div>
        }
        @if (borrable()) {
          <button type="button" class="boton-campo" tabindex="-1" aria-label="Borrar" (click)="fijar([null, null], $event)">
            <jic-icono nombre="close" />
          </button>
        }
        @if (!readOnly()) {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            aria-label="Abrir calendario"
            (pointerdown)="$event.preventDefault()"
            (click)="abrir()"
          >
            <jic-icono nombre="calendar" />
          </button>
        }
      </div>
      @if (mensajeError(); as error) {
        <span class="mensaje-error">{{ error }}</span>
      }
    </div>

    <ng-template #panel>
      @if (desplegable.abierto()) {
        <div
          class="desplegable"
          role="dialog"
          aria-label="Elegir rango"
          [class.arriba]="desplegable.posicion().arriba"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          (keydown.escape)="cerrar()"
        >
          <div class="meses">
            <jic-calendar [rango]="borrador()" [min]="min()" [max]="max()" (onDayPicked)="tocarDia($event)" />
          </div>
          <div class="pista">{{ borrador()[0] && !borrador()[1] ? 'Elija la fecha final' : 'Elija la fecha inicial' }}</div>
          @if (applyValueMode() === 'useButtons') {
            <div class="acciones">
              <button type="button" class="accion" (click)="cerrar()">Cancelar</button>
              <button
                type="button"
                class="accion principal"
                [disabled]="!borrador()[0] || !borrador()[1]"
                (click)="fijar(borrador(), $event); cerrar()"
              >
                Aceptar
              </button>
            </div>
          }
        </div>
      }
    </ng-template>
  `,
})
export class JicDateRangeBox extends JicEditor<Rango> {
  readonly startDate = model<FechaValor>(null);
  readonly endDate = model<FechaValor>(null);
  readonly displayFormat = input<string>('dd/MM/yyyy');
  readonly dateSerializationFormat = input<string | undefined>();
  readonly startDateLabel = input('Desde');
  readonly endDateLabel = input('Hasta');
  readonly startDatePlaceholder = input('');
  readonly endDatePlaceholder = input('');
  readonly applyValueMode = input<'instantly' | 'useButtons'>('instantly');
  readonly min = input<FechaValor>();
  readonly max = input<FechaValor>();

  protected readonly borrador = signal<[Date | null, Date | null]>([null, null]);
  protected readonly textos = computed(() => {
    const [a, b] = this.valor() ?? [null, null];
    return [formatearFecha(aFecha(a), this.displayFormat()), formatearFecha(aFecha(b), this.displayFormat())];
  });
  private serializacion: string | null = null;
  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');
  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.caja().nativeElement,
    { ancho: () => 296, altoMaximo: () => 420 },
  );

  constructor() {
    super();
    // startDate/endDate y value son dos caras del mismo rango.
    effect(() => {
      const [a, b] = [this.startDate(), this.endDate()];
      untracked(() => {
        const actual = this.valor() ?? [null, null];
        if (!this.mismoDia(actual[0], a) || !this.mismoDia(actual[1], b)) this.valor.set([a, b]);
      });
    });
    effect(() => {
      const v = this.valor() ?? [null, null];
      untracked(() => {
        this.serializacion ??= formatoDeSerializacion(v[0]) ?? formatoDeSerializacion(v[1]);
        if (!this.mismoDia(this.startDate(), v[0])) this.startDate.set(v[0]);
        if (!this.mismoDia(this.endDate(), v[1])) this.endDate.set(v[1]);
      });
    });
  }

  protected campo(): HTMLElement | undefined {
    return this.caja().nativeElement.querySelector('input') ?? undefined;
  }

  protected override estaVacio(v: Rango | null | undefined): boolean {
    return !v || (v[0] == null && v[1] == null);
  }

  protected override iguales(a: Rango | null | undefined, b: Rango | null | undefined): boolean {
    return this.mismoDia(a?.[0], b?.[0]) && this.mismoDia(a?.[1], b?.[1]);
  }

  protected abrir(): void {
    if (this.readOnly() || this.disabled()) return;
    const [a, b] = this.valor() ?? [null, null];
    this.borrador.set([aFecha(a), aFecha(b)]);
    this.desplegable.abrir();
  }

  protected cerrar(): void {
    this.desplegable.cerrar();
  }

  /** Primer toque: inicio; segundo: fin (si es antes del inicio, se invierten). */
  protected tocarDia(d: Date): void {
    const [a, b] = this.borrador();
    const nuevo: [Date | null, Date | null] = !a || b ? [d, null] : d < a ? [d, a] : [a, d];
    this.borrador.set(nuevo);
    if (nuevo[1] && this.applyValueMode() === 'instantly') {
      this.fijar(nuevo);
      this.cerrar();
    }
  }

  protected teclear(lado: number, event: Event): void {
    const t = (event.target as HTMLInputElement).value.trim();
    const f = t ? interpretarFecha(t, this.displayFormat()) : null;
    if (t && !f) return;
    const actual = [...(this.valor() ?? [null, null])].map((x) => aFecha(x)) as [Date | null, Date | null];
    actual[lado] = f;
    this.fijar(actual, event);
  }

  protected fijar(r: [FechaValor, FechaValor], event?: Event): void {
    const formato = this.dateSerializationFormat() ?? this.serializacion;
    const ser = (x: FechaValor) => {
      const f = aFecha(x);
      return f && formato ? formatearFecha(f, formato) : f;
    };
    this.fijarValor([ser(r[0]), ser(r[1])], event);
  }

  private mismoDia(a: FechaValor, b: FechaValor): boolean {
    const [x, y] = [aFecha(a), aFecha(b)];
    return x === y || (!!x && !!y && x.getTime() === y.getTime());
  }
}

export const JicDateRangeBoxModule = [JicDateRangeBox] as const;
