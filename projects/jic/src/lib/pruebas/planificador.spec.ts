import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { navegar, rangoDeVista, repartirEnColumnas } from '../scheduler/fechas';
import {
  JicScheduler,
  JicSchedulerModule,
  SchedulerCancelableEvent,
  SchedulerFormOpeningEvent,
  SchedulerTooltipShowingEvent,
  SchedulerUpdatingEvent,
} from '../scheduler/scheduler';
import { JicSpeedDialActionModule } from '../speed-dial-action/speed-dial-action';
import { TipoDeVista } from '../scheduler/fechas';

const esperar = async (f: { whenStable(): Promise<unknown>; detectChanges(): void }) => {
  await f.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  f.detectChanges();
  await f.whenStable();
};
const d = (dia: number, h = 0, m = 0) => new Date(2026, 11, dia, h, m);

describe('fechas del planificador', () => {
  it('arma el rango de cada vista con la semana desde el lunes y el mes en semanas completas', () => {
    const jueves = d(24, 10);
    expect(rangoDeVista('week', jueves, 1, 7)).toEqual({ desde: d(21), hasta: d(28) });
    expect(rangoDeVista('workWeek', jueves, 0, 7)).toEqual({ desde: d(21), hasta: d(26) });
    expect(rangoDeVista('month', jueves, 1, 7)).toEqual({ desde: new Date(2026, 10, 30), hasta: new Date(2027, 0, 4) });
    expect(rangoDeVista('agenda', jueves, 1, 3)).toEqual({ desde: d(24), hasta: d(27) });
    expect(navegar('month', d(31), 1, 7)).toEqual(new Date(2027, 0, 1));
    expect(navegar('week', d(24, 10), -1, 7)).toEqual(d(17, 10));
  });

  it('pone lado a lado sólo las citas que se cruzan', () => {
    expect(
      repartirEnColumnas([
        { inicio: 0, fin: 60 },
        { inicio: 30, fin: 90 },
        { inicio: 60, fin: 120 },
        { inicio: 200, fin: 230 },
      ]),
    ).toEqual([
      { columna: 0, columnas: 2 },
      { columna: 1, columnas: 2 },
      { columna: 0, columnas: 2 },
      { columna: 0, columnas: 1 },
    ]);
  });
});

@Component({
  imports: [JicSchedulerModule, JicSpeedDialActionModule],
  template: `
    <jic-scheduler
      [dataSource]="citas"
      [(currentView)]="vista"
      [currentDate]="fecha"
      [startDayHour]="7"
      [endDayHour]="19"
      allDayPanelMode="hidden"
      [showCurrentTimeIndicator]="false"
      appointmentTemplate="cita"
      (onOptionChanged)="cambios.push($event.name + '=' + $event.value)"
      (onAppointmentTooltipShowing)="mostrar($event)"
      (onAppointmentFormOpening)="abrir($event)"
      (onAppointmentAdded)="eventos.push('agregada ' + $event.appointmentData.text)"
      (onAppointmentUpdating)="cambiando($event)"
      (onAppointmentUpdated)="eventos.push('cambiada ' + $event.appointmentData.text)"
      (onAppointmentDeleting)="borrando($event)"
      (onAppointmentDeleted)="eventos.push('borrada ' + $event.appointmentData.text)"
    >
      <jici-scheduler-resource fieldExpr="calendarId" label="Tipo" [dataSource]="tipos" />
      <jici-scheduler-view type="day" />
      <jici-scheduler-view type="workWeek" />
      <jici-scheduler-view type="month" />
      <jici-scheduler-view type="agenda" />
      <div *jicTemplate="let m of 'cita'" class="propia">{{ m.appointmentData.text }}</div>
    </jic-scheduler>
    <jic-speed-dial-action icon="add" [visible]="movil()" (onClick)="eventos.push('flotante')" />
  `,
})
class Anfitrion {
  vista: TipoDeVista = 'workWeek';
  fecha = d(24);
  tipos = [
    { id: 'consulta', text: 'Consulta', color: '#4a5fd0' },
    { id: 'pre-admision', text: 'Pre-Admisión', color: '#c07a1e' },
  ];
  citas = [
    { text: 'Ana', calendarId: 'consulta', startDate: d(22, 8), endDate: d(22, 9) },
    { text: 'Luis', calendarId: 'consulta', startDate: d(22, 8, 30), endDate: d(22, 9, 30) },
    { text: 'Rosa', calendarId: 'pre-admision', startDate: d(24, 10), endDate: d(24, 11), disabled: true },
  ];
  movil = signal(true);
  cambios: string[] = [];
  eventos: string[] = [];
  cancelarDetalle = false;
  cancelarCambio = false;
  itemsPropios = false;
  mostrar(e: SchedulerTooltipShowingEvent) {
    this.eventos.push('detalle ' + e.appointments.map((a) => a.appointmentData.text).join(','));
    e.cancel = this.cancelarDetalle;
  }
  abrir(e: SchedulerFormOpeningEvent) {
    if (e.appointmentData.calendarId === 'pre-admision') e.cancel = true;
    if (this.itemsPropios) e.form.option('items', [{ dataField: 'text', label: { text: 'Paciente' }, editorType: 'dxTextBox' }]);
  }
  cambiando(e: SchedulerUpdatingEvent) {
    e.cancel = this.cancelarCambio;
  }
  borrando(e: SchedulerCancelableEvent) {
    e.cancel = e.appointmentData.calendarId !== 'consulta';
  }
}

async function crear() {
  const f = TestBed.createComponent(Anfitrion);
  await esperar(f);
  const raiz: HTMLElement = f.nativeElement;
  const planificador = f.debugElement.query((x) => x.componentInstance instanceof JicScheduler).componentInstance as JicScheduler;
  const citas = () => [...raiz.querySelectorAll<HTMLElement>('.cita')];
  return { f, raiz, planificador, citas };
}

describe('jic-scheduler', () => {
  afterEach(() => document.querySelectorAll('.flotante, .jic-velo, .velo').forEach((n) => n.remove()));

  it('pinta la semana laboral de 7 a 19 h con las citas en su hora, lado a lado si se cruzan y con el color del tipo', async () => {
    const { raiz, citas } = await crear();
    expect([...raiz.querySelectorAll('.cab b')].map((b) => b.textContent)).toEqual(['21', '22', '23', '24', '25']);
    expect(raiz.querySelectorAll('.columna').length).toBe(5);
    expect(raiz.querySelectorAll('.columna')[0].querySelectorAll('.celda').length).toBe(24);
    const [ana, luis, rosa] = citas();
    expect(ana.querySelector('.propia')?.textContent).toBe('Ana');
    expect(ana.style.top).toBe('calc(var(--celda) * 2)');
    expect(ana.style.height).toBe('calc(var(--celda) * 2 - 2px)');
    expect([ana.style.left, luis.style.left]).toEqual(['0%', '50%']);
    expect(rosa.style.getPropertyValue('--color')).toBe('#c07a1e');
    expect(rosa.classList).toContain('deshabilitada');
    expect(raiz.querySelector('.titulo-rango')?.textContent).toContain('diciembre');
  });

  it('cambia de vista y de semana avisando por onOptionChanged; el mes junta las que no caben', async () => {
    const { f, raiz, citas } = await crear();
    const botones = [...raiz.querySelectorAll<HTMLButtonElement>('.vistas button')];
    expect(botones.map((b) => b.textContent?.trim())).toEqual(['Día', 'Semana laboral', 'Mes', 'Agenda']);
    botones[2].click();
    await esperar(f);
    expect(f.componentInstance.cambios).toEqual(['currentView=month']);
    expect(raiz.querySelectorAll('.mes .dia').length).toBe(35);
    f.componentInstance.citas.push({ text: 'Juan', calendarId: 'consulta', startDate: d(22, 11), endDate: d(22, 12) });
    f.debugElement.query((x) => x.componentInstance instanceof JicScheduler).componentInstance.repaint();
    await esperar(f);
    const mas = raiz.querySelector<HTMLButtonElement>('.dx-scheduler-appointment-collector')!;
    expect(mas.textContent?.trim()).toBe('1 más');
    mas.click();
    await esperar(f);
    expect(f.componentInstance.eventos).toEqual(['detalle Ana,Luis,Juan']);
    botones[3].click();
    await esperar(f);
    expect([...raiz.querySelectorAll('.fecha-agenda')].map((x) => x.textContent)).toEqual(['jueves, 24 de diciembre']);
    expect(citas().length).toBe(1);
  });

  it('un clic en una cita avisa y abre el detalle salvo que la pantalla lo cancele', async () => {
    const { f, citas } = await crear();
    citas()[0].click();
    await esperar(f);
    expect(f.componentInstance.eventos).toEqual(['detalle Ana']);
    expect(document.querySelector('.flotante .detalle')?.textContent).toContain('Ana');
    f.componentInstance.cancelarDetalle = true;
    citas()[1].click();
    await esperar(f);
    expect(f.componentInstance.eventos).toEqual(['detalle Ana', 'detalle Luis']);
  });

  it('el formulario se arma con option("items"), se cancela para una preadmisión y al guardar agrega la cita', async () => {
    const { f, planificador } = await crear();
    planificador.showAppointmentPopup(f.componentInstance.citas[2], false);
    await esperar(f);
    expect(document.querySelector('.ventana')).toBeNull();
    f.componentInstance.itemsPropios = true;
    planificador.showAppointmentPopup();
    await esperar(f);
    const ventana = document.querySelector<HTMLElement>('.ventana')!;
    expect([...ventana.querySelectorAll('label')].map((l) => l.textContent?.trim())).toEqual(['Paciente']);
    const campo = ventana.querySelector<HTMLInputElement>('input')!;
    campo.value = 'Marta';
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('change'));
    await esperar(f);
    await planificador.hideAppointmentPopup(true);
    await esperar(f);
    expect(f.componentInstance.eventos).toEqual(['agregada Marta']);
    expect(f.componentInstance.citas.length).toBe(4);
  });

  it('cambiar y borrar pasan por sus eventos, que pueden cancelar', async () => {
    const { f, planificador } = await crear();
    const [ana, , rosa] = f.componentInstance.citas;
    f.componentInstance.cancelarCambio = true;
    expect(await planificador.updateAppointment(ana, { ...ana, text: 'Ana María' })).toBe(false);
    f.componentInstance.cancelarCambio = false;
    expect(await planificador.updateAppointment(ana, { ...ana, text: 'Ana María' })).toBe(true);
    expect(ana.text).toBe('Ana María');
    expect(await planificador.deleteAppointment(rosa)).toBe(false);
    expect(await planificador.deleteAppointment(ana)).toBe(true);
    expect(f.componentInstance.eventos).toEqual(['cambiada Ana María', 'borrada Ana María']);
    expect(f.componentInstance.citas.map((c) => c.text)).toEqual(['Luis', 'Rosa']);
  });

  it('arrastrar una cita a otra celda la mueve con la misma duración', async () => {
    const { f, raiz, citas } = await crear();
    const destino = raiz.querySelectorAll<HTMLElement>('.columna')[2].querySelectorAll('.celda')[6]; // miércoles 10:00
    const original = document.elementFromPoint;
    document.elementFromPoint = () => destino;
    try {
      const ana = citas()[0];
      ana.dispatchEvent(new PointerEvent('pointerdown', { button: 0, clientX: 10, clientY: 10, bubbles: true }));
      document.dispatchEvent(new PointerEvent('pointermove', { clientX: 60, clientY: 90 }));
      document.dispatchEvent(new PointerEvent('pointerup', {}));
      await esperar(f);
    } finally {
      document.elementFromPoint = original;
    }
    const ana = f.componentInstance.citas[0];
    expect([ana.startDate, ana.endDate]).toEqual([d(23, 10), d(23, 11)]);
    expect(f.componentInstance.eventos).toEqual(['cambiada Ana']);
  });

  it('el botón flotante se oculta con visible y avisa el clic', async () => {
    const { f, raiz } = await crear();
    raiz.querySelector<HTMLButtonElement>('jic-speed-dial-action button')!.click();
    expect(f.componentInstance.eventos).toEqual(['flotante']);
    f.componentInstance.movil.set(false);
    await esperar(f);
    expect(raiz.querySelector<HTMLElement>('jic-speed-dial-action')!.style.display).toBe('none');
  });
});
