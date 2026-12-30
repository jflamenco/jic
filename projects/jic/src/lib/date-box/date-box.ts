import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  TemplateRef,
  computed,
  effect,
  input,
  signal,
  untracked,
  viewChild,
  forwardRef,
} from '@angular/core';
import { JicCalendar, ZoomLevel } from '../calendar/calendar';
import { Desplegable, ESTILOS_DESPLEGABLE } from '../nucleo/desplegable';
import { JicEditor } from '../nucleo/editor';
import { ESTILOS_CAMPO } from '../nucleo/estilos-campo';
import { aFecha, formatearFecha, interpretarFecha } from '../nucleo/formato';
import { JicIcono } from '../nucleo/icono';

export type DateBoxType = 'date' | 'datetime' | 'time';
export type FechaValor = Date | string | number | null | undefined;

const FORMATO_POR_TIPO: Record<DateBoxType, string> = { date: 'dd/MM/yyyy', datetime: 'dd/MM/yyyy HH:mm', time: 'HH:mm' };

/** Cómo venía el valor si era texto, para devolverlo igual (lo que DevExtreme hace sin dateSerializationFormat). */
export function formatoDeSerializacion(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return 'yyyy-MM-dd';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(valor)) return "yyyy-MM-dd'T'HH:mm:ss";
  if (/^\d{2}:\d{2}:\d{2}$/.test(valor)) return 'HH:mm:ss';
  if (/^\d{2}:\d{2}$/.test(valor)) return 'HH:mm';
  return null;
}

/**
 * Fecha, fecha y hora u hora, con el `displayFormat` y el `dateSerializationFormat` de DevExtreme. Se puede teclear
 * («5/1/27» queda 05/01/2027) o elegir en el calendario; «yyyy-MM-dd» del servidor se toma como día local.
 */
@Component({
  selector: 'jic-date-box',
  providers: [{ provide: JicEditor, useExisting: forwardRef(() => JicDateBox) }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [JicIcono, JicCalendar],
  styles: [
    ESTILOS_CAMPO,
    ESTILOS_DESPLEGABLE,
    `
      input {
        font-variant-numeric: tabular-nums;
      }
      .horas {
        max-block-size: 260px;
        overflow: auto;
        padding-block: 4px;
      }
      .hora-linea {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 12px 10px;
        border-block-start: 1px solid var(--jic-borde);
      }
      .hora-linea input {
        flex: 1;
        block-size: var(--jic-alto);
        padding-inline: 8px;
        border: 1px solid var(--jic-borde);
        border-radius: var(--jic-radio);
        background: var(--jic-fondo-control);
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
      .accion:hover {
        background: var(--jic-hover);
      }
      .accion.principal:hover {
        background: color-mix(in srgb, var(--jic-acento) 86%, #000);
      }
    `,
  ],
  template: `
    <div class="campo">
      @if (labelMode() === 'outside' && label()) {
        <label class="etiqueta-fuera" [for]="idCampo()">{{ label() }}</label>
      }
      <div #caja class="caja" [attr.data-modo]="stylingMode()" [class.foco]="enfocado()" [class.invalido]="invalido()">
        <input
          #campo
          [id]="idCampo()"
          autocomplete="off"
          inputmode="numeric"
          [attr.aria-haspopup]="'dialog'"
          [attr.aria-expanded]="desplegable.abierto()"
          [attr.aria-invalid]="invalido() || null"
          [value]="texto()"
          [placeholder]="placeholderVisible()"
          [readOnly]="readOnly()"
          [disabled]="disabled()"
          (change)="confirmarTexto($event)"
          (focus)="entrar($event)"
          (blur)="salir($event)"
          (keydown)="teclado($event)"
          (click)="openOnFieldClick() ? abrir() : undefined"
        />
        @if (etiquetaDentro()) {
          <label class="etiqueta" [class.arriba]="etiquetaArriba()" [for]="idCampo()">{{ label() }}</label>
        }
        @if (borrable()) {
          <button type="button" class="boton-campo" tabindex="-1" aria-label="Borrar" (click)="emitir(null, $event)">
            <jic-icono nombre="close" />
          </button>
        }
        @if (showDropDownButton() && !readOnly()) {
          <button
            type="button"
            class="boton-campo"
            tabindex="-1"
            [attr.aria-label]="type() === 'time' ? 'Elegir hora' : 'Abrir calendario'"
            (pointerdown)="$event.preventDefault()"
            (click)="alternar()"
          >
            <jic-icono [nombre]="type() === 'time' ? 'clock' : 'calendar'" />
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
          [class.arriba]="desplegable.posicion().arriba"
          role="dialog"
          [attr.aria-label]="label() || 'Elegir fecha'"
          [style.top.px]="desplegable.posicion().top"
          [style.left.px]="desplegable.posicion().left"
          [style.max-height.px]="desplegable.posicion().maxHeight"
          (keydown.escape)="cerrar(true)"
        >
          @if (type() === 'time') {
            <div class="horas lista jic-desplazable" role="listbox">
              @for (h of horas(); track h.getTime()) {
                <div
                  class="item"
                  role="option"
                  [class.elegido]="mismaHora(h)"
                  [attr.aria-selected]="mismaHora(h)"
                  (click)="elegirHora(h, $event)"
                >
                  {{ formatear(h, 'HH:mm') }}
                </div>
              }
            </div>
          } @else {
            <jic-calendar
              #cal
              [value]="borrador()"
              [min]="min()"
              [max]="max()"
              [showTodayButton]="type() === 'date'"
              [zoomLevel]="calendarOptions()?.zoomLevel ?? 'month'"
              [maxZoomLevel]="calendarOptions()?.maxZoomLevel ?? 'month'"
              [minZoomLevel]="calendarOptions()?.minZoomLevel ?? 'century'"
              [disabledDates]="disabledDates()"
              (onValueChanged)="elegirDia($event.value, $event.event)"
            />
            @if (type() === 'datetime') {
              <div class="hora-linea">
                <label [for]="idCampo() + '-hora'">Hora</label>
                <input
                  type="time"
                  [id]="idCampo() + '-hora'"
                  [step]="interval() * 60"
                  [value]="formatear(borrador(), 'HH:mm')"
                  (change)="horaDe($event)"
                />
              </div>
            }
            @if (type() === 'datetime' || applyValueMode() === 'useButtons') {
              <div class="acciones">
                <button type="button" class="accion" (click)="cerrar(true)">Cancelar</button>
                <button type="button" class="accion principal" (click)="aceptar($event)">Aceptar</button>
              </div>
            }
          }
        </div>
      }
    </ng-template>
  `,
})
export class JicDateBox extends JicEditor<FechaValor> {
  readonly type = input<DateBoxType>('date');
  readonly displayFormat = input<string | undefined>();
  readonly dateSerializationFormat = input<string | undefined>();
  readonly min = input<FechaValor | undefined>();
  readonly max = input<FechaValor | undefined>();
  readonly interval = input(30);
  readonly applyValueMode = input<'instantly' | 'useButtons'>('instantly');
  readonly showDropDownButton = input(true);
  readonly openOnFieldClick = input(false);
  readonly calendarOptions = input<{ zoomLevel?: ZoomLevel; maxZoomLevel?: ZoomLevel; minZoomLevel?: ZoomLevel } | undefined>();
  readonly disabledDates = input<((d: { date: Date; view: ZoomLevel }) => boolean) | Date[] | undefined>();
  /** Aceptados por compatibilidad: siempre se usa el calendario propio y se puede teclear. */
  readonly pickerType = input<string | undefined>();
  readonly useMaskBehavior = input(false);
  readonly acceptCustomValue = input(true);

  /** Los textos de DevExtreme en español para una fecha mal escrita o fuera de min/max. */
  readonly invalidDateMessage = input('Valor debe ser una fecha u hora');
  readonly dateOutOfRangeMessage = input('Valor fuera de rango');
  /** Lo elegido en el panel antes de confirmar (datetime y useButtons). */
  protected readonly borrador = signal<Date | null>(null);
  private readonly formato = computed(() => this.displayFormat() ?? FORMATO_POR_TIPO[this.type()]);
  private readonly fecha = computed(() => aFecha(this.valor()));
  protected readonly texto = computed(() => formatearFecha(this.fecha(), this.formato()));
  protected readonly horas = computed(() => {
    const paso = Math.max(1, this.interval());
    return Array.from({ length: Math.ceil(1440 / paso) }, (_, i) => new Date(2000, 0, 1, 0, i * paso));
  });
  /** El formato con que se devuelve el valor: el pedido, o el del texto que llegó. */
  private serializacion: string | null = null;

  private readonly caja = viewChild.required<ElementRef<HTMLElement>>('caja');
  private readonly entrada = viewChild<ElementRef<HTMLInputElement>>('campo');
  private readonly plantillaPanel = viewChild.required<TemplateRef<unknown>>('panel');
  private readonly calendario = viewChild<JicCalendar>('cal');
  protected readonly desplegable = new Desplegable(
    () => this.plantillaPanel(),
    () => this.caja().nativeElement,
    { ancho: () => (this.type() === 'time' ? null : 296), altoMaximo: () => 420 },
    () => this.cerrar(false),
  );
  protected readonly formatear = formatearFecha;

  protected override placeholderPorDefecto(): string {
    return this.formato().replace(/yyyy/, 'aaaa').replace(/MM/, 'mm');
  }

  protected campo(): HTMLElement | undefined {
    return this.entrada()?.nativeElement;
  }

  open(): void {
    this.abrir();
  }

  close(): void {
    this.cerrar(false);
  }

  protected abrir(): void {
    if (this.readOnly() || this.disabled()) return;
    this.borrador.set(this.fecha());
    this.desplegable.abrir();
  }

  protected cerrar(volverAlCampo: boolean): void {
    this.desplegable.cerrar();
    if (volverAlCampo) this.focus();
  }

  protected alternar(): void {
    if (this.desplegable.abierto()) this.cerrar(true);
    else {
      this.abrir();
      requestAnimationFrame(() => this.calendario()?.focus());
    }
  }

  protected teclado(event: KeyboardEvent): void {
    if (event.altKey && event.key === 'ArrowDown') {
      event.preventDefault();
      this.alternar();
    } else if (event.key === 'Escape' && this.desplegable.abierto()) {
      event.stopPropagation();
      this.cerrar(true);
    } else if (event.key === 'Enter') {
      this.confirmarTexto(event);
      this.onEnterKey.emit({ component: this, element: this.elemento, event });
    }
  }

  protected confirmarTexto(event: Event): void {
    const t = (event.target as HTMLInputElement).value.trim();
    if (!t) return this.emitir(null, event);
    const f = interpretarFecha(t, this.formato());
    if (!f || this.fueraDeLimite(f)) {
      this.errorDelEditor.set(f ? this.dateOutOfRangeMessage() : this.invalidDateMessage());
      return;
    }
    this.errorDelEditor.set(null);
    this.emitir(this.conservarHora(f), event);
    // Si quedó el mismo valor, el campo vuelve a mostrarlo con su formato.
    (event.target as HTMLInputElement).value = this.texto();
  }

  protected elegirDia(dia: Date | string | number | null, event?: Event): void {
    const d = aFecha(dia);
    if (!d) return;
    const base = this.borrador();
    const nuevo = new Date(d.getFullYear(), d.getMonth(), d.getDate(), base?.getHours() ?? 0, base?.getMinutes() ?? 0);
    this.borrador.set(nuevo);
    if (this.type() === 'date' && this.applyValueMode() === 'instantly') {
      this.emitir(nuevo, event);
      this.cerrar(true);
    }
  }

  protected horaDe(event: Event): void {
    const [h, m] = (event.target as HTMLInputElement).value.split(':').map(Number);
    const b = this.borrador() ?? new Date();
    this.borrador.set(new Date(b.getFullYear(), b.getMonth(), b.getDate(), h || 0, m || 0));
  }

  protected elegirHora(h: Date, event: Event): void {
    const b = this.fecha() ?? new Date();
    this.emitir(new Date(b.getFullYear(), b.getMonth(), b.getDate(), h.getHours(), h.getMinutes()), event);
    this.cerrar(true);
  }

  protected aceptar(event: Event): void {
    this.emitir(this.borrador(), event);
    this.cerrar(true);
  }

  protected mismaHora(h: Date): boolean {
    const f = this.fecha();
    return !!f && f.getHours() === h.getHours() && f.getMinutes() === h.getMinutes();
  }

  /** Entrega el valor en el formato que corresponde (texto serializado o Date). */
  protected emitir(f: Date | null, event?: Event): void {
    const formato = this.dateSerializationFormat() ?? this.serializacion;
    this.errorDelEditor.set(null);
    this.fijarValor(f && formato ? formatearFecha(f, formato) : f, event);
  }

  protected override iguales(a: FechaValor, b: FechaValor): boolean {
    if (a === b) return true;
    const [x, y] = [aFecha(a), aFecha(b)];
    return !!x && !!y && x.getTime() === y.getTime();
  }

  protected override estaVacio(v: FechaValor): boolean {
    return v == null || v === '';
  }

  constructor() {
    super();
    // Recuerda la forma del primer texto que llega (aunque llegue después, del servidor), para devolver la misma.
    effect(() => {
      const v = this.valor();
      untracked(() => {
        this.serializacion ??= formatoDeSerializacion(v);
        // Un valor nuevo, venga de donde venga, deja atrás el texto mal escrito.
        this.errorDelEditor.set(null);
      });
    });
  }

  /** Al teclear sólo la fecha en un datetime, la hora que ya tenía se conserva. */
  private conservarHora(f: Date): Date {
    const actual = this.fecha();
    if (this.type() !== 'datetime' || !actual || /[Hh]/.test(this.formato())) return f;
    return new Date(f.getFullYear(), f.getMonth(), f.getDate(), actual.getHours(), actual.getMinutes());
  }

  private fueraDeLimite(f: Date): boolean {
    const [min, max] = [aFecha(this.min()), aFecha(this.max())];
    return (
      (!!min && f < new Date(min.getFullYear(), min.getMonth(), min.getDate())) ||
      (!!max && f > new Date(max.getFullYear(), max.getMonth(), max.getDate(), 23, 59, 59))
    );
  }
}

export const JicDateBoxModule = [JicDateBox] as const;
