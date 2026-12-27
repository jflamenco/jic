import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  afterNextRender,
  computed,
  contentChildren,
  effect,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { DataSource, aDataSource } from '../datos/data-source';
import { JicButton } from '../button/button';
import { JicForm } from '../form/form';
import { aFecha } from '../nucleo/formato';
import { Medida, aCss } from '../nucleo/medida';
import { JicTemplate, plantillaPorNombre } from '../nucleo/plantilla';
import { JicPopup } from '../popup/popup';
import { JicPopover } from '../tooltip/tooltip';
import { TipoDeVista, diasEntre, inicioDelDia, mismoDia, navegar, rangoDeVista, repartirEnColumnas, sumarDias } from './fechas';

export type SchedulerViewType = TipoDeVista;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- como DevExtreme: las citas son objetos de la pantalla.
type Dato = any;

const NOMBRES_DE_VISTA: Record<TipoDeVista, string> = {
  day: 'Día',
  week: 'Semana',
  workWeek: 'Semana laboral',
  month: 'Mes',
  agenda: 'Agenda',
};
const F_HORA = new Intl.DateTimeFormat('es', { hour: 'numeric', minute: '2-digit' });
const F_DIA = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric' });
const F_MES = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric' });
const F_SEMANA = new Intl.DateTimeFormat('es', { weekday: 'short' });
const F_AGENDA = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
const MINUTO = 60_000;

/** `<dxi-scheduler-view type="month">`: una vista del selector. */
@Directive({ selector: 'jici-scheduler-view, jici-view' })
export class JicSchedulerView {
  readonly type = input<TipoDeVista>('day');
  readonly name = input<string>();
  readonly agendaDuration = input(7, { transform: numberAttribute });
}

/** `<dxi-scheduler-resource>`: lo que pinta cada cita (su color) y el campo que se elige en el formulario. */
@Directive({ selector: 'jici-scheduler-resource, jici-resource' })
export class JicSchedulerResource {
  readonly fieldExpr = input.required<string>();
  readonly label = input('');
  readonly dataSource = input<readonly Dato[]>([]);
  readonly valueExpr = input('id');
  readonly displayExpr = input('text');
  readonly colorExpr = input('color');
  readonly useColorAsDefault = input(false);
}

interface Cita {
  dato: Dato;
  inicio: Date;
  fin: Date;
  texto: string;
  deshabilitada: boolean;
  todoElDia: boolean;
  color: string | null;
}
interface Pintada {
  cita: Cita;
  arriba: number;
  alto: number;
  izquierda: number;
  ancho: number;
}

interface EventoBase {
  component: JicScheduler;
  element: HTMLElement;
}
export interface SchedulerAppointmentEvent extends EventoBase {
  appointmentData: Dato;
}
export interface SchedulerCancelableEvent extends SchedulerAppointmentEvent {
  cancel: boolean | PromiseLike<boolean>;
}
export interface SchedulerAppointmentClickEvent extends SchedulerAppointmentEvent {
  targetedAppointmentData: Dato;
  appointmentElement: HTMLElement;
  event: Event;
  cancel: boolean;
}
export interface SchedulerUpdatingEvent extends EventoBase {
  oldData: Dato;
  newData: Dato;
  cancel: boolean | PromiseLike<boolean>;
}
export interface SchedulerTooltipShowingEvent extends EventoBase {
  appointments: { appointmentData: Dato; currentAppointmentData: Dato }[];
  targetElement: HTMLElement;
  cancel: boolean;
}
export interface SchedulerCellClickEvent extends EventoBase {
  cellData: { startDate: Date; endDate: Date; allDay: boolean };
  cellElement: HTMLElement;
  event: Event;
  cancel: boolean;
}
export interface SchedulerFormOpeningEvent extends SchedulerAppointmentEvent {
  form: JicForm;
  popup: JicPopup;
  cancel: boolean;
}
export interface SchedulerOptionChangedEvent extends EventoBase {
  name: string;
  fullName: string;
  // Como DevExtreme: el tipo depende de la opción, y la pantalla lo da por sabido según `name`.
  value: Dato;
  previousValue: Dato;
}

/**
 * `<dx-scheduler>` con lo que usa el planificador de HSCloud: vistas día, semana, semana laboral, mes y agenda; citas con
 * plantilla y color por recurso; formulario de cita (`jic-form`, cambiable con `form.option('items', …)`); agregar,
 * cambiar y borrar con eventos que se cancelan; y arrastrar para mover. No cambia la duración arrastrando el borde.
 */
@Component({
  selector: 'jic-scheduler',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, JicButton, JicForm, JicPopover, JicPopup],
  host: { '[style.block-size]': 'altoCss()' },
  styles: `
    :host {
      --celda: calc(var(--jic-alto) + 8px);
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      border: 1px solid var(--jic-borde);
      border-radius: var(--jic-radio);
      background: var(--jic-fondo);
      color: var(--jic-texto);
      font: var(--jic-tam) / 1.4 var(--jic-fuente);
      overflow: hidden;
    }
    .cabecera {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--jic-espacio);
      padding: var(--jic-espacio);
      border-block-end: 1px solid var(--jic-borde);
    }
    .navegador {
      display: flex;
      align-items: center;
      gap: 4px;
    }
    .titulo-rango {
      display: inline-block;
      margin-inline-start: var(--jic-espacio);
      font-weight: 600;
    }
    /* En español sólo la primera letra va en mayúscula («26 de diciembre», no «26 De Diciembre»). */
    .titulo-rango::first-letter,
    .fecha-agenda::first-letter {
      text-transform: uppercase;
    }
    .vistas {
      display: flex;
      padding: 2px;
      border-radius: var(--jic-radio);
      background: var(--jic-hover);
    }
    .vistas button {
      block-size: calc(var(--jic-alto) - 4px);
      padding-inline: var(--jic-relleno-x);
      border: 0;
      border-radius: var(--jic-radio);
      background: none;
      color: var(--jic-texto-secundario);
      font: inherit;
      cursor: pointer;
    }
    .vistas button[aria-pressed='true'] {
      background: var(--jic-fondo);
      color: var(--jic-acento);
      box-shadow: var(--jic-sombra);
      font-weight: 600;
    }
    .vistas button:focus-visible,
    .cita:focus-visible {
      outline: 2px solid var(--jic-foco);
      outline-offset: 1px;
    }
    .cuerpo {
      position: relative;
      flex: 1;
      min-block-size: 0;
      overflow: auto;
    }

    /* Día y semanas: columna de horas y una columna por día. */
    .tiempo {
      display: grid;
      grid-template-columns: 56px repeat(var(--dias), minmax(72px, 1fr));
    }
    .cab {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
      padding: 6px 4px;
      border-block-end: 1px solid var(--jic-borde);
      background: var(--jic-fondo);
      color: var(--jic-texto-secundario);
      text-align: center;
      text-transform: capitalize;
    }
    .cab b {
      display: block;
      color: var(--jic-texto);
      font-size: var(--jic-tam-titulo);
    }
    .cab.hoy b {
      color: var(--jic-acento);
    }
    .todo-dia {
      display: grid;
      gap: 2px;
      padding: 2px;
      border-block-end: 1px solid var(--jic-borde);
      border-inline-start: 1px solid var(--jic-borde);
    }
    .etiqueta-todo-dia {
      padding: 4px;
      border-block-end: 1px solid var(--jic-borde);
      color: var(--jic-texto-secundario);
      font-size: var(--jic-tam-chico);
    }
    .hora {
      block-size: var(--celda);
      padding-inline-end: 6px;
      color: var(--jic-texto-secundario);
      font-size: var(--jic-tam-chico);
      text-align: end;
      transform: translateY(-0.6em);
    }
    /* La primera hora no tiene línea encima: subida, la tapa la cabecera de los días. */
    .hora:first-child {
      transform: none;
    }
    .columna {
      position: relative;
      border-inline-start: 1px solid var(--jic-borde);
    }
    .celda {
      block-size: var(--celda);
      border-block-end: 1px solid color-mix(in srgb, var(--jic-borde) 55%, transparent);
    }
    .celda.en-punto {
      border-block-end-color: var(--jic-borde);
    }
    .celda:hover,
    .dia:hover {
      background: var(--jic-hover);
    }
    .ahora {
      position: absolute;
      inset-inline: 0;
      z-index: 1;
      border-block-start: 2px solid var(--jic-peligro);
      pointer-events: none;
    }

    /* Las citas. */
    .cita {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-inline-size: 0;
      padding: 2px 6px;
      border-radius: var(--jic-radio);
      border-inline-start: 3px solid color-mix(in srgb, #000 25%, var(--color));
      background: var(--color);
      color: var(--jic-texto-sobre-acento);
      font-size: var(--jic-tam-chico);
      overflow: hidden;
      cursor: pointer;
      user-select: none;
      touch-action: none;
    }
    /* Una cita corta no cabe en dos renglones: título y hora van seguidos y sólo bajan si no caben a lo ancho. */
    .tiempo .cita {
      flex-flow: row wrap;
      align-content: flex-start;
      column-gap: 6px;
      position: absolute;
      z-index: 1;
      margin-inline: 1px 2px;
    }
    .cita.deshabilitada {
      opacity: 0.6;
      cursor: default;
    }
    .cita.arrastrada {
      z-index: 3;
      opacity: 0.85;
      box-shadow: var(--jic-sombra-flotante);
      pointer-events: none;
    }
    .titulo-cita {
      max-inline-size: 100%;
      font-weight: 600;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Mes. */
    .mes {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      /* La fila de los nombres de los días mide lo suyo; sólo las semanas se reparten el alto. */
      grid-template-rows: auto;
      grid-auto-rows: minmax(calc(var(--jic-alto) * 3.5), 1fr);
      min-block-size: 100%;
    }
    .mes .cab {
      position: static;
    }
    .dia {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-inline-size: 0;
      padding: 4px;
      border-block-end: 1px solid var(--jic-borde);
      border-inline-start: 1px solid var(--jic-borde);
    }
    .dia.fuera .numero {
      color: var(--jic-texto-secundario);
      opacity: 0.6;
    }
    .numero {
      align-self: flex-end;
      font-weight: 600;
    }
    .dia.hoy .numero {
      padding-inline: 6px;
      border-radius: 999px;
      background: var(--jic-acento);
      color: var(--jic-texto-sobre-acento);
    }
    .mas {
      align-self: flex-start;
      border: 0;
      background: none;
      color: var(--jic-acento);
      font: inherit;
      font-size: var(--jic-tam-chico);
      cursor: pointer;
    }

    /* Agenda. */
    .grupo {
      display: grid;
      grid-template-columns: minmax(9em, 14em) 1fr;
      gap: var(--jic-espacio);
      padding: var(--jic-espacio);
      border-block-end: 1px solid var(--jic-borde);
    }
    .fecha-agenda {
      font-weight: 600;
    }
    .lista {
      display: grid;
      gap: 4px;
    }
    .agenda .cita {
      flex-direction: row;
      align-items: center;
      gap: var(--jic-espacio);
      padding-block: 6px;
    }
    .vacio {
      padding: calc(var(--jic-espacio) * 2);
      color: var(--jic-texto-secundario);
      text-align: center;
    }

    /* Ventanitas: detalle de cita y formulario. */
    .detalle {
      display: grid;
      gap: var(--jic-espacio);
      min-inline-size: 14em;
    }
    .renglon {
      display: flex;
      align-items: center;
      gap: var(--jic-espacio);
    }
    .punto {
      flex: none;
      inline-size: 10px;
      block-size: 10px;
      border-radius: 50%;
      background: var(--color);
    }
    .renglon .texto {
      flex: 1;
      min-inline-size: 0;
    }
    .secundario {
      color: var(--jic-texto-secundario);
      font-size: var(--jic-tam-chico);
    }
    .acciones {
      display: flex;
      justify-content: flex-end;
      gap: var(--jic-espacio);
      margin-block-start: calc(var(--jic-espacio) * 2);
    }
  `,
  template: `
    <div class="cabecera">
      <div class="navegador">
        <jic-button icon="chevronleft" stylingMode="text" hint="Anterior" (onClick)="moverRango(-1)" />
        <jic-button icon="chevronright" stylingMode="text" hint="Siguiente" (onClick)="moverRango(1)" />
        <jic-button text="Hoy" stylingMode="outlined" (onClick)="irA(hoy())" />
        <span class="titulo-rango" aria-live="polite">{{ titulo() }}</span>
      </div>
      @if (vistas().length > 1) {
        <div class="vistas" role="group" aria-label="Vista">
          @for (v of vistas(); track v.tipo) {
            <button type="button" [attr.aria-pressed]="v.tipo === currentView()" (click)="cambiarVista(v.tipo)">{{ v.nombre }}</button>
          }
        </div>
      }
    </div>

    <div class="cuerpo jic-desplazable">
      @switch (currentView()) {
        @case ('month') {
          <div class="mes">
            @for (d of nombresDeDias(); track $index) {
              <div class="cab">{{ d }}</div>
            }
            @for (c of celdasDelMes(); track c.fecha.getTime()) {
              <div
                class="dia"
                [class.fuera]="!c.delMes"
                [class.hoy]="esHoy(c.fecha)"
                [attr.data-dia]="$index"
                (click)="clicCelda($event, c.fecha, 1440, true)"
                (dblclick)="nuevaEn(c.fecha, true)"
              >
                <span class="numero">{{ c.fecha.getDate() }}</span>
                @for (cita of c.visibles; track cita.dato) {
                  <ng-container *ngTemplateOutlet="unaCita; context: { $implicit: cita }" />
                }
                @if (c.resto) {
                  <button type="button" class="mas dx-scheduler-appointment-collector" (click)="verVarias($event, c.citas)">
                    {{ c.resto }} más
                  </button>
                }
              </div>
            }
          </div>
        }
        @case ('agenda') {
          <div class="agenda">
            @for (g of agenda(); track g.fecha.getTime()) {
              <div class="grupo">
                <div class="fecha-agenda">{{ fechaDeAgenda(g.fecha) }}</div>
                <div class="lista">
                  @for (cita of g.citas; track cita.dato) {
                    <ng-container *ngTemplateOutlet="unaCita; context: { $implicit: cita }" />
                  }
                </div>
              </div>
            } @empty {
              <p class="vacio">{{ noDataText() }}</p>
            }
          </div>
        }
        @default {
          <div class="tiempo" [style.--dias]="dias().length">
            <div class="cab"></div>
            @for (d of dias(); track d.getTime()) {
              <div class="cab" [class.hoy]="esHoy(d)">
                {{ diaCorto(d) }} <b>{{ d.getDate() }}</b>
              </div>
            }
            @if (todoElDia(); as filas) {
              <div class="etiqueta-todo-dia">Todo el día</div>
              @for (fila of filas; track $index) {
                <div class="todo-dia">
                  @for (cita of fila; track cita.dato) {
                    <ng-container *ngTemplateOutlet="unaCita; context: { $implicit: cita }" />
                  }
                </div>
              }
            }
            <div>
              @for (s of horas(); track $index) {
                <div class="hora">{{ s }}</div>
              }
            </div>
            @for (col of columnas(); track col.dia.getTime(); let di = $index) {
              <div class="columna">
                @for (s of horas(); track $index; let si = $index) {
                  <div
                    class="celda"
                    [class.en-punto]="(si + 1) % porHora() === 0"
                    [attr.data-dia]="di"
                    [attr.data-celda]="si"
                    (click)="clicCelda($event, inicioDeCelda(col.dia, si), cellDuration(), false)"
                    (dblclick)="nuevaEn(inicioDeCelda(col.dia, si), false)"
                  ></div>
                }
                @for (p of col.pintadas; track p.cita.dato) {
                  <ng-container
                    *ngTemplateOutlet="
                      unaCita;
                      context: { $implicit: p.cita, arriba: p.arriba, alto: p.alto, izquierda: p.izquierda, ancho: p.ancho }
                    "
                  />
                }
                @if (lineaDeAhora(col.dia); as arriba) {
                  <div class="ahora" [style.top]="'calc(var(--celda) * ' + arriba + ')'"></div>
                }
              </div>
            }
          </div>
        }
      }
    </div>

    <ng-template #unaCita let-c let-arriba="arriba" let-alto="alto" let-izquierda="izquierda" let-ancho="ancho">
      <div
        class="cita dx-scheduler-appointment"
        role="button"
        tabindex="0"
        [class.deshabilitada]="c.deshabilitada"
        [class.arrastrada]="arrastre()?.dato === c.dato"
        [style.--color]="c.color ?? 'var(--jic-acento)'"
        [style.top]="arriba == null ? null : 'calc(var(--celda) * ' + arriba + ')'"
        [style.height]="alto == null ? null : 'calc(var(--celda) * ' + alto + ' - 2px)'"
        [style.left.%]="izquierda"
        [style.width]="ancho == null ? null : 'calc(' + ancho + '% - 3px)'"
        [attr.aria-label]="c.texto + ', ' + rangoDeHoras(c)"
        (pointerdown)="empezarArrastre($event, c)"
        (click)="clicCita($event, c)"
        (dblclick)="$event.stopPropagation(); abrir(c)"
        (keydown.enter)="abrir(c)"
        (keydown.delete)="borrarConTecla(c)"
      >
        @if (plantillaCita(); as t) {
          <ng-container *ngTemplateOutlet="t; context: { $implicit: { appointmentData: c.dato, targetedAppointmentData: c.dato } }" />
        } @else {
          <span class="titulo-cita">{{ c.texto }}</span>
          @if (!c.todoElDia) {
            <span>{{ rangoDeHoras(c) }}</span>
          }
        }
      </div>
    </ng-template>

    <jic-popover [target]="detalle()?.objetivo" [visible]="!!detalle()" (visibleChange)="!$event && detalle.set(null)">
      @if (detalle(); as d) {
        <div class="detalle">
          @for (c of d.citas; track c.dato) {
            <div class="renglon" [style.--color]="c.color ?? 'var(--jic-acento)'">
              <span class="punto"></span>
              <span class="texto">
                {{ c.texto }}
                <span class="secundario">· {{ c.todoElDia ? 'Todo el día' : rangoDeHoras(c) }}</span>
              </span>
              @if (!c.deshabilitada) {
                <jic-button icon="edit" stylingMode="text" hint="Abrir" (onClick)="abrir(c)" />
                @if (permite('allowDeleting')) {
                  <jic-button icon="trash" stylingMode="text" hint="Borrar" (onClick)="deleteAppointment(c.dato)" />
                }
              }
            </div>
          }
        </div>
      }
    </jic-popover>

    <jic-popup [(visible)]="formularioAbierto" [title]="editando()?.nueva ? 'Nueva cita' : 'Cita'" [width]="520" [maxWidth]="'95vw'">
      <jic-form [items]="itemsPorDefecto()" [colCount]="1" labelLocation="top" />
      <div class="acciones">
        <jic-button text="Cancelar" (onClick)="hideAppointmentPopup()" />
        <jic-button text="Guardar" type="default" (onClick)="hideAppointmentPopup(true)" />
      </div>
    </jic-popup>
  `,
})
export class JicScheduler {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- arreglo, DataSource o store, como DevExtreme.
  readonly dataSource = input<any>();
  readonly currentView = model<TipoDeVista>('day');
  readonly currentDate = model<Date | string | number>(new Date());
  readonly views = input<readonly (TipoDeVista | { type: TipoDeVista; name?: string; agendaDuration?: number })[]>(['day', 'week']);
  readonly startDayHour = input(0, { transform: numberAttribute });
  readonly endDayHour = input(24, { transform: numberAttribute });
  readonly cellDuration = input(30, { transform: numberAttribute });
  /** El primer día de la semana; por omisión el lunes, como DevExtreme en español. */
  readonly firstDayOfWeek = input(1, { transform: numberAttribute });
  readonly height = input<Medida>();
  readonly textExpr = input('text');
  readonly startDateExpr = input('startDate');
  readonly endDateExpr = input('endDate');
  readonly descriptionExpr = input('description');
  readonly allDayExpr = input('allDay');
  readonly disabledExpr = input('disabled');
  readonly appointmentTemplate = input<string | TemplateRef<unknown>>();
  readonly showCurrentTimeIndicator = input(true);
  readonly allDayPanelMode = input<'all' | 'allDay' | 'hidden'>('all');
  /** Se acepta por compatibilidad: la cabecera y el mes ya se acomodan solos en pantallas chicas. */
  readonly adaptivityEnabled = input(false);
  readonly editing = input<boolean | { allowAdding?: boolean; allowUpdating?: boolean; allowDeleting?: boolean; allowDragging?: boolean }>(
    true,
  );
  readonly maxAppointmentsPerCell = input<number | 'auto' | 'unlimited'>('auto');
  readonly noDataText = input('No hay citas en estos días');

  readonly onOptionChanged = output<SchedulerOptionChangedEvent>();
  readonly onAppointmentClick = output<SchedulerAppointmentClickEvent>();
  readonly onAppointmentTooltipShowing = output<SchedulerTooltipShowingEvent>();
  readonly onCellClick = output<SchedulerCellClickEvent>();
  readonly onAppointmentFormOpening = output<SchedulerFormOpeningEvent>();
  readonly onAppointmentAdding = output<SchedulerCancelableEvent>();
  readonly onAppointmentAdded = output<SchedulerAppointmentEvent>();
  readonly onAppointmentUpdating = output<SchedulerUpdatingEvent>();
  readonly onAppointmentUpdated = output<SchedulerAppointmentEvent>();
  readonly onAppointmentDeleting = output<SchedulerCancelableEvent>();
  readonly onAppointmentDeleted = output<SchedulerAppointmentEvent>();
  readonly onContentReady = output<EventoBase>();

  private readonly elemento: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly plantillas = contentChildren(JicTemplate);
  private readonly vistasHijas = contentChildren(JicSchedulerView);
  private readonly recursos = contentChildren(JicSchedulerResource);
  private readonly form = viewChild.required(JicForm);
  private readonly popup = viewChild.required(JicPopup);

  protected readonly altoCss = computed(() => aCss(this.height()));
  protected readonly plantillaCita = computed(() => plantillaPorNombre(this.plantillas(), this.appointmentTemplate()));
  private readonly fuente = computed<DataSource<Dato> | null>(() => aDataSource(this.dataSource()));
  private readonly version = signal(0);
  private readonly datos = signal<readonly Dato[]>([]);
  protected readonly arrastre = signal<{ dato: Dato; inicio: Date; fin: Date } | null>(null);
  protected readonly detalle = signal<{ citas: Cita[]; objetivo: HTMLElement } | null>(null);
  protected readonly formularioAbierto = signal(false);
  protected readonly editando = signal<{ original: Dato | null; copia: Dato; nueva: boolean } | null>(null);
  protected readonly ahora = signal(new Date());
  protected readonly hoy = computed(() => inicioDelDia(this.ahora()));
  private recienArrastrada = false;

  protected readonly vistas = computed(() => {
    const hijas = this.vistasHijas();
    const crudas = hijas.length
      ? hijas.map((v) => ({ type: v.type(), name: v.name(), agendaDuration: v.agendaDuration() }))
      : this.views().map((v) => (typeof v === 'string' ? { type: v } : v));
    return crudas.map((v) => ({ tipo: v.type, nombre: v.name ?? NOMBRES_DE_VISTA[v.type], diasDeAgenda: v.agendaDuration ?? 7 }));
  });
  private readonly diasDeAgenda = computed(() => this.vistas().find((v) => v.tipo === 'agenda')?.diasDeAgenda ?? 7);
  private readonly fecha = computed(() => aFecha(this.currentDate()) ?? new Date());
  private readonly rango = computed(() => rangoDeVista(this.currentView(), this.fecha(), this.firstDayOfWeek(), this.diasDeAgenda()));
  protected readonly dias = computed(() => diasEntre(this.rango().desde, this.rango().hasta));
  protected readonly porHora = computed(() => Math.max(1, Math.round(60 / this.cellDuration())));
  protected readonly horas = computed(() => {
    const n = Math.max(1, Math.round(((this.endDayHour() - this.startDayHour()) * 60) / this.cellDuration()));
    return Array.from({ length: n }, (_, i) => {
      const minutos = this.startDayHour() * 60 + i * this.cellDuration();
      return minutos % 60 ? '' : F_HORA.format(new Date(2026, 0, 1, minutos / 60));
    });
  });

  /** Las citas del rango, con el arrastre en curso ya aplicado para que se vean donde van a quedar. */
  private readonly citas = computed<Cita[]>(() => {
    const { desde, hasta } = this.rango();
    const a = this.arrastre();
    return this.datos()
      .map((d) => this.leerCita(d, a?.dato === d ? a : null))
      .filter((c): c is Cita => !!c && c.inicio < hasta && c.fin > desde)
      .sort((x, y) => x.inicio.getTime() - y.inicio.getTime());
  });

  protected readonly columnas = computed(() => {
    const ini = this.startDayHour() * 60;
    const fin = this.endDayHour() * 60;
    const duracion = this.cellDuration();
    return this.dias().map((dia) => {
      const base = dia.getTime();
      const delDia = this.citas()
        .filter((c) => !c.todoElDia && c.inicio < sumarDias(dia, 1) && c.fin > dia)
        .map((c) => ({
          cita: c,
          inicio: Math.max(ini, (c.inicio.getTime() - base) / MINUTO),
          fin: Math.min(fin, (c.fin.getTime() - base) / MINUTO),
        }))
        .filter((c) => c.fin > c.inicio);
      const reparto = repartirEnColumnas(delDia);
      const pintadas: Pintada[] = delDia.map((c, i) => ({
        cita: c.cita,
        arriba: (c.inicio - ini) / duracion,
        alto: Math.max(0.6, (c.fin - c.inicio) / duracion),
        izquierda: (reparto[i].columna / reparto[i].columnas) * 100,
        ancho: 100 / reparto[i].columnas,
      }));
      return { dia, pintadas };
    });
  });

  /** Una fila por cita de todo el día (las de varios días van en cada uno); null si no hay o el panel va oculto. */
  protected readonly todoElDia = computed<Cita[][] | null>(() => {
    if (this.allDayPanelMode() === 'hidden') return null;
    const enteras = this.citas().filter((c) => c.todoElDia);
    if (!enteras.length) return null;
    return this.dias().map((d) => enteras.filter((c) => c.inicio < sumarDias(d, 1) && c.fin > d));
  });

  protected readonly nombresDeDias = computed(() => Array.from({ length: 7 }, (_, i) => F_SEMANA.format(sumarDias(this.rango().desde, i))));

  protected readonly celdasDelMes = computed(() => {
    const max = this.maxAppointmentsPerCell();
    const tope = max === 'unlimited' ? Infinity : max === 'auto' ? 2 : max;
    const mes = this.fecha().getMonth();
    return this.dias().map((fecha) => {
      const citas = this.citas().filter((c) => c.inicio < sumarDias(fecha, 1) && c.fin > fecha);
      return { fecha, delMes: fecha.getMonth() === mes, citas, visibles: citas.slice(0, tope), resto: Math.max(0, citas.length - tope) };
    });
  });

  protected readonly agenda = computed(() =>
    this.dias()
      .map((fecha) => ({ fecha, citas: this.citas().filter((c) => c.inicio < sumarDias(fecha, 1) && c.fin > fecha) }))
      .filter((g) => g.citas.length),
  );

  protected readonly titulo = computed(() => {
    const { desde, hasta } = this.rango();
    const tipo = this.currentView();
    if (tipo === 'month') return F_MES.format(this.fecha());
    if (tipo === 'day') return F_DIA.format(desde);
    return F_DIA.formatRange(desde, sumarDias(hasta, -1));
  });

  /** Los campos del formulario de DevExtreme; la pantalla los cambia en `onAppointmentFormOpening`. */
  protected readonly itemsPorDefecto = computed(() => [
    { dataField: this.textExpr(), label: { text: 'Asunto' }, editorType: 'dxTextBox' },
    {
      dataField: this.startDateExpr(),
      label: { text: 'Inicio' },
      editorType: 'dxDateBox',
      editorOptions: { type: 'datetime', width: '100%' },
    },
    { dataField: this.endDateExpr(), label: { text: 'Fin' }, editorType: 'dxDateBox', editorOptions: { type: 'datetime', width: '100%' } },
    ...this.recursos().map((r) => ({
      dataField: r.fieldExpr(),
      label: { text: r.label() || r.fieldExpr() },
      editorType: 'dxSelectBox',
      editorOptions: { items: r.dataSource(), valueExpr: r.valueExpr(), displayExpr: r.displayExpr() },
    })),
    { dataField: this.descriptionExpr(), label: { text: 'Descripción' }, editorType: 'dxTextArea' },
  ]);

  constructor() {
    effect(() => {
      const ds = this.fuente();
      this.version();
      if (!ds) return this.datos.set([]);
      // Como DevExtreme: el planificador lee todas las citas, sin páginas.
      ds.paginate(false);
      ds.load().then((d) => {
        if (this.fuente() === ds) this.datos.set([...d]);
      });
    });
    const reloj = setInterval(() => this.ahora.set(new Date()), MINUTO);
    inject(DestroyRef).onDestroy(() => clearInterval(reloj));
    afterNextRender(() => this.onContentReady.emit({ component: this, element: this.elemento }));
  }

  get instance(): this {
    return this;
  }

  element(): HTMLElement {
    return this.elemento;
  }

  getStartViewDate(): Date {
    return this.rango().desde;
  }

  getEndViewDate(): Date {
    return new Date(this.rango().hasta.getTime() - 1);
  }

  /** Vuelve a leer las citas de la fuente. */
  repaint(): void {
    this.version.update((n) => n + 1);
  }

  showAppointmentPopup(appointmentData?: Dato, createNewAppointment?: boolean): void {
    const nueva = createNewAppointment ?? !appointmentData;
    if (nueva ? !this.permite('allowAdding') : !this.permite('allowUpdating')) return;
    this.detalle.set(null);
    const base = appointmentData ?? this.datosNuevos(this.inicioSugerido());
    const copia = { ...base };
    const form = this.form();
    form.option('formData', copia);
    const e: SchedulerFormOpeningEvent = { ...this.base(), appointmentData: copia, form, popup: this.popup(), cancel: false };
    this.onAppointmentFormOpening.emit(e);
    if (e.cancel) return;
    this.editando.set({ original: nueva ? null : base, copia, nueva });
    this.formularioAbierto.set(true);
  }

  /** Con `saveChanges` guarda lo del formulario (si valida); sin él, lo cierra sin guardar. */
  async hideAppointmentPopup(saveChanges = false): Promise<void> {
    const ed = this.editando();
    if (saveChanges && ed) {
      if (this.form().validate().isValid === false) return;
      const datos = this.form().option('formData') as Dato;
      const hecho = ed.nueva ? await this.addAppointment(datos) : await this.updateAppointment(ed.original, datos);
      if (!hecho) return;
    }
    this.formularioAbierto.set(false);
    this.editando.set(null);
  }

  showAppointmentTooltip(appointmentData: Dato, target?: HTMLElement | unknown): void {
    const cita = this.leerCita(appointmentData, null);
    if (cita) this.mostrarDetalle([cita], target instanceof HTMLElement ? target : this.elemento);
  }

  hideAppointmentTooltip(): void {
    this.detalle.set(null);
  }

  async addAppointment(appointmentData: Dato): Promise<boolean> {
    const e: SchedulerCancelableEvent = { ...this.base(), appointmentData, cancel: false };
    this.onAppointmentAdding.emit(e);
    if (await e.cancel) return false;
    await this.fuente()?.store().insert(appointmentData);
    await this.recargar();
    this.onAppointmentAdded.emit({ ...this.base(), appointmentData });
    return true;
  }

  async updateAppointment(target: Dato, appointmentData: Dato): Promise<boolean> {
    const e: SchedulerUpdatingEvent = { ...this.base(), oldData: target, newData: appointmentData, cancel: false };
    this.onAppointmentUpdating.emit(e);
    if (await e.cancel) return false;
    // Como DevExtreme con un arreglo: el objeto de la pantalla queda con los datos nuevos.
    const actualizado = (await this.fuente()?.store().update(this.clave(target), appointmentData)) ?? appointmentData;
    await this.recargar();
    this.onAppointmentUpdated.emit({ ...this.base(), appointmentData: actualizado });
    return true;
  }

  async deleteAppointment(appointmentData: Dato): Promise<boolean> {
    this.detalle.set(null);
    const e: SchedulerCancelableEvent = { ...this.base(), appointmentData, cancel: false };
    this.onAppointmentDeleting.emit(e);
    if (await e.cancel) return false;
    await this.fuente()?.store().remove(this.clave(appointmentData));
    await this.recargar();
    this.onAppointmentDeleted.emit({ ...this.base(), appointmentData });
    return true;
  }

  protected cambiarVista(tipo: TipoDeVista): void {
    const antes = this.currentView();
    if (antes === tipo) return;
    this.currentView.set(tipo);
    this.onOptionChanged.emit({ ...this.base(), name: 'currentView', fullName: 'currentView', value: tipo, previousValue: antes });
  }

  protected moverRango(sentido: -1 | 1): void {
    this.irA(navegar(this.currentView(), this.fecha(), sentido, this.diasDeAgenda()));
  }

  protected irA(fecha: Date): void {
    const antes = this.currentDate();
    this.currentDate.set(fecha);
    this.onOptionChanged.emit({ ...this.base(), name: 'currentDate', fullName: 'currentDate', value: fecha, previousValue: antes });
  }

  protected esHoy(d: Date): boolean {
    return mismoDia(d, this.ahora());
  }

  protected diaCorto(d: Date): string {
    return F_SEMANA.format(d);
  }

  protected fechaDeAgenda(d: Date): string {
    return F_AGENDA.format(d);
  }

  protected rangoDeHoras(c: Cita): string {
    return `${F_HORA.format(c.inicio)} – ${F_HORA.format(c.fin)}`;
  }

  protected inicioDeCelda(dia: Date, celda: number): Date {
    return new Date(dia.getTime() + (this.startDayHour() * 60 + celda * this.cellDuration()) * MINUTO);
  }

  /** Dónde va la raya de la hora actual, en celdas desde arriba; null si hoy no está en la vista o queda fuera de horario. */
  protected lineaDeAhora(dia: Date): number | null {
    if (!this.showCurrentTimeIndicator() || !mismoDia(dia, this.ahora())) return null;
    const minutos = (this.ahora().getTime() - dia.getTime()) / MINUTO - this.startDayHour() * 60;
    const total = (this.endDayHour() - this.startDayHour()) * 60;
    return minutos > 0 && minutos < total ? minutos / this.cellDuration() : null;
  }

  protected permite(que: 'allowAdding' | 'allowUpdating' | 'allowDeleting' | 'allowDragging'): boolean {
    const e = this.editing();
    return typeof e === 'boolean' ? e : e[que] !== false;
  }

  protected clicCelda(event: Event, inicio: Date, minutos: number, todoElDia: boolean): void {
    const e: SchedulerCellClickEvent = {
      ...this.base(),
      cellData: { startDate: inicio, endDate: new Date(inicio.getTime() + minutos * MINUTO), allDay: todoElDia },
      cellElement: event.currentTarget as HTMLElement,
      event,
      cancel: false,
    };
    this.onCellClick.emit(e);
  }

  protected nuevaEn(inicio: Date, deMes: boolean): void {
    const desde = deMes ? new Date(inicio.getTime() + this.startDayHour() * 60 * MINUTO) : inicio;
    this.showAppointmentPopup(this.datosNuevos(desde), true);
  }

  protected clicCita(event: Event, c: Cita): void {
    event.stopPropagation();
    if (this.recienArrastrada) return void (this.recienArrastrada = false);
    const el = event.currentTarget as HTMLElement;
    const e: SchedulerAppointmentClickEvent = {
      ...this.base(),
      appointmentData: c.dato,
      targetedAppointmentData: c.dato,
      appointmentElement: el,
      event,
      cancel: false,
    };
    this.onAppointmentClick.emit(e);
    if (!e.cancel) this.mostrarDetalle([c], el);
  }

  protected verVarias(event: Event, citas: Cita[]): void {
    event.stopPropagation();
    this.mostrarDetalle(citas, event.currentTarget as HTMLElement);
  }

  protected abrir(c: Cita): void {
    if (!c.deshabilitada) this.showAppointmentPopup(c.dato, false);
  }

  protected borrarConTecla(c: Cita): void {
    if (!c.deshabilitada && this.permite('allowDeleting')) void this.deleteAppointment(c.dato);
  }

  /**
   * Arrastrar una cita la mueve: en día y semanas a otra celda (hora y día), en el mes a otro día con la misma hora.
   * Se ve dónde va a quedar mientras se arrastra; al soltar pasa por `onAppointmentUpdating`, que puede cancelarlo.
   */
  protected empezarArrastre(inicio: PointerEvent, c: Cita): void {
    if (inicio.button !== 0 || c.deshabilitada || c.todoElDia || !this.permite('allowDragging')) return;
    const el = inicio.currentTarget as HTMLElement;
    const desfase = inicio.clientY - el.getBoundingClientRect().top;
    const duracion = c.fin.getTime() - c.inicio.getTime();
    let movida = false;
    const mover = (e: PointerEvent) => {
      if (!movida && Math.hypot(e.clientX - inicio.clientX, e.clientY - inicio.clientY) < 5) return;
      movida = true;
      const destino = this.fechaEnPunto(e.clientX, e.clientY - desfase + 2, c.inicio);
      if (destino) this.arrastre.set({ dato: c.dato, inicio: destino, fin: new Date(destino.getTime() + duracion) });
    };
    const soltar = () => {
      document.removeEventListener('pointermove', mover);
      document.removeEventListener('pointerup', soltar);
      document.removeEventListener('pointercancel', soltar);
      const a = this.arrastre();
      this.arrastre.set(null);
      if (!movida) return;
      this.recienArrastrada = true;
      setTimeout(() => (this.recienArrastrada = false));
      if (a && a.inicio.getTime() !== c.inicio.getTime()) void this.moverCita(c, a.inicio, a.fin);
    };
    document.addEventListener('pointermove', mover);
    document.addEventListener('pointerup', soltar);
    document.addEventListener('pointercancel', soltar);
  }

  private fechaEnPunto(x: number, y: number, original: Date): Date | null {
    const bajo = document.elementFromPoint(x, y)?.closest<HTMLElement>('.celda, .dia');
    if (!bajo || !this.elemento.contains(bajo)) return null;
    const dia = this.dias()[Number(bajo.dataset['dia'])];
    if (!dia) return null;
    if (bajo.classList.contains('dia')) return new Date(dia.getTime() + (original.getTime() - inicioDelDia(original).getTime()));
    return this.inicioDeCelda(dia, Number(bajo.dataset['celda']));
  }

  private async moverCita(c: Cita, inicio: Date, fin: Date): Promise<void> {
    const nuevos = { ...c.dato, [this.startDateExpr()]: inicio, [this.endDateExpr()]: fin };
    await this.updateAppointment(c.dato, nuevos);
  }

  private mostrarDetalle(citas: Cita[], objetivo: HTMLElement): void {
    const e: SchedulerTooltipShowingEvent = {
      ...this.base(),
      appointments: citas.map((c) => ({ appointmentData: c.dato, currentAppointmentData: c.dato })),
      targetElement: objetivo,
      cancel: false,
    };
    this.onAppointmentTooltipShowing.emit(e);
    if (!e.cancel) this.detalle.set({ citas, objetivo });
  }

  private leerCita(dato: Dato, movida: { inicio: Date; fin: Date } | null): Cita | null {
    const inicio = movida?.inicio ?? aFecha(dato?.[this.startDateExpr()]);
    if (!inicio) return null;
    const fin = movida?.fin ?? aFecha(dato[this.endDateExpr()]) ?? new Date(inicio.getTime() + this.cellDuration() * MINUTO);
    return {
      dato,
      inicio,
      fin,
      texto: String(dato[this.textExpr()] ?? ''),
      deshabilitada: !!dato[this.disabledExpr()],
      todoElDia: !!dato[this.allDayExpr()],
      color: this.colorDe(dato),
    };
  }

  private colorDe(dato: Dato): string | null {
    const lista = this.recursos();
    const r = lista.find((x) => x.useColorAsDefault()) ?? lista[0];
    if (!r) return null;
    const valor = dato[r.fieldExpr()];
    const v = Array.isArray(valor) ? valor[0] : valor;
    return r.dataSource().find((i) => i?.[r.valueExpr()] === v)?.[r.colorExpr()] ?? null;
  }

  private datosNuevos(inicio: Date): Dato {
    return { [this.startDateExpr()]: inicio, [this.endDateExpr()]: new Date(inicio.getTime() + this.cellDuration() * MINUTO) };
  }

  /** La cita nueva sin celda elegida: la próxima media hora si hoy está en horario, si no el inicio del día de la vista. */
  private inicioSugerido(): Date {
    const ahora = this.ahora();
    const base = inicioDelDia(this.fecha());
    const paso = this.cellDuration() * MINUTO;
    const enHorario = mismoDia(ahora, base) && ahora.getHours() >= this.startDayHour() && ahora.getHours() < this.endDayHour();
    return enHorario ? new Date(Math.ceil(ahora.getTime() / paso) * paso) : new Date(base.getTime() + this.startDayHour() * 60 * MINUTO);
  }

  private clave(dato: Dato): unknown {
    const store = this.fuente()?.store();
    return store?.key() ? store.keyOf(dato) : dato;
  }

  private async recargar(): Promise<void> {
    const ds = this.fuente();
    if (ds) this.datos.set([...(await ds.reload())]);
  }

  private base(): EventoBase {
    return { component: this, element: this.elemento };
  }
}

export const JicSchedulerModule = [JicScheduler, JicSchedulerView, JicSchedulerResource, JicTemplate] as const;
