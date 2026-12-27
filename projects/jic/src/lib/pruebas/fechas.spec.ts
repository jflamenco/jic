import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicCalendar } from '../calendar/calendar';
import { JicDateBox, formatoDeSerializacion } from '../date-box/date-box';

@Component({
  imports: [JicDateBox, JicCalendar],
  template: `
    <jic-date-box id="d" displayFormat="dd/MM/yyyy" dateSerializationFormat="yyyy-MM-dd" [min]="'2026-01-01'" [(value)]="dia" />
    <jic-date-box id="s" [(value)]="sinFormato" />
    <jic-date-box id="h" type="time" [interval]="15" [(value)]="hora" />
    <jic-calendar id="c" [(value)]="cal" />
  `,
})
class Anfitrion {
  readonly dia = signal<string | Date | null | undefined>('2026-12-26');
  readonly sinFormato = signal<string | Date | null | undefined>('2026-03-05');
  readonly hora = signal<string | Date | null | undefined>(null);
  readonly cal = signal<Date | string | number | null>(new Date(2026, 1, 10));
}

async function montar() {
  const f = TestBed.createComponent(Anfitrion);
  await f.whenStable();
  const input = (id: string) => f.nativeElement.querySelector(`#${id} input`) as HTMLInputElement;
  const confirmar = async (id: string, texto: string) => {
    input(id).value = texto;
    input(id).dispatchEvent(new Event('change'));
    await f.whenStable();
  };
  return { f, a: f.componentInstance, input, confirmar };
}

describe('jic-date-box', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('«yyyy-MM-dd» del servidor se muestra como ese día, no el anterior', async () => {
    const { input } = await montar();
    expect(input('d').value).toBe('26/12/2026');
  });

  it.each([
    ['5/1/27', '2027-01-05'],
    ['31/12/2026', '2026-12-31'],
    ['', null],
  ])('teclear «%s» entrega %s con dateSerializationFormat', async (texto, esperado) => {
    const { a, confirmar } = await montar();
    await confirmar('d', texto);
    expect(a.dia()).toBe(esperado);
  });

  it('una fecha que no existe o antes de min no cambia el valor y marca el campo', async () => {
    const { f, a, confirmar } = await montar();
    await confirmar('d', '31/02/2026');
    await confirmar('d', '15/06/2025');
    expect(a.dia()).toBe('2026-12-26');
    expect(f.nativeElement.querySelector('#d .caja').classList.contains('invalido')).toBe(true);
  });

  it('sin dateSerializationFormat devuelve el valor con la forma en que llegó', async () => {
    const { a, confirmar } = await montar();
    await confirmar('s', '10/03/2026');
    expect(a.sinFormato()).toBe('2026-03-10');
  });

  it('la hora se elige de la lista por intervalo', async () => {
    const { f, a } = await montar();
    (f.nativeElement.querySelector('#h .boton-campo') as HTMLButtonElement).click();
    await f.whenStable();
    const horas = Array.from(document.querySelectorAll<HTMLElement>('.desplegable .item'));
    expect(horas).toHaveLength(96);
    horas.find((h) => h.textContent?.trim() === '08:45')!.click();
    await f.whenStable();
    expect((a.hora() as Date).getHours()).toBe(8);
    expect((a.hora() as Date).getMinutes()).toBe(45);
  });

  it('formatoDeSerializacion reconoce las formas del servidor', () => {
    expect([
      formatoDeSerializacion('2026-12-26'),
      formatoDeSerializacion('2026-12-26T10:00:00'),
      formatoDeSerializacion('08:30:00'),
      formatoDeSerializacion(new Date()),
    ]).toEqual(['yyyy-MM-dd', "yyyy-MM-dd'T'HH:mm:ss", 'HH:mm:ss', null]);
  });
});

describe('jic-calendar', () => {
  it('empieza la semana en lunes y elige con un clic', async () => {
    const { f, a } = await montar();
    const cal = f.nativeElement.querySelector('#c') as HTMLElement;
    expect(Array.from(cal.querySelectorAll('.dia-semana')).map((d) => d.textContent)).toEqual(['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']);
    const celdas = Array.from(cal.querySelectorAll<HTMLButtonElement>('.celda'));
    // Febrero 2026 empieza en domingo: la primera celda es el lunes 26 de enero.
    expect(celdas[0].textContent?.trim()).toBe('26');
    celdas.find((c) => c.textContent?.trim() === '14' && !c.classList.contains('fuera'))!.click();
    await f.whenStable();
    expect((a.cal() as Date).getDate()).toBe(14);
  });

  it('las flechas mueven el día con foco y Enter lo elige', async () => {
    const { f, a } = await montar();
    const rejilla = f.nativeElement.querySelector('#c .rejilla') as HTMLElement;
    for (const key of ['ArrowRight', 'ArrowDown', 'Enter']) rejilla.dispatchEvent(new KeyboardEvent('keydown', { key }));
    await f.whenStable();
    expect((a.cal() as Date).getDate()).toBe(18);
  });

  it('pasar el puntero por un día del mes de al lado no cambia el mes que se ve', async () => {
    const { f } = await montar();
    const cal = f.nativeElement.querySelector('#c') as HTMLElement;
    const titulo = () => cal.querySelector('.titulo')?.textContent?.trim();
    const antes = titulo();
    const fuera = cal.querySelectorAll<HTMLButtonElement>('.celda.fuera');
    fuera[0].dispatchEvent(new Event('pointerenter'));
    await f.whenStable();
    fuera[fuera.length - 1].dispatchEvent(new Event('pointerenter'));
    await f.whenStable();
    expect(titulo()).toBe(antes);
    expect(cal.querySelectorAll('.celda.fuera').length).toBe(fuera.length);
  });
});
