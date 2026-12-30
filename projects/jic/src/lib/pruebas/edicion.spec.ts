import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { JicDataGrid, JicDataGridModule } from '../data-grid/data-grid';
import { RowUpdatingEvent, SavingEvent } from '../data-grid/edicion';

const esperar = async (f: { whenStable(): Promise<unknown> }) => {
  for (let n = 0; n < 3; n++) {
    await f.whenStable();
    await new Promise((r) => setTimeout(r, 10));
  }
  await f.whenStable();
};

const escribir = (input: HTMLInputElement, valor: string) => {
  input.value = valor;
  input.dispatchEvent(new Event('change'));
};

@Component({
  imports: [JicDataGridModule],
  template: `
    <jic-data-grid
      [dataSource]="filas"
      keyExpr="id"
      (onInitNewRow)="$event.data.cantidad = 1"
      (onRowUpdating)="actualizando($event)"
      (onRowInserted)="eventos.push('inserted')"
      (onRowUpdated)="eventos.push('updated')"
      (onRowRemoved)="eventos.push('removed')"
      (onSaving)="guardando($event)"
    >
      <jico-editing [mode]="modo()" [allowUpdating]="true" [allowAdding]="true" [allowDeleting]="true" [confirmDelete]="false">
        <jico-popup title="Producto" />
      </jico-editing>
      <jici-column dataField="id" [allowEditing]="false" />
      <jici-column dataField="nombre">
        <jici-validation-rule type="required" message="Escriba el nombre" />
      </jici-column>
      <jici-column dataField="cantidad" dataType="number" [setCellValue]="fijarCantidad" />
      <jici-column dataField="total" dataType="number" [allowEditing]="false" />
    </jic-data-grid>
  `,
})
class Anfitrion {
  readonly grilla = viewChild.required(JicDataGrid);
  readonly modo = signal<'row' | 'cell' | 'batch' | 'popup'>('row');
  readonly filas = [
    { id: 1, nombre: 'Gasa', cantidad: 2, total: 20 },
    { id: 2, nombre: 'Jeringa', cantidad: 5, total: 25 },
  ];
  readonly eventos: string[] = [];
  rechazar = false;
  readonly fijarCantidad = (nueva: any, valor: number, fila: any) => {
    nueva.cantidad = valor;
    nueva.total = valor * (fila.total / (fila.cantidad || 1) || 10);
  };
  actualizando(e: RowUpdatingEvent): void {
    this.eventos.push('updating');
    if (this.rechazar) e.cancel = Promise.resolve(true);
  }
  guardando(e: SavingEvent): void {
    this.eventos.push(`saving:${e.changes.map((c) => c.type).join(',')}`);
  }
}

const filasDe = (el: HTMLElement) => [...el.querySelectorAll<HTMLElement>('tbody tr.dato')];
const celda = (tr: HTMLElement, campo: string) => tr.querySelector<HTMLElement>(`td[data-col="${campo}"]`)!;

describe('jic-data-grid: edición', () => {
  it('modo row: edita con el botón, setCellValue llena otra columna y guardar cambia el mismo arreglo', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const [primera] = filasDe(el);
    primera.querySelector<HTMLElement>('td.comandos jic-button button')!.click();
    await esperar(f);
    expect(celda(filasDe(el)[0], 'id').classList.contains('editando')).toBe(false);
    const cantidad = celda(filasDe(el)[0], 'cantidad').querySelector<HTMLInputElement>('jic-number-box input')!;
    escribir(cantidad, '4');
    await esperar(f);
    expect(celda(filasDe(el)[0], 'total').textContent!.trim()).toBe('40');
    expect(f.componentInstance.filas[0].total).toBe(20);

    await f.componentInstance.grilla().saveEditData();
    await esperar(f);
    expect(f.componentInstance.filas[0]).toEqual({ id: 1, nombre: 'Gasa', cantidad: 4, total: 40 });
    expect(f.componentInstance.eventos).toEqual(['saving:update', 'updating', 'updated']);
    expect(el.querySelector('td.editando')).toBeNull();
  });

  it('valida antes de guardar una fila nueva y la agrega al arreglo con lo de onInitNewRow', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const g = f.componentInstance.grilla();
    await g.addRow();
    await esperar(f);
    const nueva = filasDe(el)[0];
    expect(nueva.classList.contains('nueva')).toBe(true);
    await g.saveEditData();
    await esperar(f);
    expect(celda(filasDe(el)[0], 'nombre').classList.contains('invalida')).toBe(true);
    expect(f.componentInstance.filas.length).toBe(2);

    escribir(celda(filasDe(el)[0], 'nombre').querySelector<HTMLInputElement>('jic-text-box input')!, 'Guantes');
    await esperar(f);
    await g.saveEditData();
    await esperar(f);
    expect(f.componentInstance.filas.length).toBe(3);
    expect(f.componentInstance.filas[2]).toMatchObject({ nombre: 'Guantes', cantidad: 1 });
    expect(f.componentInstance.eventos).toContain('inserted');
  });

  it('como DevExtreme, la celda que cambia se valida al momento, sin esperar a guardar', async () => {
    const f = TestBed.createComponent(Anfitrion);
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    filasDe(el)[0].querySelector<HTMLElement>('td.comandos jic-button button')!.click();
    await esperar(f);
    const nombre = () => celda(filasDe(el)[0], 'nombre');
    escribir(nombre().querySelector<HTMLInputElement>('jic-text-box input')!, '');
    await esperar(f);
    expect(nombre().classList.contains('invalida')).toBe(true);

    escribir(nombre().querySelector<HTMLInputElement>('jic-text-box input')!, 'Gasa estéril');
    await esperar(f);
    expect(nombre().classList.contains('invalida')).toBe(false);
  });

  it('modo cell: clic en la celda la edita y salir guarda; si onRowUpdating cancela, queda en edición', async () => {
    const f = TestBed.createComponent(Anfitrion);
    f.componentInstance.modo.set('cell');
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    celda(filasDe(el)[1], 'nombre').click();
    await esperar(f);
    const input = celda(filasDe(el)[1], 'nombre').querySelector<HTMLInputElement>('jic-text-box input')!;
    expect(document.activeElement).toBe(input);

    f.componentInstance.rechazar = true;
    escribir(input, 'Jeringa 5 ml');
    await esperar(f);
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.filas[1].nombre).toBe('Jeringa');
    expect(celda(filasDe(el)[1], 'nombre').classList.contains('editando')).toBe(true);

    f.componentInstance.rechazar = false;
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await esperar(f);
    expect(f.componentInstance.filas[1].nombre).toBe('Jeringa 5 ml');
    expect(el.querySelector('td.editando')).toBeNull();
  });

  it('modo batch: junta cambios y borrados, los marca y los guarda juntos', async () => {
    const f = TestBed.createComponent(Anfitrion);
    f.componentInstance.modo.set('batch');
    await esperar(f);
    const el: HTMLElement = f.nativeElement;
    const g = f.componentInstance.grilla();
    celda(filasDe(el)[0], 'nombre').click();
    await esperar(f);
    escribir(celda(filasDe(el)[0], 'nombre').querySelector<HTMLInputElement>('jic-text-box input')!, 'Gasa estéril');
    await esperar(f);
    await g.closeEditCell();
    await g.deleteRow(1);
    await esperar(f);
    expect(celda(filasDe(el)[0], 'nombre').classList.contains('modificada')).toBe(true);
    expect(filasDe(el)[1].classList.contains('borrada')).toBe(true);
    expect(g.hasEditData()).toBe(true);
    expect(f.componentInstance.filas.length).toBe(2);

    await g.saveEditData();
    await esperar(f);
    expect(f.componentInstance.filas).toEqual([{ id: 1, nombre: 'Gasa estéril', cantidad: 2, total: 20 }]);
    expect(f.componentInstance.eventos[0]).toBe('saving:update,remove');
  });

  it('modo popup: abre el formulario con las columnas y guarda desde su botón', async () => {
    const f = TestBed.createComponent(Anfitrion);
    f.componentInstance.modo.set('popup');
    await esperar(f);
    const g = f.componentInstance.grilla();
    await g.editRow(0);
    await esperar(f);
    const popup = document.querySelector<HTMLElement>('.velo')!;
    expect(popup.textContent).toContain('Producto');
    const campos = popup.querySelectorAll('jic-campo-form');
    expect(campos.length).toBe(4);
    escribir(popup.querySelector<HTMLInputElement>('jic-campo-form jic-text-box input')!, 'Gasa grande');
    await esperar(f);
    const guardar = [...popup.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes('Guardar'))!;
    guardar.click();
    await esperar(f);
    expect(f.componentInstance.filas[0].nombre).toBe('Gasa grande');
    expect(document.querySelector('.velo')).toBeNull();
  });
});
