import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicDateRangeBox } from '../date-range-box/date-range-box';

@Component({
  imports: [JicDateRangeBox],
  template: `<jic-date-range-box
    #caja
    [startDate]="desde()"
    [endDate]="hasta()"
    dateSerializationFormat="yyyy-MM-dd"
    (onValueChanged)="valor.set($any($event).value)"
  />`,
})
class Anfitrion {
  readonly desde = signal('2026-12-01');
  readonly hasta = signal('2026-12-26');
  readonly valor = signal<unknown>(null);
}

describe('jic-date-range-box', () => {
  afterEach(() => document.querySelectorAll('.desplegable').forEach((n) => n.remove()));

  it('muestra startDate y endDate y entrega [inicio, fin] serializados al teclear', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    const [a, b] = Array.from(f.nativeElement.querySelectorAll('input')) as HTMLInputElement[];
    expect([a.value, b.value]).toEqual(['01/12/2026', '26/12/2026']);
    b.value = '31/12/2026';
    b.dispatchEvent(new Event('change'));
    await f.whenStable();
    expect(f.componentInstance.valor()).toEqual(['2026-12-01', '2026-12-31']);
  });

  it('en el calendario el primer toque es el inicio y el segundo el fin, aunque sea anterior', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await f.whenStable();
    (f.nativeElement.querySelector('[aria-label="Abrir calendario"]') as HTMLButtonElement).click();
    await f.whenStable();
    const dia = (n: string) =>
      Array.from(document.querySelectorAll<HTMLButtonElement>('.desplegable .celda')).find(
        (c) => c.textContent?.trim() === n && !c.classList.contains('fuera'),
      )!;
    dia('20').click();
    await f.whenStable();
    dia('5').click();
    await f.whenStable();
    expect(f.componentInstance.valor()).toEqual(['2026-12-05', '2026-12-20']);
  });
});
